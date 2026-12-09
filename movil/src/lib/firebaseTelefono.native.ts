// Verificación del celular con Firebase Phone Auth (solo en el APK hecho con EAS y con google-services.json).
// Firebase manda el SMS y confirma el código; la app le pasa al backend el ID token que da Firebase.
// En Expo Go o en un build sin Firebase no hay app de Firebase y se usa el envío del backend.
type Confirmacion = { confirm: (codigo: string) => Promise<{ user: unknown } | null> };

function modulos() {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const app = require('@react-native-firebase/app');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const auth = require('@react-native-firebase/auth');
    app.getApp(); // lanza si el build no trae google-services.json
    return auth;
  } catch {
    return null;
  }
}

export const firebaseDisponible = () => modulos() !== null;

let pendiente: Confirmacion | null = null;

// Manda el SMS al número de 10 dígitos (México).
export async function enviarCodigoFirebase(telefono10: string) {
  const fb = modulos();
  if (!fb) throw new Error('Firebase no está disponible en esta versión de la app.');
  pendiente = await fb.signInWithPhoneNumber(fb.getAuth(), `+52${telefono10}`);
}

// Confirma el código y devuelve el ID token para el backend. Cierra la sesión de Firebase después:
// la sesión de la app es la del backend, Firebase solo sirve para confirmar el número.
export async function confirmarCodigoFirebase(codigo: string): Promise<string> {
  const fb = modulos();
  if (!fb || !pendiente) throw new Error('Pide un código nuevo.');
  const cred = await pendiente.confirm(codigo);
  const auth = fb.getAuth();
  const user = cred?.user ?? auth.currentUser; // en Android el SMS a veces se confirma solo
  if (!user) throw new Error('No pudimos confirmar el código. Pide uno nuevo.');
  const token: string = await fb.getIdToken(user, true);
  pendiente = null;
  fb.signOut(auth).catch(() => {});
  return token;
}

// Mensajes de Firebase en español (los códigos vienen como "auth/...").
export function mensajeFirebase(e: unknown): string {
  const code = String((e as { code?: string })?.code || '');
  if (code.includes('invalid-verification-code')) return 'El código no es correcto. Revísalo e intenta de nuevo.';
  if (code.includes('session-expired') || code.includes('code-expired')) return 'El código venció. Pide uno nuevo.';
  if (code.includes('too-many-requests') || code.includes('quota-exceeded')) return 'Pediste demasiados códigos. Espera unos minutos e intenta de nuevo.';
  if (code.includes('invalid-phone-number')) return 'Tu número no es válido. Revísalo en tus datos personales.';
  if (code.includes('network')) return 'Sin conexión. Revisa tu internet e intenta de nuevo.';
  return (e as Error)?.message || 'No pudimos enviar el código. Intenta de nuevo.';
}
