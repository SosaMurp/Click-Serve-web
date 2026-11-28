import Secciones from '@components/ui/Secciones'
import AdministradoresPage from '@pages/administradores/AdministradoresPage'
import ConfiguracionPage from './ConfiguracionPage'

/** Configuración: reglas de la plataforma y quién tiene acceso al panel. */
export default function ConfiguracionSeccion() {
  return (
    <Secciones title="Configuración" sub="Reglas de la plataforma y acceso al panel" pestanas={[
      { id: 'plataforma', label: 'Plataforma', contenido: <ConfiguracionPage /> },
      { id: 'equipo', label: 'Equipo', contenido: <AdministradoresPage /> },
    ]} />
  )
}
