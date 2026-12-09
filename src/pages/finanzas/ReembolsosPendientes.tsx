import { useState } from 'react'
import { X } from 'lucide-react'
import { Button } from '@components/ui'
import { toast } from '@components/ui/Toaster'
import { mensajeDeError } from '@/lib/errores'
import { useCustodias, useMarcarReembolsada } from '../../hooks/useAdminQueries'
import type { CustodiaRow } from '../../types/api'

// Pagos en custodia que hay que devolver al cliente (servicio cancelado o reasignado sin cargo).
// La devolución se hace en la pasarela de pagos; aquí se registra su referencia y el cliente recibe el aviso en la app.

const fmtMXN = (n: number | string) => Number(n).toLocaleString('es-MX', { style: 'currency', currency: 'MXN' })
const fecha = (iso: string) => new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' })

export default function ReembolsosPendientes() {
  const { data, isLoading, isError } = useCustodias('REEMBOLSO_PENDIENTE')
  const [abierta, setAbierta] = useState<CustodiaRow | null>(null)
  const filas = data ?? []

  // Sin pendientes no ocupa espacio: la sección es solo para decidir
  if (!isLoading && !isError && filas.length === 0) return null

  return (
    <div className="dash-card" style={{ padding: 0, overflow: 'hidden' }}>
      <div className="fin-queue-header">
        <h2 className="dash-card-title">Reembolsos por hacer</h2>
      </div>
      {isLoading ? (
        <div role="status" style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-mid)' }}>Cargando reembolsos…</div>
      ) : isError ? (
        <div role="alert" style={{ padding: '2rem', textAlign: 'center', color: 'var(--danger-ink)' }}>No se pudieron cargar los reembolsos. Revisa tu conexión y vuelve a abrir la sección.</div>
      ) : (
        <div className="table-scroll"><table className="dash-table fin-table">
          <thead>
            <tr><th>Servicio / cobro</th><th>Cliente</th><th>Monto a devolver</th><th>Acción</th></tr>
          </thead>
          <tbody>
            {filas.map(c => (
              <tr key={c.id_custodia}>
                <td>
                  <p className="fin-req">{c.folio}</p>
                  <p className="dash-table-id">{fecha(c.fecha_cobro)}{c.referencia ? ` · ${c.referencia}` : ''}</p>
                </td>
                <td><p className="dash-table-name">{`${c.cliente_nombre} ${c.cliente_apellido}`.trim()}</p></td>
                <td><p className="fin-amount">{fmtMXN(c.monto)}</p></td>
                <td><button className="fin-btn-approve" onClick={() => setAbierta(c)}>Registrar reembolso</button></td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
      {abierta && <RegistrarReembolso key={abierta.id_custodia} custodia={abierta} onClose={() => setAbierta(null)} />}
    </div>
  )
}

function RegistrarReembolso({ custodia, onClose }: { custodia: CustodiaRow; onClose: () => void }) {
  const marcar = useMarcarReembolsada()
  const [referencia, setReferencia] = useState('')
  const [error, setError] = useState('')

  const guardar = async () => {
    if (referencia.trim().length < 3) { setError('Escribe la referencia del reembolso que te dio la pasarela.'); return }
    setError('')
    try {
      await marcar.mutateAsync({ id: custodia.id_custodia, referencia: referencia.trim() })
      toast.success(`Reembolso de ${fmtMXN(custodia.monto)} registrado. Le avisamos al cliente.`)
      onClose()
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo registrar el reembolso. Intenta de nuevo.'))
    }
  }

  return (
    <div className="modal-backdrop">
      <div className="modal-container modal-container--sm fade-in">
        <div className="modal-header">
          <div className="modal-title-wrap">
            <h3 className="modal-title">Registrar reembolso</h3>
            <p className="modal-subtitle">{custodia.folio} · {fmtMXN(custodia.monto)} a {`${custodia.cliente_nombre} ${custodia.cliente_apellido}`.trim()}</p>
          </div>
          <button className="modal-close-btn" onClick={onClose} aria-label="Cerrar"><X size={18} /></button>
        </div>
        <div className="modal-body" style={{ gap: 12 }}>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--text-mid)' }}>
            Primero haz la devolución en la pasarela de pagos. Después escribe aquí su referencia.
          </p>
          <div className="field">
            <label className="field-label" htmlFor="reemb-ref">Referencia del reembolso</label>
            <input id="reemb-ref" className="field-input" maxLength={80} value={referencia} onChange={e => setReferencia(e.target.value)} autoFocus />
          </div>
          {error && <p role="alert" style={{ margin: 0, fontSize: 13, color: 'var(--danger-ink)' }}>{error}</p>}
        </div>
        <div className="modal-footer">
          <Button variant="ghost" onClick={onClose} disabled={marcar.isPending}>Cancelar</Button>
          <Button variant="primary" loading={marcar.isPending} onClick={guardar}>Registrar</Button>
        </div>
      </div>
    </div>
  )
}
