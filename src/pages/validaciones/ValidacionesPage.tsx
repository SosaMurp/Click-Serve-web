import { useState } from 'react'
import { Search } from 'lucide-react'
import { Badge } from '@components/ui'
import PageHeader from '@components/ui/PageHeader'
import TechProfileModal from '@components/modals/TechProfileModal'
import './validaciones.css'
import { useVerifications, useApproveTechnician, useRejectTechnician } from '../../hooks/useAdminQueries'
import { formatearTelefono } from '../../lib/formatos'
import type { ExpedienteTecnicoRow } from '../../types/api'

/** "hace 3 días", "hoy", "ayer": lo que importa en una cola es cuánto lleva esperando */
function espera(iso: string) {
  const dias = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)
  if (dias <= 0) return 'Hoy'
  if (dias === 1) return 'Ayer'
  if (dias < 30) return `Hace ${dias} días`
  return new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })
}

// Fila de la cola a partir de la solicitud del técnico
function aFila(e: ExpedienteTecnicoRow) {
  return {
    id: e.id_usuario,
    nombre: `${e.nombre} ${e.apellido}`,
    contacto: e.telefono ? formatearTelefono(e.telefono) : e.correo,
    especialidad: e.especialidad || 'Sin especialidad',
    documentos: e.documentos_pendientes ?? 0,
    cedula: !!e.verificado_sep,
    fecha: e.fecha_solicitud,
  }
}
type Fila = ReturnType<typeof aFila>

/** Técnicos que esperan aprobación. Cada solicitud se revisa y se decide en la misma ventana. */
export default function ValidacionesPage() {
  const [search, setSearch] = useState('')
  const [revisando, setRevisando] = useState<Fila | null>(null)

  const { data: solicitudes, isLoading, isError } = useVerifications('pendientes')
  const aprobar = useApproveTechnician()
  const rechazar = useRejectTechnician()

  const filas: Fila[] = (solicitudes || []).map(aFila)
  const q = search.trim().toLowerCase()
  const visibles = filas.filter(r => !q || r.nombre.toLowerCase().includes(q) || r.especialidad.toLowerCase().includes(q))

  // Lanza el error para que el expediente lo muestre y siga abierto
  const resolver = async (aprobado: boolean, motivo?: string, bloquear?: boolean) => {
    if (!revisando) return
    if (aprobado) await aprobar.mutateAsync(revisando.id)
    else await rechazar.mutateAsync({ id: revisando.id, payload: { motivoRechazo: motivo || 'Rechazado', bloquearUsuario: !!bloquear } })
  }

  return (
    <div className="val-page fade-in">
      <PageHeader title="Técnicos por aprobar" sub="Revisa sus documentos y decide si pueden trabajar en la app" />

      <div className="val-toolbar">
        <div className="val-search">
          <Search size={14} aria-hidden />
          <input type="search" aria-label="Buscar solicitudes" placeholder="Buscar por nombre o especialidad…" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
      </div>

      <div className="dash-card" style={{ padding: 0, overflow: 'hidden' }}>
        {isLoading ? (
          <p role="status" className="srv-state">Cargando solicitudes…</p>
        ) : isError ? (
          <p role="alert" className="srv-state srv-state--error">No se pudieron cargar las solicitudes. Revisa tu conexión y vuelve a intentarlo.</p>
        ) : (
          <div className="table-scroll"><table className="dash-table val-table">
            <thead>
              <tr>
                <th>Técnico</th>
                <th>Especialidad</th>
                <th>Documentos</th>
                <th>Cédula</th>
                <th>Espera</th>
                <th><span className="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              {visibles.length === 0 && (
                <tr><td colSpan={6} className="table-empty">
                  {filas.length > 0 ? 'Ninguna solicitud coincide con la búsqueda' : 'No hay técnicos esperando aprobación'}
                </td></tr>
              )}
              {visibles.map(row => (
                <tr key={row.id}>
                  <td>
                    <button type="button" className="val-tech-cell val-tech-btn" onClick={() => setRevisando(row)} aria-label={`Revisar la solicitud de ${row.nombre}`}>
                      <div className="val-avatar" aria-hidden>{row.nombre[0]}</div>
                      <div>
                        <p className="dash-table-name">{row.nombre}</p>
                        <p className="dash-table-id">{row.contacto}</p>
                      </div>
                    </button>
                  </td>
                  <td><span className="dash-table-spec">{row.especialidad}</span></td>
                  <td>
                    {row.documentos > 0
                      ? <Badge variant="warning">{row.documentos} por revisar</Badge>
                      : <Badge variant="neutral">Sin pendientes</Badge>}
                  </td>
                  <td>{row.cedula ? <Badge variant="success">Verificada</Badge> : <Badge variant="neutral">Sin cédula</Badge>}</td>
                  <td><span className="val-time">{espera(row.fecha)}</span></td>
                  <td>
                    <button className="val-action-btn val-action-btn--dark" onClick={() => setRevisando(row)}>Revisar</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </div>

      {/* Se monta al abrir: cada revisión empieza en Documentos y sin decisión tomada */}
      {revisando && (
        <TechProfileModal key={revisando.id} isOpen onClose={() => setRevisando(null)} userId={revisando.id}
          pestanaInicial="documentos" onResolve={resolver} />
      )}
    </div>
  )
}
