import { lazy, Suspense } from 'react'
import Secciones from '@components/ui/Secciones'
import ServiciosPage from './ServiciosPage'

// Leaflet solo se descarga al abrir la vista de mapa
const MapaPage = lazy(() => import('@pages/mapa/MapaPage'))

/** Servicios: los mismos servicios vistos como lista o sobre el mapa de la ciudad. */
export default function ServiciosSeccion() {
  return (
    <Secciones title="Servicios" sub="Todas las solicitudes de la plataforma" pestanas={[
      { id: 'lista', label: 'Lista', contenido: <ServiciosPage /> },
      { id: 'mapa', label: 'Mapa en vivo', contenido: (
        <Suspense fallback={<p role="status" className="sec-cargando">Cargando mapa…</p>}><MapaPage /></Suspense>
      ) },
    ]} />
  )
}
