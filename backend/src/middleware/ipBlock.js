const { fail } = require('../lib/http');

// RNF-06: bloqueo automático de IP. Cuenta las señales de ataque de cada IP (inicios de sesión fallidos y
// respuestas 429 por demasiados intentos); si en 15 min junta demasiadas, la IP queda bloqueada 30 min
// para toda la API. En memoria: con varias instancias debe compartirse (Redis), con el mismo contrato.
const VENTANA_MS = 15 * 60 * 1000;
const BLOQUEO_MS = 30 * 60 * 1000;
const RUTAS_LOGIN = new Set(['/api/login', '/api/login-admin', '/api/login/verify-2fa']);

const fallos = new Map(); // ip → [marcas de tiempo]
const bloqueadas = new Map(); // ip → hasta (ms)

const limpieza = setInterval(() => {
  const ahora = Date.now();
  for (const [ip, hasta] of bloqueadas) if (hasta <= ahora) bloqueadas.delete(ip);
  for (const [ip, marcas] of fallos) {
    const vigentes = marcas.filter((t) => ahora - t < VENTANA_MS);
    if (vigentes.length) fallos.set(ip, vigentes); else fallos.delete(ip);
  }
}, 60 * 1000);
limpieza.unref();

function maxFallos() {
  const v = Number(process.env.IP_BLOQUEO_FALLOS ?? 20);
  return Number.isFinite(v) && v > 0 ? v : 20;
}

function registrarFallo(ip, req) {
  if (!ip) return;
  const ahora = Date.now();
  const marcas = (fallos.get(ip) || []).filter((t) => ahora - t < VENTANA_MS);
  marcas.push(ahora);
  fallos.set(ip, marcas);
  if (marcas.length >= maxFallos() && !bloqueadas.has(ip)) {
    bloqueadas.set(ip, ahora + BLOQUEO_MS);
    fallos.delete(ip);
    console.warn(`IP bloqueada 30 min por intentos fallidos repetidos: ${ip}`);
    try {
      const { audit } = require('../lib/audit');
      audit(req, 'IP_BLOQUEADA', 'ip', null, { ip, minutos: BLOQUEO_MS / 60000 });
    } catch { /* el registro de auditoría no detiene el bloqueo */ }
  }
}

function ipBlock(req, res, next) {
  const ip = req.ip;
  const hasta = bloqueadas.get(ip);
  if (hasta && hasta > Date.now()) {
    res.set('Retry-After', String(Math.ceil((hasta - Date.now()) / 1000)));
    return fail(res, 403, 'IP_BLOCKED', 'Detectamos demasiados intentos fallidos desde tu red. Intenta de nuevo en 30 minutos.');
  }
  res.on('finish', () => {
    const login = RUTAS_LOGIN.has(req.path) && res.statusCode === 401;
    if (login || res.statusCode === 429) registrarFallo(ip, req);
  });
  return next();
}

// Para pruebas y para que un administrador pueda desbloquear (no expuesto como ruta).
function desbloquear(ip) {
  if (ip) { bloqueadas.delete(ip); fallos.delete(ip); } else { bloqueadas.clear(); fallos.clear(); }
}

module.exports = { ipBlock, registrarFallo, desbloquear, estaBloqueada: (ip) => (bloqueadas.get(ip) || 0) > Date.now() };
