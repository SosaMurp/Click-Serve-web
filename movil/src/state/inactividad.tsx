import React, { useEffect } from 'react';
import { AppState, Keyboard, Platform, View } from 'react-native';
import { useSession } from './session';

// La app no cierra la sesión por inactividad. Mientras la persona la usa se avisa al servidor una vez por
// minuto (con /api/me), que renueva los enlaces de las fotos (vencen a los 5 minutos) y la última actividad.
// Si el servidor enciende el cierre por inactividad (SESSION_IDLE_MIN), es él quien rechaza la sesión.
const AVISO_MS = 60 * 1000;

let ultimoToque = Date.now();
let ultimoAviso = 0;
let mantener = 0;

export function marcarActividad() {
  ultimoToque = Date.now();
}

// Mientras `activo` sea verdadero cuenta como uso aunque nadie toque la pantalla: el técnico que va en
// camino compartiendo su ubicación o el cliente que espera la respuesta de un técnico.
export function useMantenerSesion(activo: boolean) {
  useEffect(() => {
    if (!activo) return undefined;
    mantener += 1;
    return () => {
      mantener -= 1;
      marcarActividad();
    };
  }, [activo]);
}

export function InactividadHost({ children }: { children: React.ReactNode }) {
  const { status, refresh } = useSession();

  useEffect(() => {
    if (status !== 'signedIn') return undefined;
    marcarActividad();

    const revisar = () => {
      const ahora = Date.now();
      if (mantener > 0) ultimoToque = ahora;
      if (ultimoToque > ultimoAviso && ahora - ultimoAviso >= AVISO_MS) {
        ultimoAviso = ahora;
        refresh();
      }
    };

    const timer = setInterval(revisar, 10000);
    // Volver de segundo plano cuenta como uso: se renuevan los enlaces de inmediato.
    const app = AppState.addEventListener('change', (estado) => { if (estado === 'active') { marcarActividad(); revisar(); } });
    const teclado = Keyboard.addListener('keyboardDidShow', marcarActividad);
    let quitarWeb: (() => void) | undefined;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const h = () => marcarActividad();
      window.addEventListener('pointerdown', h, true);
      window.addEventListener('keydown', h, true);
      window.addEventListener('wheel', h, { capture: true, passive: true });
      quitarWeb = () => {
        window.removeEventListener('pointerdown', h, true);
        window.removeEventListener('keydown', h, true);
        window.removeEventListener('wheel', h, true);
      };
    }
    return () => {
      clearInterval(timer);
      app.remove();
      teclado.remove();
      quitarWeb?.();
    };
  }, [status, refresh]);

  // Cualquier toque o deslizamiento en la pantalla cuenta como actividad (sin quitarle el toque a nadie).
  return (
    <View
      style={{ flex: 1 }}
      onStartShouldSetResponderCapture={() => { marcarActividad(); return false; }}
      onMoveShouldSetResponderCapture={() => { marcarActividad(); return false; }}
    >
      {children}
    </View>
  );
}
