import type { ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import PageHeader from './PageHeader'
import { EmbebidoCtx } from './embebido'

export interface Pestana {
  id: string
  label: string
  /** Número que espera una decisión en esa pestaña (se resalta) */
  pendientes?: number
  contenido: ReactNode
}

interface SeccionesProps {
  title: string
  sub?: string
  pestanas: Pestana[]
}

/**
 * Página con pestañas de primer nivel bajo un mismo título (p. ej. Servicios: Lista | Mapa).
 * La pestaña activa vive en la URL (?vista=…) para que se pueda enlazar y volver con "Atrás".
 */
export default function Secciones({ title, sub, pestanas }: SeccionesProps) {
  const [params, setParams] = useSearchParams()
  const pedida = params.get('vista')
  const activa = pestanas.find(p => p.id === pedida) ?? pestanas[0]

  return (
    <div className="sec-page fade-in">
      <PageHeader title={title} sub={sub} />
      <div className="sec-tabs" role="tablist" aria-label={title}>
        {pestanas.map(p => (
          <button key={p.id} type="button" role="tab" id={`tab-${p.id}`} aria-selected={p.id === activa.id}
            aria-controls={`panel-${p.id}`}
            className={`sec-tab ${p.id === activa.id ? 'sec-tab--on' : ''}`}
            onClick={() => setParams(prev => { const n = new URLSearchParams(prev); n.set('vista', p.id); return n }, { replace: true })}>
            {p.label}
            {!!p.pendientes && <span className="sec-tab-n">{p.pendientes > 99 ? '99+' : p.pendientes}</span>}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`panel-${activa.id}`} aria-labelledby={`tab-${activa.id}`}>
        <EmbebidoCtx.Provider value={true}>{activa.contenido}</EmbebidoCtx.Provider>
      </div>
    </div>
  )
}
