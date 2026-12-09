const { HttpError } = require('../lib/http');
const { normalizePhoneMx } = require('../lib/validators');

// Verificación del celular con Firebase Phone Auth: la app manda y confirma el SMS con Firebase (los
// primeros 10 SMS del día no se cobran) y aquí solo se comprueba el ID token que Firebase le dio.
// Para validar el token basta el ID del proyecto (FIREBASE_PROJECT_ID): no hace falta la llave privada.
let auth = null;

function firebaseAuth() {
  if (auth) return auth;
  const projectId = process.env.FIREBASE_PROJECT_ID;
  if (!projectId) {
    throw new HttpError(503, 'FIREBASE_UNAVAILABLE', 'La verificación por SMS no está disponible en este momento. Intenta más tarde.');
  }
  const { initializeApp, getApps } = require('firebase-admin/app');
  const { getAuth } = require('firebase-admin/auth');
  const app = getApps().find((a) => a.name === 'telefono') || initializeApp({ projectId }, 'telefono');
  auth = getAuth(app);
  return auth;
}

// Devuelve el número (10 dígitos) que Firebase confirmó para ese token, o lanza 400 si el token no sirve.
async function telefonoDeToken(idToken) {
  if (!idToken || typeof idToken !== 'string' || idToken.length > 4096) {
    throw new HttpError(400, 'INVALID_TOKEN', 'No pudimos confirmar tu número. Pide un código nuevo.');
  }
  let decoded;
  try {
    decoded = await module.exports.verificar(idToken);
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(400, 'INVALID_TOKEN', 'No pudimos confirmar tu número. Pide un código nuevo.');
  }
  const telefono = normalizePhoneMx(decoded?.phone_number);
  if (!telefono) throw new HttpError(400, 'INVALID_TOKEN', 'No pudimos confirmar tu número. Pide un código nuevo.');
  return telefono;
}

// Separado para poder simularlo en las pruebas (sin llamar a Google).
const verificar = (idToken) => firebaseAuth().verifyIdToken(idToken);

module.exports = { telefonoDeToken, verificar };
