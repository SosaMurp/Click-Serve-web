// RNF-06 (bloqueo automático de IP), RNF-17/34 (desconexión detectada en segundos) y RNF-16 (prioridad del SOS).
// Tiempos cortos para que la prueba no tarde: deben definirse antes de cargar el servidor.
process.env.WS_PING_MS = '500';
process.env.WS_GRACIA_AVISO_MS = '300';

const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('crypto');
const WebSocket = require('ws');
const { resetDb, startServer, createUser, api, login, idem, getPool, closePool } = require('./helpers');
const { signSession } = require('../src/lib/tokens');
const realtime = require('../src/lib/realtime');
const { desbloquear } = require('../src/middleware/ipBlock');

let server;
test.before(async () => { await resetDb(); server = await startServer(); });
test.after(async () => { await server.close(); await closePool(); });

async function as(rol) {
  const u = await createUser({ rol, ...(rol === 2 ? { latitud: 17.96, longitud: -102.2, disponible: true } : {}) });
  return { ...u, token: await login(server.url, u) };
}

async function admin() {
  const u = await createUser({ rol: 3 });
  const sid = randomUUID();
  await getPool().query("INSERT INTO sesiones_activas (id_sesion, id_usuario, dispositivo, estado, id_rol) VALUES ($1, $2, 'prueba', 'activa', 3)", [sid, u.id]);
  return { ...u, token: signSession({ id_usuario: u.id, id_rol: 3, version_sesion: 1, sessionId: sid }) };
}

// Abre el WebSocket, se autentica y espera el evento "conectado". `sinPong`: simula un teléfono que perdió la red.
function abrirWs(token, { sinPong = false } = {}) {
  const ws = new WebSocket(`${server.url.replace('http', 'ws')}/ws`, { autoPong: !sinPong });
  const mensajes = [];
  ws.on('message', (raw) => mensajes.push(JSON.parse(raw.toString())));
  ws.on('open', () => ws.send(JSON.stringify({ type: 'auth', token })));
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('el WebSocket no se conectó')), 3000);
    ws.on('message', (raw) => {
      if (JSON.parse(raw.toString()).event === 'conectado') { clearTimeout(t); resolve({ ws, mensajes }); }
    });
  });
}

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
async function esperarEvento(mensajes, nombre, ms = 4000) {
  const fin = Date.now() + ms;
  while (Date.now() < fin) {
    const m = mensajes.find((x) => x.event === nombre);
    if (m) return m;
    await esperar(50);
  }
  throw new Error(`no llegó ${nombre}`);
}

async function servicioEnCamino() {
  const c = await as(1);
  const t = await as(2);
  const s = (await api(server.url, 'POST', '/api/solicitudes', {
    token: c.token, headers: idem(),
    body: { categoria: 'PLOMERIA', descripcion: 'Fuga en el lavabo del baño principal.', direccion: 'Calle 8 #3, Centro', latitud: 17.958, longitud: -102.2 },
  })).body.solicitud;
  await api(server.url, 'POST', `/api/solicitudes/${s.id_solicitud}/aceptar`, { token: t.token });
  await getPool().query("UPDATE solicitudes_servicio SET estado = 'ASIGNADA', direccion_liberada = true WHERE id_solicitud = $1", [s.id_solicitud]);
  await api(server.url, 'PATCH', `/api/solicitudes/${s.id_solicitud}/estado`, { token: t.token, body: { estado: 'EN_CAMINO' } });
  return { c, t, s };
}

// ───── RNF-06 ─────
test('una IP con demasiados inicios de sesión fallidos queda bloqueada para toda la API', async () => {
  const prev = process.env.IP_BLOQUEO_FALLOS;
  process.env.IP_BLOQUEO_FALLOS = '3';
  try {
    const u = await createUser({ rol: 1 });
    for (let i = 0; i < 3; i += 1) {
      const r = await api(server.url, 'POST', '/api/login', { body: { email: u.email, password: `Mala#${i}abc` } });
      assert.equal(r.status, 401);
    }
    await esperar(50);
    const bloqueada = await api(server.url, 'GET', '/api/categorias');
    assert.equal(bloqueada.status, 403);
    assert.equal(bloqueada.body.code, 'IP_BLOCKED');
    // Ni con la contraseña correcta.
    assert.equal((await api(server.url, 'POST', '/api/login', { body: { email: u.email, password: u.password } })).status, 403);
  } finally {
    process.env.IP_BLOQUEO_FALLOS = prev;
    desbloquear();
  }
  assert.equal((await api(server.url, 'GET', '/api/categorias')).status, 200);
});

// ───── RNF-17/34 ─────
test('si el técnico pierde la red, el servidor lo detecta en segundos y avisa al cliente; y cuando vuelve', async () => {
  const { c, t, s } = await servicioEnCamino();
  const cliente = await abrirWs(c.token);
  const tecnico = await abrirWs(t.token, { sinPong: true }); // no contesta los pings: red caída
  const inicio = Date.now();
  const aviso = await esperarEvento(cliente.mensajes, 'tecnico.conexion', 5000);
  const tardo = Date.now() - inicio;
  assert.equal(aviso.data.conectado, false);
  assert.equal(aviso.data.id_solicitud, s.id_solicitud);
  assert.equal(aviso.prioridad, 'alta');
  assert.ok(tardo < 3000, `detectado en ${tardo} ms`);
  assert.equal(realtime.isOnline(t.id), false);
  tecnico.ws.terminate();

  cliente.mensajes.length = 0;
  const vuelve = await abrirWs(t.token);
  const regreso = await esperarEvento(cliente.mensajes, 'tecnico.conexion');
  assert.equal(regreso.data.conectado, true);
  vuelve.ws.close();
  cliente.ws.close();
});

// ───── RNF-16 ─────
test('los avisos de prioridad alta salen antes que los normales en cola', async () => {
  const c = await as(1);
  const { ws, mensajes } = await abrirWs(c.token);
  realtime.emitToUser(c.id, 'aviso.normal', { n: 1 });
  realtime.emitToUser(c.id, 'aviso.normal', { n: 2 });
  realtime.emitToUser(c.id, 'aviso.urgente', { n: 3 }, { prioridad: 'alta' });
  await esperar(200);
  const orden = mensajes.filter((m) => m.event.startsWith('aviso.')).map((m) => m.data.n);
  assert.deepEqual(orden, [3, 1, 2]);
  ws.close();
});

test('el SOS llega al instante a los administradores conectados, con prioridad alta', async () => {
  const { c, s } = await servicioEnCamino();
  const a = await admin();
  const panel = await abrirWs(a.token);
  const r = await api(server.url, 'POST', `/api/solicitudes/${s.id_solicitud}/sos`, { token: c.token, headers: idem(), body: { latitud: 17.95, longitud: -102.19 } });
  assert.equal(r.status, 200);
  const alerta = await esperarEvento(panel.mensajes, 'sos.alerta', 2000);
  assert.equal(alerta.prioridad, 'alta');
  assert.equal(alerta.data.folio, s.folio);
  assert.equal(alerta.data.rol, 'cliente');
  assert.equal(alerta.data.latitud, 17.95);
  panel.ws.close();
});
