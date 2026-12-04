const { WebSocketServer } = require('ws');
const { verifyToken } = require('./tokens');

// RNF-12/16/17: canal en tiempo real. Una persona puede tener varias conexiones (varios dispositivos).
const clients = new Map();
let wss = null;
let pingTimer = null;
let revalidaTimer = null;
// RNF-17/34: cada 2 s se manda un ping; una conexión que no contestó el anterior se cierra.
// Así un socket caído se detecta en 4 s como máximo (antes, hasta 50 s).
const pingMs = () => Number(process.env.WS_PING_MS || 2000);
// Si el técnico no se reconecta en este tiempo, se avisa al cliente de su servicio en curso.
const GRACIA_AVISO_MS = Number(process.env.WS_GRACIA_AVISO_MS || 3000);
const ESTADOS_EN_CURSO = ['EN_CAMINO', 'EN_SITIO', 'ESPERANDO_APROBACION', 'EN_PROCESO'];
const avisadosSinConexion = new Set(); // técnicos cuya desconexión ya se avisó al cliente
// El token llega en el primer mensaje, nunca en la URL: las direcciones quedan en los registros de proxies y
// balanceadores (RNF-40). Si no llega a tiempo o no es válido, se cierra con 4401.
const AUTH_TIMEOUT_MS = 5000;

function register(userId, ws, session) {
  const id = Number(userId);
  const estabaDesconectado = !clients.has(id);
  if (!clients.has(id)) clients.set(id, new Set());
  clients.get(id).add(ws);
  ws.session = session;
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });
  ws.on('close', () => {
    const set = clients.get(id);
    if (set) {
      set.delete(ws);
      if (set.size === 0) {
        clients.delete(id);
        if (Number(session?.rol) === 2) alPerderConexion(id);
      }
    }
  });
  if (estabaDesconectado && Number(session?.rol) === 2 && avisadosSinConexion.has(id)) {
    avisadosSinConexion.delete(id);
    avisarConexionTecnico(id, true).catch(() => {});
  }
  ws.on('error', () => {});
  ws.send(JSON.stringify({ event: 'conectado', data: { id_usuario: id }, ts: Date.now() }));
}

function attach(server) {
  // Import diferido: auth depende del pool y este módulo se carga antes en algunos scripts.
  const { loadSessionUser } = require('../middleware/auth');
  wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', async (req, socket, head) => {
    let url;
    try {
      url = new URL(req.url, 'http://localhost');
    } catch {
      socket.destroy();
      return;
    }
    if (url.pathname !== '/ws') {
      socket.destroy();
      return;
    }
    // Un token en la URL ya no se acepta (y no se lee): la app lo manda como primer mensaje.
    if (url.searchParams.has('token')) {
      socket.write('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      const timer = setTimeout(() => ws.close(4401, 'Sin autenticación'), AUTH_TIMEOUT_MS);
      ws.once('message', async (raw) => {
        clearTimeout(timer);
        try {
          const msg = JSON.parse(String(raw));
          if (msg?.type !== 'auth' || typeof msg.token !== 'string') throw new Error('mensaje inicial inválido');
          const result = await loadSessionUser(verifyToken(msg.token));
          if (result.error) throw new Error(result.error);
          if (ws.readyState !== 1) return;
          register(result.user.id_usuario, ws, { id: result.user.sessionId, version: result.user.version_sesion, rol: result.user.id_rol });
        } catch {
          ws.close(4401, 'Sesión no válida');
        }
      });
      ws.on('error', () => {});
    });
  });

  pingTimer = setInterval(() => {
    for (const set of clients.values()) {
      for (const ws of set) {
        if (!ws.isAlive) {
          ws.terminate();
          continue;
        }
        ws.isAlive = false;
        try { ws.ping(); } catch { /* el siguiente ciclo lo cierra */ }
      }
    }
  }, pingMs());
  pingTimer.unref();
  // Las sesiones se revisan contra la base cada 25 s (es una consulta, no conviene cada 2 s).
  revalidaTimer = setInterval(() => {
    revalidateSessions().catch((error) => console.error('No se pudieron revalidar las sesiones del WebSocket:', error.message));
  }, 25000);
  revalidaTimer.unref();
  return wss;
}

// El técnico se quedó sin ninguna conexión: se guarda la hora y, si en unos segundos no vuelve,
// se avisa al cliente de cada servicio en curso con él.
function alPerderConexion(idTecnico) {
  const { getPool } = require('../db/pool');
  getPool().query('UPDATE usuarios SET ultima_conexion = NOW() WHERE id_usuario = $1', [idTecnico]).catch(() => {});
  const t = setTimeout(() => {
    if (clients.has(idTecnico)) return;
    avisarConexionTecnico(idTecnico, false)
      .then((n) => { if (n) avisadosSinConexion.add(idTecnico); })
      .catch(() => {});
  }, GRACIA_AVISO_MS);
  t.unref?.();
}

async function avisarConexionTecnico(idTecnico, conectado) {
  const { getPool } = require('../db/pool');
  const { rows } = await getPool().query(
    'SELECT id_solicitud, id_usuario, folio FROM solicitudes_servicio WHERE id_tecnico = $1 AND estado = ANY($2::text[])',
    [idTecnico, ESTADOS_EN_CURSO]
  );
  for (const r of rows) {
    emitToUser(r.id_usuario, 'tecnico.conexion', { id_solicitud: Number(r.id_solicitud), folio: r.folio, conectado }, { prioridad: 'alta' });
  }
  return rows.length;
}

// La sesión solo se valida al conectar; en cada ping se revisa de nuevo para cortar los sockets de
// sesiones cerradas, revocadas desde otro dispositivo, con contraseña cambiada o cuentas borradas.
async function revalidateSessions() {
  const sockets = [...clients.values()].flatMap((set) => [...set]).filter((ws) => ws.session);
  if (sockets.length === 0) return;
  const { getPool } = require('../db/pool');
  const { rows } = await getPool().query(
    `SELECT s.id_sesion::text AS id, u.version_sesion
     FROM sesiones_activas s JOIN usuarios u ON u.id_usuario = s.id_usuario
     WHERE s.id_sesion = ANY($1::uuid[]) AND s.estado = 'activa' AND u.anonimizado = false AND s.id_rol = u.id_rol`,
    [[...new Set(sockets.map((ws) => ws.session.id))]]
  );
  const vigentes = new Map(rows.map((r) => [r.id, r.version_sesion || 1]));
  for (const ws of sockets) {
    if (vigentes.get(String(ws.session.id)) !== ws.session.version) ws.close(4401, 'Sesión terminada');
  }
}

// RNF-16: cola con prioridad. Los eventos normales se juntan y salen en el siguiente ciclo; los de
// prioridad alta (SOS, técnico sin conexión) salen al instante, por delante de lo que esté en cola.
const cola = [];
let colaProgramada = false;
function vaciarCola() {
  colaProgramada = false;
  const pendientes = cola.splice(0, cola.length);
  for (const { ws, message } of pendientes) if (ws.readyState === 1) ws.send(message);
}

function emitToUser(userId, event, data, { prioridad = 'normal' } = {}) {
  if (userId == null) return 0;
  const set = clients.get(Number(userId));
  if (!set) return 0;
  const message = JSON.stringify({ event, data, ts: Date.now(), prioridad });
  for (const ws of set) {
    if (ws.readyState !== 1) continue;
    if (prioridad === 'alta') ws.send(message);
    else cola.push({ ws, message });
  }
  if (cola.length && !colaProgramada) {
    colaProgramada = true;
    setImmediate(vaciarCola);
  }
  return set.size;
}

// A todas las personas conectadas con un rol (p. ej. administradores del panel).
function emitToRole(rol, event, data, opciones) {
  let n = 0;
  for (const [id, set] of clients) {
    if ([...set].some((ws) => Number(ws.session?.rol) === Number(rol))) n += emitToUser(id, event, data, opciones) ? 1 : 0;
  }
  return n;
}

function emitToUsers(userIds, event, data, opciones) {
  for (const id of new Set(userIds.filter((v) => v != null).map(Number))) emitToUser(id, event, data, opciones);
}

function isOnline(userId) {
  return clients.has(Number(userId));
}

function closeAll() {
  if (pingTimer) clearInterval(pingTimer);
  if (revalidaTimer) clearInterval(revalidaTimer);
  avisadosSinConexion.clear();
  for (const set of clients.values()) for (const ws of set) ws.terminate();
  clients.clear();
  if (wss) wss.close();
  wss = null;
}

module.exports = { attach, emitToUser, emitToUsers, emitToRole, isOnline, closeAll, revalidateSessions };
