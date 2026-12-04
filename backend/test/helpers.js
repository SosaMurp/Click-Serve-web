// Utilidades compartidas por las pruebas de integración (node:test).
// Usan la base clickyserve_test del Postgres local; cada archivo de prueba la reinicia.
process.env.NODE_ENV = 'test';
process.env.DB_HOST = process.env.TEST_DB_HOST || 'localhost';
process.env.DB_PORT = process.env.TEST_DB_PORT || '5435';
process.env.DB_USER = process.env.TEST_DB_USER || 'postgres';
process.env.DB_PASSWORD = process.env.TEST_DB_PASSWORD || 'G4llo0909';
process.env.DB_NAME = process.env.TEST_DB_NAME || 'clickyserve_test';
process.env.JWT_SECRET = 'test-jwt-secret';
process.env.FILES_SECRET = 'test-files-secret';
// Las pruebas nunca usan servicios reales aunque backend/.env los tenga configurados (correo, SMS, pagos,
// Didit, Stripe): valores vacíos, que dotenv no sobrescribe. Cada prueba que necesita una llave pone una falsa.
for (const k of ['SMTP_USER', 'SMTP_PASS', 'TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_FROM', 'CONEKTA_PRIVATE_KEY', 'INE_PROVIDER', 'INE_PROVIDER_KEY',
  'DIDIT_API_KEY', 'STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET']) process.env[k] = '';
// Todas las pruebas salen de 127.0.0.1: el bloqueo automático de IP (RNF-06) se prueba aparte con un límite bajo.
process.env.IP_BLOQUEO_FALLOS = '100000';

const http = require('http');
const { randomUUID } = require('crypto');
const bcrypt = require('bcrypt');
const { getPool, closePool } = require('../src/db/pool');
const { migrate } = require('../src/db/migrate');
const { createApp } = require('../src/app');
const realtime = require('../src/lib/realtime');

async function resetDb() {
  const pool = getPool();
  await pool.query('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;');
  await migrate(pool, { silent: true });
}

async function startServer() {
  const server = http.createServer(createApp());
  realtime.attach(server);
  await new Promise((resolve) => server.listen(0, resolve));
  const url = `http://127.0.0.1:${server.address().port}`;
  return {
    url,
    close: async () => {
      realtime.closeAll();
      await new Promise((resolve) => server.close(resolve));
    },
  };
}

let userCounter = 0;
async function createUser({ rol = 1, aprobado = true, password = 'Prueba#2026', nombre, latitud, longitud, disponible, especialidades = true, telefonoVerificado = true } = {}) {
  userCounter += 1;
  const email = `u${userCounter}.${randomUUID().slice(0, 6)}@prueba.test`;
  const hash = await bcrypt.hash(password, 4);
  const { rows } = await getPool().query(
    `INSERT INTO usuarios (nombre, apellido, correo, contrasena, telefono, fecha_nacimiento, id_rol,
                           estado, estado_cuenta, identidad_verificada, latitud, longitud, disponible, ultimo_latido)
     VALUES ($1, 'Prueba', $2, $3, '2220000000', '1990-01-01', $4, $5, $6, $7, $8, $9, $10, CASE WHEN $10 THEN NOW() ELSE NULL END)
     RETURNING id_usuario`,
    [
      nombre || (rol === 2 ? 'Tecnico' : 'Cliente'),
      email,
      hash,
      rol,
      aprobado ? 'APROBADO' : 'pendiente',
      aprobado ? 'Activo' : 'En revisión', // 'pendiente' = correo sin verificar (no inicia sesión)
      aprobado,
      latitud ?? null,
      longitud ?? null,
      disponible ?? false,
    ]
  );
  // Los usuarios de prueba tienen el teléfono verificado (con telefonoVerificado: false, sin verificar).
  if (telefonoVerificado) await getPool().query('UPDATE usuarios SET telefono_verificado = NOW() WHERE id_usuario = $1', [rows[0].id_usuario]);
  // Los técnicos de prueba tienen aprobadas todas las especialidades (con especialidades: false, ninguna).
  if (rol === 2 && especialidades) {
    await getPool().query(
      `INSERT INTO especialidades_tecnico (id_usuario, nombre, categoria, estado, activa)
       SELECT $1, nombre, codigo, 'VERIFICADO', true FROM categorias_servicio`,
      [rows[0].id_usuario]
    );
  }
  return { id: rows[0].id_usuario, email, password, rol };
}

// Desde las observaciones del asesor el cliente nuevo debe indicar día y ventana de horario. Las pruebas que no
// prueban el horario crean la solicitud para mañana de 9:00 a 18:00 (las que sí lo prueban mandan sus campos).
function horarioPorDefecto() {
  const d = new Date(Date.now() + 36 * 3600 * 1000);
  return { fecha_preferida: d.toISOString().slice(0, 10), hora_preferida: '09:00', hora_fin: '18:00' };
}

async function api(base, method, path, { token, body, headers = {}, form } = {}) {
  if (method === 'POST' && path === '/api/solicitudes') {
    if (body && typeof body === 'object' && !('fecha_preferida' in body)) body = { ...horarioPorDefecto(), ...body };
    if (form && !form.has('fecha_preferida')) for (const [k, v] of Object.entries(horarioPorDefecto())) form.append(k, v);
  }
  const init = { method, headers: { ...headers } };
  if (token) init.headers.Authorization = `Bearer ${token}`;
  if (form) {
    init.body = form;
  } else if (body !== undefined) {
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  const res = await fetch(base + path, init);
  const text = await res.text();
  let parsed = text;
  try { parsed = JSON.parse(text); } catch { /* respuesta no JSON */ }
  return { status: res.status, body: parsed, headers: res.headers };
}

async function login(base, user) {
  if (user.rol === 3) return loginAdmin(base, user);
  const res = await api(base, 'POST', '/api/login', { body: { email: user.email, password: user.password } });
  if (res.status !== 200 || !res.body.token) {
    throw new Error(`login falló (${res.status}): ${JSON.stringify(res.body)}`);
  }
  return res.body.token;
}

// Flujo del panel: contraseña y luego el código que llegó por correo (outbox de pruebas).
async function loginAdmin(base, user) {
  const { outbox } = require('../src/lib/mailer');
  const paso1 = await api(base, 'POST', '/api/login-admin', { body: { email: user.email, password: user.password } });
  if (paso1.status !== 200) throw new Error(`login-admin falló (${paso1.status}): ${JSON.stringify(paso1.body)}`);
  const code = outbox.filter((m) => m.to === user.email).at(-1).code;
  const paso2 = await api(base, 'POST', '/api/verify-login-admin', { body: { email: user.email, token: code } });
  if (paso2.status !== 200 || !paso2.body.token) throw new Error(`verify-login-admin falló (${paso2.status}): ${JSON.stringify(paso2.body)}`);
  return paso2.body.token;
}

function idem() {
  return { 'Idempotency-Key': randomUUID() };
}

// Precio base (anti-evasión): al aceptar, la orden espera el pago del precio base. Simula que el cliente ya lo
// pagó en custodia (el cobro real lo prueba solicitudes.test.js): la orden queda ASIGNADA con dirección y chat abiertos.
async function simularPrecioBasePagado(idSolicitud) {
  await getPool().query(
    "UPDATE solicitudes_servicio SET estado = 'ASIGNADA', direccion_liberada = true, estado_pago = 'EN_CUSTODIA' WHERE id_solicitud = $1",
    [idSolicitud]
  );
}

module.exports = { resetDb, startServer, createUser, api, login, idem, getPool, closePool, simularPrecioBasePagado };
