import { useCallback, useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuthStore } from '@store/authStore'
import {
  Home, ClipboardList, Wrench, Users, Wallet, MessageSquare, Settings,
  LogOut, UserRound, ChevronsUpDown, Menu, X, Moon, Sun,
} from 'lucide-react'
import { NetworkStatusBanner } from '@components/ui/NetworkStatusBanner'
import { usePendientes } from '@hooks/useDashboard'
import { LogoMark } from '@components/ui/Logo'
import { cerrarSesion } from '@/lib/sesion'
import { setTema, useTema } from '@/lib/tema'
import { useInactividad } from '@hooks/useInactividad'
import { env } from '@/config/env'
import '@/styles/shell.css'
// Estas hojas definen clases que usan varias páginas. Se cargan con el layout —no con cada página—
// para que cualquier ruta se vea bien aunque se abra directamente.
import '@pages/dashboard/dashboard.css'
import '@pages/validaciones/validaciones.css'
import '@pages/tecnicos/tecnicos.css'
import '@pages/finanzas/finanzas.css'
import '@pages/configuracion/configuracion.css'
import '@pages/soporte/soporte.css'

type Pend = { validaciones?: number; retiros?: number; incidencias?: number; tickets?: number; especialidades?: number; reembolsos?: number } | undefined
type NavItem = { to: string; icon: typeof Home; label: string; pendientes?: (p: Pend) => number; quePendiente?: string }

// Un solo nivel, sin grupos. El número junto a cada sección es lo que espera una decisión ahí.
const NAV: NavItem[] = [
  { to: '/dashboard', icon: Home,          label: 'Inicio' },
  { to: '/servicios', icon: ClipboardList, label: 'Servicios' },
  { to: '/tecnicos',  icon: Wrench,        label: 'Técnicos', pendientes: p => (p?.validaciones ?? 0) + (p?.especialidades ?? 0), quePendiente: 'por aprobar' },
  { to: '/clientes',  icon: Users,         label: 'Clientes' },
  { to: '/pagos',     icon: Wallet,        label: 'Pagos',    pendientes: p => (p?.retiros ?? 0) + (p?.reembolsos ?? 0), quePendiente: 'retiros o reembolsos pendientes' },
  { to: '/soporte',   icon: MessageSquare, label: 'Soporte',  pendientes: p => (p?.incidencias ?? 0) + (p?.tickets ?? 0), quePendiente: 'sin atender' },
]
const CONFIG: NavItem = { to: '/configuracion', icon: Settings, label: 'Configuración' }
const CLAVE_PLEGADO = 'cs-menu-plegado'

/** Cierra un menú desplegable al hacer clic fuera o pulsar Escape */
function useCierreFuera(abierto: boolean, ref: React.RefObject<HTMLElement | null>, cerrar: () => void) {
  useEffect(() => {
    if (!abierto) return
    const fuera = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) cerrar() }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') cerrar() }
    document.addEventListener('mousedown', fuera)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', fuera); document.removeEventListener('keydown', esc) }
  }, [abierto, ref, cerrar])
}

function Enlace({ item, pend }: { item: NavItem; pend: Pend }) {
  const { to, icon: Icon, label, pendientes, quePendiente } = item
  const n = pendientes?.(pend) ?? 0
  return (
    <NavLink to={to}
      aria-label={n > 0 ? `${label}: ${n} ${quePendiente}` : undefined}
      className={({ isActive }) => `mx-link ${isActive ? 'mx-link--on' : ''}`}>
      <Icon size={18} aria-hidden className="mx-link-ico" />
      <span className="mx-link-text">{label}</span>
      {n > 0 && <span className="mx-link-badge" aria-hidden>{n > 99 ? '99+' : n}</span>}
      {/* Con el menú plegado solo se ve el ícono: el nombre aparece al pasar el ratón o con el teclado */}
      <span className="mx-tip" aria-hidden>{label}{n > 0 ? ` · ${n}` : ''}</span>
    </NavLink>
  )
}

export default function DashboardLayout() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const enPerfil = pathname === '/perfil'
  const seccion = enPerfil ? 'Mi perfil' : [...NAV, CONFIG].find(i => pathname.startsWith(i.to))?.label ?? 'Panel'
  const user = useAuthStore(s => s.user)
  const pend = usePendientes().data
  const tema = useTema()

  // ── Menú plegado (solo escritorio): se alterna con el logotipo y se recuerda entre visitas ──
  const [plegado, setPlegado] = useState(() => {
    try { return localStorage.getItem(CLAVE_PLEGADO) === '1' } catch { return false }
  })
  const alternarPlegado = () => {
    // En pantallas chicas el menú se abre encima y siempre va completo
    if (window.matchMedia('(max-width: 1023px)').matches) return
    setPlegado(p => {
      try { localStorage.setItem(CLAVE_PLEGADO, p ? '0' : '1') } catch { /* sin almacenamiento: dura hasta recargar */ }
      return !p
    })
  }

  // ── Menú en pantallas chicas: se abre desde la barra superior y se cierra al cambiar de sección ──
  const [menuAbierto, setMenuAbierto] = useState(false)
  useEffect(() => { setMenuAbierto(false) }, [pathname])
  useEffect(() => {
    if (!menuAbierto) return
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuAbierto(false) }
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [menuAbierto])

  // ── Menú de la cuenta: perfil, tema y la única salida del panel ──
  const [userOpen, setUserOpen] = useState(false)
  const userRef = useRef<HTMLDivElement>(null)
  useCierreFuera(userOpen, userRef, useCallback(() => setUserOpen(false), []))

  const handleLogout = () => { setUserOpen(false); void cerrarSesion() }

  // Cierre automático tras VITE_SESSION_TIMEOUT minutos sin actividad (RNF-05)
  const porInactividad = useCallback(() => {
    void cerrarSesion({ motivo: `Cerramos tu sesión tras ${env.VITE_SESSION_TIMEOUT} minutos sin actividad.` })
  }, [])
  useInactividad(env.VITE_SESSION_TIMEOUT, porInactividad)

  const fullName = user ? `${user.nombre} ${user.apellido}` : 'Administrador'
  const iniciales = user ? `${user.nombre?.[0] ?? ''}${user.apellido?.[0] ?? ''}`.toUpperCase() || 'A' : 'A'
  const otroTema = tema === 'oscuro' ? 'claro' : 'oscuro'

  return (
    <div className="mx-root">
      <NetworkStatusBanner />

      {/* ── Barra superior (solo pantallas chicas) ── */}
      <header className="mx-top">
        <button type="button" className="mx-burger" aria-label="Abrir menú" aria-expanded={menuAbierto}
          aria-controls="menu-principal" onClick={() => setMenuAbierto(true)}>
          <Menu size={20} aria-hidden />
        </button>
        <span className="mx-top-title">{seccion}</span>
      </header>

      {menuAbierto && <div className="mx-backdrop" onClick={() => setMenuAbierto(false)} aria-hidden />}

      {/* ── MENÚ LATERAL ── */}
      <aside id="menu-principal" className={`mx-nav ${menuAbierto ? 'mx-nav--open' : ''} ${plegado ? 'mx-nav--mini' : ''}`} aria-label="Menú principal">
        <div className="mx-brand">
          <button type="button" className="mx-brand-logo" onClick={alternarPlegado}
            aria-label={plegado ? 'Desplegar el menú' : 'Plegar el menú'} aria-expanded={!plegado} aria-controls="menu-principal"
            title={plegado ? 'Desplegar el menú' : 'Plegar el menú'}>
            <LogoMark size={20} />
          </button>
          <span className="mx-brand-text">
            <span className="mx-brand-name">Click &amp; Serve</span>
            <span className="mx-brand-sub">Administración</span>
          </span>
          <button type="button" className="mx-close" aria-label="Cerrar menú" onClick={() => setMenuAbierto(false)}>
            <X size={18} aria-hidden />
          </button>
        </div>

        <nav className="mx-nav-scroll" aria-label="Secciones">
          {NAV.map(item => <Enlace key={item.to} item={item} pend={pend} />)}
          <span className="mx-nav-gap" aria-hidden />
          <Enlace item={CONFIG} pend={pend} />
        </nav>

        <div className="mx-account" ref={userRef}>
          <button type="button" className={`mx-acct-btn ${enPerfil ? 'mx-acct-btn--on' : ''}`} aria-haspopup="menu"
            aria-expanded={userOpen} aria-label={`Mi cuenta: ${fullName}`} onClick={() => setUserOpen(o => !o)}
            title={plegado ? fullName : undefined}>
            <span className="mx-avatar" aria-hidden>{iniciales}</span>
            {/* Si el nombre o el correo no caben, el texto completo queda en el aviso al pasar el ratón */}
            <span className="mx-acct-who" aria-hidden title={`${fullName}\n${user?.correo ?? ''}`}>
              <span className="mx-acct-name">{fullName}</span>
              <span className="mx-acct-mail">{user?.correo ?? 'Administrador'}</span>
            </span>
            <ChevronsUpDown size={14} aria-hidden className="mx-acct-chev" />
          </button>
          {userOpen && (
            <div className="mx-menu mx-menu--acct" role="menu">
              <button type="button" role="menuitem" className="mx-menu-item" onClick={() => { setUserOpen(false); navigate('/perfil') }}>
                <UserRound size={16} aria-hidden /> Mi perfil y seguridad
              </button>
              <button type="button" role="menuitem" className="mx-menu-item" onClick={() => { setTema(otroTema) }}>
                {otroTema === 'oscuro' ? <Moon size={16} aria-hidden /> : <Sun size={16} aria-hidden />} Cambiar a modo {otroTema}
              </button>
              <button type="button" role="menuitem" className="mx-menu-item mx-menu-item--danger" onClick={handleLogout}>
                <LogOut size={16} aria-hidden /> Cerrar sesión
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* ── ÁREA DE TRABAJO ── */}
      <main className="mx-content">
        <Outlet />
      </main>
    </div>
  )
}
