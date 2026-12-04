const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const { resetDb, startServer, createUser, api, login, getPool, closePool } = require('./helpers');
const { saveFile } = require('../src/lib/files');

let server;
let fake;
let modelo = { match: true, distance: 0.31, confidence: 0.92 };
let vivo = { vivo: true, motivo: null };
let recibidos = [];
let rutas = [];

test.before(async () => {
  fake = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      recibidos.push(Buffer.concat(chunks).toString('latin1'));
      rutas.push(req.url);
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(req.url === '/liveness' ? vivo : modelo));
    });
  });
  await new Promise((r) => fake.listen(0, r));
  process.env.BIOMETRIC_SERVICE_URL = `http://127.0.0.1:${fake.address().port}`;
  await resetDb();
  server = await startServer();
});
test.after(async () => { await server.close(); await new Promise((r) => fake.close(r)); await closePool(); });

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

async function tecnicoConRostro() {
  const u = await createUser({ rol: 2, aprobado: false });
  await getPool().query("UPDATE usuarios SET estado_cuenta = 'Activo' WHERE id_usuario = $1", [u.id]);
  const idArchivo = await saveFile(getPool(), { owner: u.id, buffer: Buffer.from('rostro-registro'), mime: 'image/png', name: 'rostro.png', categoria: 'ROSTRO' });
  await getPool().query("INSERT INTO documentos_usuario (id_usuario, tipo, id_archivo) VALUES ($1, 'ROSTRO', $2)", [u.id, idArchivo]);
  return { ...u, token: await login(server.url, u) };
}

// Tres fotos distintas de la prueba de vida: de frente y los dos retos.
const foto = (n) => new Blob([Buffer.concat([PNG, Buffer.from(String(n))])], { type: 'image/png' });
function liveForm(extra = {}) {
  const form = new FormData();
  form.append('frente', foto(1), 'frente.png');
  form.append('reto1', foto(2), 'reto1.png');
  form.append('reto2', foto(3), 'reto2.png');
  for (const [k, v] of Object.entries(extra)) form.append(k, v);
  return form;
}

test('la comparación usa la foto del registro y NO aprueba la identidad (eso lo decide el administrador)', async () => {
  const t = await tecnicoConRostro();
  const v = await api(server.url, 'POST', '/api/biometria/solicitar', { token: t.token });
  assert.equal(v.status, 201);
  recibidos = [];
  const res = await api(server.url, 'POST', `/api/biometria/${v.body.verificacion.id_verificacion}/compare`, { token: t.token, form: liveForm() });
  assert.equal(res.status, 200);
  assert.equal(res.body.estado, 'APROBADO');
  assert.deepEqual(rutas.slice(-2), ['/liveness', '/compare'], 'primero la prueba de vida y luego la comparación');
  assert.ok(recibidos.at(-1).includes('rostro-registro'), 'se envió la referencia guardada, no una del cliente');
  const me = await api(server.url, 'GET', '/api/me', { token: t.token });
  assert.equal(me.body.usuario.biometria_estado, 'verificada');
  // Una selfie contra una foto que subió la misma persona no prueba identidad (hallazgo de seguridad H1).
  assert.equal(me.body.usuario.identidad_verificada, false);
  assert.equal(me.body.usuario.aprobado, false);
});

test('rostro que no coincide queda RECHAZADO y no aprueba', async () => {
  const t = await tecnicoConRostro();
  modelo = { match: false, distance: 0.8, confidence: 0.2 };
  const v = await api(server.url, 'POST', '/api/biometria/solicitar', { token: t.token });
  const res = await api(server.url, 'POST', `/api/biometria/${v.body.verificacion.id_verificacion}/compare`, { token: t.token, form: liveForm() });
  assert.equal(res.body.estado, 'RECHAZADO');
  const me = await api(server.url, 'GET', '/api/me', { token: t.token });
  assert.equal(me.body.usuario.aprobado, false);
  modelo = { match: true, distance: 0.31, confidence: 0.92 };
});

test('servicio biométrico caído responde 503 sin aprobar', async () => {
  const t = await tecnicoConRostro();
  const prev = process.env.BIOMETRIC_SERVICE_URL;
  process.env.BIOMETRIC_SERVICE_URL = 'http://127.0.0.1:1';
  try {
    const v = await api(server.url, 'POST', '/api/biometria/solicitar', { token: t.token });
    const res = await api(server.url, 'POST', `/api/biometria/${v.body.verificacion.id_verificacion}/compare`, { token: t.token, form: liveForm() });
    assert.equal(res.status, 503);
    assert.equal(res.body.code, 'BIOMETRIC_UNAVAILABLE');
  } finally {
    process.env.BIOMETRIC_SERVICE_URL = prev;
  }
});

test('prueba de vida: retos en orden aleatorio; una foto sola o repetida no pasa', async () => {
  const t = await tecnicoConRostro();
  const v = await api(server.url, 'POST', '/api/biometria/solicitar', { token: t.token });
  assert.deepEqual(v.body.pasos.map((p) => p.id).sort(), ['BOCA', 'FRENTE', 'GIRA']);
  assert.equal(v.body.pasos[0].id, 'FRENTE');
  const id = v.body.verificacion.id_verificacion;

  // Solo una foto (como antes): se rechaza.
  const una = new FormData();
  una.append('live_image', foto(1), 'live.png');
  assert.equal((await api(server.url, 'POST', `/api/biometria/${id}/compare`, { token: t.token, form: una })).status, 400);

  // La misma foto tres veces: se rechaza sin llamar al servicio.
  const igual = new FormData();
  for (const k of ['frente', 'reto1', 'reto2']) igual.append(k, foto(1), `${k}.png`);
  const r = await api(server.url, 'POST', `/api/biometria/${id}/compare`, { token: t.token, form: igual });
  assert.equal(r.body.code, 'LIVENESS_FAILED');

  // El servicio dice que no giró la cabeza: no se compara ni se aprueba.
  vivo = { vivo: false, motivo: 'No detectamos que giraras la cabeza.' };
  rutas = [];
  const falla = await api(server.url, 'POST', `/api/biometria/${id}/compare`, { token: t.token, form: liveForm() });
  assert.equal(falla.status, 422);
  assert.match(falla.body.error || falla.body.mensaje || JSON.stringify(falla.body), /giraras/);
  assert.deepEqual(rutas, ['/liveness']);
  vivo = { vivo: true, motivo: null };
});

test('registro: la prueba de vida emite un ticket ligado a la foto de frente', async () => {
  const reto = await api(server.url, 'POST', '/api/biometria/reto');
  assert.equal(reto.status, 201);
  assert.equal(reto.body.pasos.length, 3);
  const sin = await api(server.url, 'POST', '/api/biometria/vida', { form: liveForm({ reto: 'falso' }) });
  assert.equal(sin.body.code, 'LIVENESS_EXPIRED');
  const ok = await api(server.url, 'POST', '/api/biometria/vida', { form: liveForm({ reto: reto.body.reto }) });
  assert.equal(ok.status, 200);
  const { readTicket, sha256 } = require('../src/lib/ine/ticket');
  const ticket = readTicket(ok.body.ticket_rostro);
  assert.equal(ticket.tipo, 'rostro');
  assert.equal(ticket.hash, sha256(Buffer.concat([PNG, Buffer.from('1')])), 'ligado a la foto de frente');
});

test('la sensibilidad configurada en el panel cambia el umbral de coincidencia facial (RF-98)', async () => {
  const admin = await createUser({ rol: 3 });
  const config = (sensibilidad_ia) => getPool().query(
    `INSERT INTO configuracion_plataforma (id, sensibilidad_ia) VALUES (1, $1)
     ON CONFLICT (id) DO UPDATE SET sensibilidad_ia = EXCLUDED.sensibilidad_ia`, [sensibilidad_ia]);
  const { invalidateConfig } = require('../src/services/config');
  const comparar = async () => {
    const t = await tecnicoConRostro();
    const v = await api(server.url, 'POST', '/api/biometria/solicitar', { token: t.token });
    return api(server.url, 'POST', `/api/biometria/${v.body.verificacion.id_verificacion}/compare`, { token: t.token, form: liveForm() });
  };
  void admin;
  modelo = { match: true, distance: 0.45, confidence: 0.8 };
  await config('Alta'); invalidateConfig();
  assert.equal((await comparar()).body.estado, 'RECHAZADO', 'con sensibilidad Alta 0.45 ya no coincide');
  await config('Media'); invalidateConfig();
  assert.equal((await comparar()).body.estado, 'APROBADO');
  modelo = { match: false, distance: 0.52, confidence: 0.4 };
  await config('Baja'); invalidateConfig();
  assert.equal((await comparar()).body.estado, 'APROBADO', 'con sensibilidad Baja 0.52 sí coincide');
  modelo = { match: true, distance: 0.31, confidence: 0.92 };
});
