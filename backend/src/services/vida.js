const crypto = require('crypto');
const { HttpError } = require('../lib/http');
const { signTicket, readTicket, sha256 } = require('../lib/ine/ticket');
const { fetchWithTimeout } = require('./payments');

// Prueba de vida (observación del asesor: que no se brinquen la validación facial con fotos o pantallas).
// La persona toma tres fotos: de frente y dos retos en un orden aleatorio que decide el servidor
// (girar la cabeza y abrir la boca). El servicio biométrico revisa que cada foto cumpla su reto y que las
// tres sean de la misma persona. Una foto impresa o en pantalla no puede girar ni abrir la boca, y el orden
// aleatorio con 5 minutos de vigencia evita reutilizar una grabación.
const RETOS = ['GIRA', 'BOCA'];
const RETO_TTL_MS = 5 * 60 * 1000;
const TIMEOUT_MS = 12000;

const INSTRUCCIONES = {
  FRENTE: 'Mira de frente a la cámara, con la boca cerrada.',
  GIRA: 'Gira la cabeza hacia un lado (como si vieras sobre tu hombro).',
  BOCA: 'Abre bien la boca, como diciendo «A».',
};

function nuevoReto() {
  const retos = crypto.randomInt(2) ? [...RETOS] : [...RETOS].reverse();
  const token = signTicket({ tipo: 'reto_vida', retos, nonce: crypto.randomUUID() }, Date.now(), RETO_TTL_MS);
  return {
    reto: token,
    vence_en_seg: RETO_TTL_MS / 1000,
    pasos: ['FRENTE', ...retos].map((id) => ({ id, instruccion: INSTRUCCIONES[id] })),
  };
}

function leerReto(token) {
  const t = readTicket(token);
  if (!t || t.tipo !== 'reto_vida' || !Array.isArray(t.retos)) {
    throw new HttpError(409, 'LIVENESS_EXPIRED', 'El tiempo para la prueba de vida terminó. Empieza de nuevo.');
  }
  return t.retos;
}

// Fotos de la prueba: frente, reto1 y reto2 (multer .fields). Las tres deben ser distintas.
function fotos(req) {
  const f = (k) => req.files?.[k]?.[0] || null;
  const out = { frente: f('frente') || f('live_image'), reto1: f('reto1'), reto2: f('reto2') };
  if (!out.frente || !out.reto1 || !out.reto2) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Toma las tres fotos de la prueba de vida: de frente y los dos retos.');
  }
  const hashes = new Set([out.frente, out.reto1, out.reto2].map((x) => sha256(x.buffer)));
  if (hashes.size < 3) throw new HttpError(422, 'LIVENESS_FAILED', 'Las tres fotos deben ser distintas: sigue cada instrucción.');
  return out;
}

async function verificar({ frente, reto1, reto2 }, retos) {
  const form = new FormData();
  for (const [k, file] of Object.entries({ frente, reto1, reto2 })) {
    form.append(k, new Blob([file.buffer], { type: file.mimetype }), file.originalname || `${k}.jpg`);
  }
  form.append('retos', retos.join(','));
  const base = process.env.BIOMETRIC_SERVICE_URL || 'http://127.0.0.1:8000';
  let resp;
  let body;
  try {
    resp = await fetchWithTimeout(`${base}/liveness`, { method: 'POST', body: form }, TIMEOUT_MS);
    body = await resp.json().catch(() => ({}));
  } catch {
    throw new HttpError(503, 'BIOMETRIC_UNAVAILABLE', 'El servicio de verificación facial no está disponible. Intenta más tarde.');
  }
  if (!resp.ok) throw new HttpError(422, 'LIVENESS_FAILED', body.detail || 'No pudimos revisar tus fotos. Tómalas otra vez con buena luz.');
  if (body.vivo !== true) throw new HttpError(422, 'LIVENESS_FAILED', body.motivo || 'No pudimos confirmar la prueba de vida. Inténtalo de nuevo.');
  return body;
}

// Ticket para el registro: liga la prueba de vida a la foto de frente que después se sube como rostro.
const ticketRostro = (frente) => signTicket({ tipo: 'rostro', hash: sha256(frente.buffer), vida: true });

function rostroVerificado(token, rostro) {
  const t = readTicket(token);
  return Boolean(t && t.tipo === 'rostro' && t.vida === true && rostro && t.hash === sha256(rostro.buffer));
}

module.exports = { RETOS, INSTRUCCIONES, nuevoReto, leerReto, fotos, verificar, ticketRostro, rostroVerificado };
