import Secciones from '@components/ui/Secciones'
import { usePendientes } from '@hooks/useDashboard'
import ValidacionesPage from '@pages/validaciones/ValidacionesPage'
import TecnicosPage from './TecnicosPage'
import EspecialidadesPage from './EspecialidadesPage'

/** Técnicos: primero los que esperan aprobación y sus especialidades por revisar; después la lista completa. */
export default function TecnicosSeccion() {
  const pend = usePendientes().data
  const porAprobar = pend?.validaciones ?? 0
  return (
    <Secciones title="Técnicos" sub="Aprueba a los nuevos y consulta a todos los registrados" pestanas={[
      { id: 'por-aprobar', label: 'Por aprobar', pendientes: porAprobar, contenido: <ValidacionesPage /> },
      { id: 'especialidades', label: 'Especialidades', pendientes: pend?.especialidades ?? 0, contenido: <EspecialidadesPage /> },
      { id: 'todos', label: 'Todos los técnicos', contenido: <TecnicosPage tipo="tecnicos" /> },
    ]} />
  )
}
