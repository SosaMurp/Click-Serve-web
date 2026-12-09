import { useState } from 'react'
import { ExternalLink, X } from 'lucide-react'
import { Badge, Button } from '@components/ui'
import PageHeader from '@components/ui/PageHeader'
import { toast } from '@components/ui/Toaster'
import { mensajeDeError } from '@/lib/errores'
import '@pages/validaciones/validaciones.css'
import {
  useEspecialidadesRevision, useRevisarEspecialidad,
  useSolicitudesEspecialidad, useRevisarSolicitudEspecialidad,
} from '../../hooks/useAdminQueries'
import type { EspecialidadRevision, SolicitudEspecialidadRow } from '../../types/api'

// Las dos cosas que el técnico manda desde "Especialidades" en la app y que el administrador decide aquí:
//  1. Especialidades del catálogo con su comprobante (sin aprobarlas no recibe solicitudes de esa área).
//  2. Especialidades que no están en el catálogo: al aprobarlas se dan de alta y quedan aprobadas para él.
// La decisión le llega al técnico al momento (aviso en la app y notificación push).

function espera(iso: string) {
  const dias = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)
  if (dias <= 0) return 'Hoy'
  if (dias === 1) return 'Ayer'
  if (dias < 30) return `Hace ${dias} días`
  return new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })
}

const nombreTecnico = (r: { tecnico_nombre: string; tecnico_apellido: string }) => `${r.tecnico_nombre} ${r.tecnico_apellido}`.trim()

function Comprobante({ url }: { url: string | null }) {
  if (!url) return <Badge variant="warning">Sin comprobante</Badge>
  return (
    <a className="val-action-btn" href={url} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      Ver comprobante <ExternalLink size={12} aria-hidden />
    </a>
  )
}

function Tecnico({ r }: { r: { tecnico_nombre: string; tecnico_apellido: string; tecnico_correo: string } }) {
  const nombre = nombreTecnico(r)
  return (
    <div className="val-tech-cell">
      <div className="val-avatar" aria-hidden>{nombre[0] || '?'}</div>
      <div>
        <p className="dash-table-name">{nombre}</p>
        <p className="dash-table-id">{r.tecnico_correo}</p>
      </div>
    </div>
  )
}

type Revision =
  | { tipo: 'catalogo'; fila: EspecialidadRevision }
  | { tipo: 'nueva'; fila: SolicitudEspecialidadRow }

export default function EspecialidadesPage() {
  const catalogo = useEspecialidadesRevision('EN_REVISION')
  const nuevas = useSolicitudesEspecialidad('EN_REVISION')
  const [revisando, setRevisando] = useState<Revision | null>(null)

  return (
    <div className="val-page fade-in">
      <PageHeader title="Especialidades por revisar" sub="Lo que los técnicos envían desde la app. Al decidir, el técnico recibe el aviso al momento." />

      <div className="dash-card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="fin-queue-header">
          <h2 className="dash-card-title">Especialidades nuevas por dar de alta</h2>
        </div>
        {nuevas.isLoading ? (
          <p role="status" className="srv-state">Cargando solicitudes…</p>
        ) : nuevas.isError ? (
          <p role="alert" className="srv-state srv-state--error">No se pudieron cargar las solicitudes. Revisa tu conexión y vuelve a intentarlo.</p>
        ) : (
          <div className="table-scroll"><table className="dash-table val-table">
            <thead>
              <tr><th>Técnico</th><th>Especialidad que pide</th><th>Comprobante</th><th>Espera</th><th><span className="sr-only">Acciones</span></th></tr>
            </thead>
            <tbody>
              {(nuevas.data ?? []).length === 0 && (
                <tr><td colSpan={5} className="table-empty">Ningún técnico ha pedido una especialidad nueva</td></tr>
              )}
              {(nuevas.data ?? []).map(s => (
                <tr key={s.id_solicitud_esp}>
                  <td><Tecnico r={s} /></td>
                  <td>
                    <p className="dash-table-name">{s.nombre}</p>
                    {s.descripcion && <p className="dash-table-id" style={{ maxWidth: 360, whiteSpace: 'normal' }}>{s.descripcion}</p>}
                  </td>
                  <td><Comprobante url={s.comprobante_url} /></td>
                  <td><span className="val-time">{espera(s.fecha_creacion)}</span></td>
                  <td><button className="val-action-btn val-action-btn--dark" onClick={() => setRevisando({ tipo: 'nueva', fila: s })}>Revisar</button></td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </div>

      <div className="dash-card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="fin-queue-header">
          <h2 className="dash-card-title">Especialidades del catálogo con comprobante</h2>
        </div>
        {catalogo.isLoading ? (
          <p role="status" className="srv-state">Cargando especialidades…</p>
        ) : catalogo.isError ? (
          <p role="alert" className="srv-state srv-state--error">No se pudieron cargar las especialidades. Revisa tu conexión y vuelve a intentarlo.</p>
        ) : (
          <div className="table-scroll"><table className="dash-table val-table">
            <thead>
              <tr><th>Técnico</th><th>Especialidad</th><th>Comprobante</th><th>Espera</th><th><span className="sr-only">Acciones</span></th></tr>
            </thead>
            <tbody>
              {(catalogo.data ?? []).length === 0 && (
                <tr><td colSpan={5} className="table-empty">No hay especialidades esperando revisión</td></tr>
              )}
              {(catalogo.data ?? []).map(e => (
                <tr key={e.id_especialidad}>
                  <td><Tecnico r={e} /></td>
                  <td><span className="dash-table-spec">{e.nombre}</span></td>
                  <td><Comprobante url={e.comprobante_url} /></td>
                  <td><span className="val-time">{espera(e.fecha_creacion)}</span></td>
                  <td><button className="val-action-btn val-action-btn--dark" onClick={() => setRevisando({ tipo: 'catalogo', fila: e })}>Revisar</button></td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </div>

      {revisando && (
        <RevisionModal key={`${revisando.tipo}-${revisando.tipo === 'nueva' ? revisando.fila.id_solicitud_esp : revisando.fila.id_especialidad}`}
          revision={revisando} onClose={() => setRevisando(null)} />
      )}
    </div>
  )
}

/** Una sola ventana para decidir: aprobar (en las nuevas se puede ajustar el nombre y el precio base) o rechazar con motivo. */
function RevisionModal({ revision, onClose }: { revision: Revision; onClose: () => void }) {
  const revisarCatalogo = useRevisarEspecialidad()
  const revisarNueva = useRevisarSolicitudEspecialidad()
  const esNueva = revision.tipo === 'nueva'
  const fila = revision.fila
  const [rechazando, setRechazando] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [nombre, setNombre] = useState(fila.nombre)
  const [precioMin, setPrecioMin] = useState('')
  const [precioMax, setPrecioMax] = useState('')
  const [error, setError] = useState('')
  const guardando = revisarCatalogo.isPending || revisarNueva.isPending
  const sinComprobante = !fila.comprobante_url

  const decidir = async (decision: 'APROBAR' | 'RECHAZAR') => {
    if (decision === 'RECHAZAR' && motivo.trim().length < 3) { setError('Escribe el motivo: el técnico lo verá en la app.'); return }
    if (decision === 'APROBAR' && esNueva && nombre.trim().length < 3) { setError('Escribe el nombre con el que se dará de alta.'); return }
    setError('')
    try {
      const r = revision.tipo === 'nueva'
        ? await revisarNueva.mutateAsync({ id: revision.fila.id_solicitud_esp, payload: {
            decision, motivo: decision === 'RECHAZAR' ? motivo.trim() : undefined,
            nombre: decision === 'APROBAR' ? nombre.trim() : undefined,
            precio_min: decision === 'APROBAR' && precioMin ? precioMin : undefined,
            precio_max: decision === 'APROBAR' && precioMax ? precioMax : undefined,
          } })
        : await revisarCatalogo.mutateAsync({ id: revision.fila.id_especialidad, decision, motivo: decision === 'RECHAZAR' ? motivo.trim() : undefined })
      toast.success(r.mensaje)
      onClose()
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo guardar la decisión. Intenta de nuevo.'))
    }
  }

  return (
    <div className="modal-backdrop">
      <div className="modal-container modal-container--sm fade-in">
        <div className="modal-header">
          <div className="modal-title-wrap">
            <h3 className="modal-title">{esNueva ? 'Especialidad nueva' : 'Especialidad con comprobante'}</h3>
            <p className="modal-subtitle">De {nombreTecnico(fila)}</p>
          </div>
          <button className="modal-close-btn" onClick={onClose} aria-label="Cerrar"><X size={18} /></button>
        </div>

        <div className="modal-body" style={{ gap: 14 }}>
          <div>
            <p className="field-label" style={{ marginBottom: 4 }}>Especialidad</p>
            <p className="dash-table-name" style={{ margin: 0 }}>{fila.nombre}</p>
            {revision.tipo === 'nueva' && revision.fila.descripcion && (
              <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-mid)' }}>{revision.fila.descripcion}</p>
            )}
          </div>
          <div>
            <p className="field-label" style={{ marginBottom: 6 }}>Comprobante</p>
            <Comprobante url={fila.comprobante_url} />
          </div>

          {rechazando ? (
            <div className="field">
              <label className="field-label" htmlFor="esp-motivo">¿Por qué no la apruebas?</label>
              <textarea id="esp-motivo" className="field-input" style={{ minHeight: 80, fontFamily: 'inherit' }} maxLength={300}
                placeholder="Lo verá el técnico en la app" value={motivo} onChange={e => setMotivo(e.target.value)} autoFocus />
            </div>
          ) : esNueva ? (
            <>
              <div className="field">
                <label className="field-label" htmlFor="esp-nombre">Nombre en el catálogo</label>
                <input id="esp-nombre" className="field-input" maxLength={60} value={nombre} onChange={e => setNombre(e.target.value)} />
                <span className="field-msg">Si ya existe una con ese nombre, se usa la del catálogo en lugar de crear otra.</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div className="field">
                  <label className="field-label" htmlFor="esp-min">Precio base mínimo (opcional)</label>
                  <input id="esp-min" className="field-input" inputMode="decimal" placeholder="$" value={precioMin} onChange={e => setPrecioMin(e.target.value)} />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="esp-max">Precio base máximo (opcional)</label>
                  <input id="esp-max" className="field-input" inputMode="decimal" placeholder="$" value={precioMax} onChange={e => setPrecioMax(e.target.value)} />
                </div>
              </div>
            </>
          ) : sinComprobante ? (
            <p style={{ margin: 0, fontSize: 13, color: 'var(--text-mid)' }}>Sin comprobante no se puede aprobar. Puedes rechazarla para que el técnico lo suba.</p>
          ) : null}

          {error && <p role="alert" style={{ margin: 0, fontSize: 13, color: 'var(--danger-ink)' }}>{error}</p>}
        </div>

        <div className="modal-footer">
          {rechazando ? (
            <>
              <Button variant="ghost" onClick={() => { setRechazando(false); setError('') }} disabled={guardando}>Volver</Button>
              <Button variant="danger" loading={guardando} onClick={() => decidir('RECHAZAR')}>Rechazar</Button>
            </>
          ) : (
            <>
              <Button variant="ghost" onClick={() => setRechazando(true)} disabled={guardando}>Rechazar…</Button>
              <Button variant="primary" loading={guardando} disabled={!esNueva && sinComprobante} onClick={() => decidir('APROBAR')}>
                {esNueva ? 'Aprobar y dar de alta' : 'Aprobar'}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
