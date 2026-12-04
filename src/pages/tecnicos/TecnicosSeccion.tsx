import Secciones from '@components/ui/Secciones'
import { usePendientes } from '@hooks/useDashboard'
import ValidacionesPage from '@pages/validaciones/ValidacionesPage'
import TecnicosPage from './TecnicosPage'

/** Técnicos: primero los que esperan aprobación; después la lista completa. */
export default function TecnicosSeccion() {
  const porAprobar = usePendientes().data?.validaciones ?? 0
  return (
    <Secciones title="Técnicos" sub="Aprueba a los nuevos y consulta a todos los registrados" pestanas={[
      { id: 'por-aprobar', label: 'Por aprobar', pendientes: porAprobar, contenido: <ValidacionesPage /> },
      { id: 'todos', label: 'Todos los técnicos', contenido: <TecnicosPage tipo="tecnicos" /> },
    ]} />
  )
}
