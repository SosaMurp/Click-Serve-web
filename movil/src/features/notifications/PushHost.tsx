import { useEffect } from 'react';
import { Platform } from 'react-native';
import { router } from 'expo-router';
import { useSession } from '../../state/session';

type Datos = { tipo?: string; id_solicitud?: number | string; id_conversacion?: number | string; estado?: string };

// A qué pantalla lleva una notificación al tocarla, según su contenido y quién la recibe.
export function rutaDeNotificacion(d: Datos, rol: string | undefined): string | null {
  if (d.tipo === 'chat_directo' && d.id_conversacion) return `/chat-directo/${d.id_conversacion}`;
  if (d.tipo === 'chat' && d.id_solicitud) return `/chat/${d.id_solicitud}`;
  if (d.tipo === 'especialidad') return '/especialidades';
  if (d.id_solicitud) {
    if (rol === 'tecnico') return d.tipo === 'nueva' ? `/solicitud/${d.id_solicitud}` : `/trabajo/${d.id_solicitud}`;
    if (rol === 'cliente') return `/orden/${d.id_solicitud}`;
  }
  return null;
}

// Notificaciones push en un build propio (EAS): las muestra también con la app abierta y, al tocarlas,
// abre el servicio, el chat o la pantalla que corresponde. En la web y en Expo Go no hace nada.
export function PushHost() {
  const { user } = useSession();
  const rol = user?.rol;

  useEffect(() => {
    if (Platform.OS === 'web' || !rol) return;
    let quitar: (() => void) | undefined;
    let vivo = true;
    (async () => {
      const { default: Constants, ExecutionEnvironment } = await import('expo-constants');
      if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return;
      const Notifications = await import('expo-notifications');
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: true,
          shouldSetBadge: false,
        }),
      });
      const abrir = (r: import('expo-notifications').NotificationResponse | null) => {
        if (!r || r.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
        const ruta = rutaDeNotificacion((r.notification.request.content.data || {}) as Datos, rol);
        if (ruta) router.push(ruta as never);
      };
      // La app se abrió tocando una notificación (estaba cerrada).
      const ultima = Notifications.getLastNotificationResponse();
      if (vivo && ultima) {
        abrir(ultima);
        Notifications.clearLastNotificationResponse();
      }
      const sub = Notifications.addNotificationResponseReceivedListener(abrir);
      quitar = () => sub.remove();
      if (!vivo) quitar();
    })().catch(() => {});
    return () => { vivo = false; quitar?.(); };
  }, [rol]);

  return null;
}
