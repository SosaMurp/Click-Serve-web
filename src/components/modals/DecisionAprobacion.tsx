import { useId, useState } from 'react'
import { Check, X } from 'lucide-react'
import { Button } from '@components/ui'
import { toast } from '@components/ui/Toaster'
import { mensajeDeError } from '@/lib/errores'

interface DecisionAprobacionProps {
  nombre: string
  /** Debe completar la acción en el servidor; si falla, se muestra el error y el expediente sigue abierto. */
  onResolve: (aprobado: boolean, motivo?: string, bloquear?: boolean) => Promise<void>
  /** Se llama cuando la decisión quedó guardada */
  onListo: () => void
}

const MOTIVOS = [
  'Documentos borrosos o ilegibles',
  'La cédula no coincide con la SEP',
  'La foto no coincide con la INE',
  'Sospecha de documentos falsos',
]

/**
 * Pie del expediente para aprobar o rechazar a un técnico sin salir de donde se ven sus documentos.
 * Aprobar es un clic; rechazar pide el motivo, que se le envía al técnico.
 */
export default function DecisionAprobacion({ nombre, onResolve, onListo }: DecisionAprobacionProps) {
  const [rechazando, setRechazando] = useState(false)
  const [motivo, setMotivo] = useState(MOTIVOS[0])
  const [otro, setOtro] = useState('')
  const [bloquear, setBloquear] = useState(false)
  const [guardando, setGuardando] = useState<'aprobar' | 'rechazar' | null>(null)
  const [error, setError] = useState('')
  const motivoId = useId()
  const otroId = useId()

  const resolver = async (aprobado: boolean) => {
    const final = (motivo === 'Otro' ? otro : motivo).trim()
    if (!aprobado && final.length < 3) { setError('Escribe el motivo del rechazo.'); return }
    setError('')
    setGuardando(aprobado ? 'aprobar' : 'rechazar')
    try {
      await onResolve(aprobado, aprobado ? undefined : final, bloquear)
      toast.success(aprobado
        ? `${nombre} quedó aprobado y ya puede aceptar servicios.`
        : `Rechazaste a ${nombre}${bloquear ? ' y bloqueaste su cuenta' : ''}. Le avisamos el motivo.`)
      onListo()
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo guardar la decisión. Intenta de nuevo.'))
    } finally {
      setGuardando(null)
    }
  }

  if (rechazando) {
    return (
      <div className="decision-pie decision-pie--rechazo">
        <div className="decision-campos">
          <div className="field">
            <label className="field-label" htmlFor={motivoId}>¿Por qué lo rechazas?</label>
            <select id={motivoId} className="field-input" value={motivo} onChange={e => setMotivo(e.target.value)}>
              {MOTIVOS.map(m => <option key={m} value={m}>{m}</option>)}
              <option value="Otro">Otro motivo…</option>
            </select>
          </div>
          {motivo === 'Otro' && (
            <div className="field">
              <label className="field-label" htmlFor={otroId}>Motivo</label>
              <input id={otroId} className="field-input" placeholder="Lo verá el técnico" value={otro} onChange={e => setOtro(e.target.value)} />
            </div>
          )}
          <label className="decision-check">
            <input type="checkbox" checked={bloquear} onChange={e => setBloquear(e.target.checked)} />
            Bloquear la cuenta para que no vuelva a registrarse
          </label>
        </div>
        {error && <p role="alert" className="decision-error">{error}</p>}
        <div className="decision-botones">
          <Button variant="ghost" onClick={() => { setRechazando(false); setError('') }} disabled={!!guardando}>Cancelar</Button>
          <Button variant="danger" loading={guardando === 'rechazar'} onClick={() => resolver(false)}>Rechazar</Button>
        </div>
      </div>
    )
  }

  return (
    <div className="decision-pie">
      <p className="decision-ayuda">Revisa sus documentos antes de decidir.</p>
      {error && <p role="alert" className="decision-error">{error}</p>}
      <div className="decision-botones">
        <Button variant="outline" onClick={() => setRechazando(true)} disabled={!!guardando}><X size={15} aria-hidden /> Rechazar</Button>
        <Button variant="primary" loading={guardando === 'aprobar'} onClick={() => resolver(true)}><Check size={15} aria-hidden /> Aprobar</Button>
      </div>
    </div>
  )
}
