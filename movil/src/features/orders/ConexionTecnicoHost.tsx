import { useCallback } from 'react';
import { useRealtime } from '../../state/realtime';
import { toast } from '../../ui/toast';

// RNF-17/34: el servidor detecta en segundos cuando el técnico de un servicio en curso se queda sin conexión
// (y cuando vuelve) y se lo avisa al cliente, para que no crea que el técnico dejó de responder.
export function ConexionTecnicoHost() {
  useRealtime('tecnico.conexion', useCallback((d: { folio?: string; conectado: boolean }) => {
    if (d.conectado) toast.success(`Tu técnico volvió a conectarse${d.folio ? ` (${d.folio})` : ''}.`);
    else toast.warning(`Tu técnico perdió la conexión${d.folio ? ` (${d.folio})` : ''}. Te avisamos en cuanto vuelva.`);
  }, []));
  return null;
}
