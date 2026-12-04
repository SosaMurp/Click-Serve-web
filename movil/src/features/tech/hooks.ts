import { solicitudesApi, tecnicoApi } from '../../api/endpoints';
import { useLoader } from '../../lib/useLoader';
import { useRealtime } from '../../state/realtime';

export type Vista = 'nuevas' | 'en_curso' | 'historial';

const LIST_EVENTS = ['solicitud.nueva', 'solicitud.propuesta', 'solicitud.actualizada'];

// Resumen del panel del técnico (ganancias, contadores, saldo) con recarga en tiempo real.
export function useResumenTecnico() {
  const loader = useLoader(() => tecnicoApi.resumen(), []);
  useRealtime([...LIST_EVENTS, 'billetera.actualizada', 'calificacion.recibida'], () => loader.reload());
  return loader;
}

// Lista de trabajos por pestaña (RF-58/111/122/123).
export function useTrabajos(vista: Vista) {
  const loader = useLoader(() => solicitudesApi.delTecnico(vista), [vista]);
  useRealtime(LIST_EVENTS, () => loader.reload());
  // Otro técnico la aceptó: se quita al momento (sin esperar la recarga) del mapa y de la lista.
  useRealtime('solicitud.tomada', (d: { id_solicitud: number }) => {
    if (vista !== 'nuevas') return;
    loader.setData((prev) => (prev ? { ...prev, solicitudes: prev.solicitudes.filter((x) => x.id_solicitud !== d.id_solicitud) } : prev));
  });
  return loader;
}
