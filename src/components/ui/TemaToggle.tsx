import { Moon, Sun } from 'lucide-react'
import { setTema, useTema } from '@/lib/tema'

/** Botón para pasar entre modo claro y modo oscuro: muestra el ícono del modo al que cambia */
export default function TemaToggle({ className = '' }: { className?: string }) {
  const tema = useTema()
  const destino = tema === 'oscuro' ? 'claro' : 'oscuro'
  return (
    <button type="button" className={`mx-icon-btn ${className}`} onClick={() => setTema(destino)}
      aria-label={`Cambiar a modo ${destino}`} title={`Cambiar a modo ${destino}`}>
      {destino === 'oscuro' ? <Moon size={17} aria-hidden /> : <Sun size={17} aria-hidden />}
    </button>
  )
}
