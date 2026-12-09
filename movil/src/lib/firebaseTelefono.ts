// En la web no hay Firebase Phone Auth (React Native Firebase es nativo): se usa el envío del backend.
// La versión del celular está en firebaseTelefono.native.ts.
export const firebaseDisponible = () => false;

export async function enviarCodigoFirebase(_telefono10: string): Promise<void> {
  throw new Error('Firebase no está disponible en la web.');
}

export async function confirmarCodigoFirebase(_codigo: string): Promise<string> {
  throw new Error('Firebase no está disponible en la web.');
}

export function mensajeFirebase(e: unknown): string {
  return (e as Error)?.message || 'No pudimos enviar el código. Intenta de nuevo.';
}
