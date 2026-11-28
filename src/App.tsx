import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom'
import { setNavigate } from './lib/navigation'
import { ProtectedRoute, GuestRoute } from '@components/layout/ProtectedRoute'
import { Toaster } from '@components/ui/Toaster'
import { DialogA11y } from '@components/ui/DialogA11y'
import LoginPage from '@pages/auth/LoginPage'
import TwoFactorPage from '@pages/auth/TwoFactorPage'
import RecoverPasswordPage from '@pages/auth/RecoverPasswordPage'
import CambiarContrasenaPage from '@pages/auth/CambiarContrasenaPage'
import RegisterPage from '@pages/auth/RegisterPage'
import RequestSentPage from '@pages/auth/RequestSentPage'
import DashboardLayout from '@components/layout/DashboardLayout'

// Cada sección del panel se descarga al abrirla: Leaflet (mapa) y Recharts (tablero) no se bajan
// en el login ni en las pantallas que no los usan.
const DashboardPage = lazy(() => import('@pages/dashboard/DashboardPage'))
const ServiciosSeccion = lazy(() => import('@pages/servicios/ServiciosSeccion'))
const TecnicosSeccion = lazy(() => import('@pages/tecnicos/TecnicosSeccion'))
const TecnicosPage = lazy(() => import('@pages/tecnicos/TecnicosPage'))
const FinanzasPage = lazy(() => import('@pages/finanzas/FinanzasPage'))
const ConfiguracionSeccion = lazy(() => import('@pages/configuracion/ConfiguracionSeccion'))
const PerfilPage = lazy(() => import('@pages/perfil/PerfilPage'))
const SoportePage = lazy(() => import('@pages/soporte/SoportePage'))

/** Registra useNavigate en el helper imperativo para que Axios pueda redirigir */
function NavigationRegistrar() {
  const navigate = useNavigate()
  useEffect(() => { setNavigate(navigate) }, [navigate])
  return null
}

const Cargando = () => (
  <div role="status" aria-live="polite" style={{ padding: 32, fontSize: 13, color: 'var(--text-mid)' }}>Cargando…</div>
)

export default function App() {
  return (
    <BrowserRouter>
      <NavigationRegistrar />
      <DialogA11y />
      <Toaster />
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />

        {/* ── Rutas públicas (solo si NO está autenticado) ── */}
        <Route element={<GuestRoute />}>
          <Route path="/login"         element={<LoginPage />} />
          <Route path="/register"      element={<RegisterPage />} />
          <Route path="/register/sent" element={<RequestSentPage />} />
          <Route path="/verify-2fa"    element={<TwoFactorPage />} />
          <Route path="/recover"       element={<RecoverPasswordPage />} />
        </Route>

        {/* ── Rutas protegidas (requieren JWT válido) ── */}
        <Route element={<ProtectedRoute />}>
          <Route path="cambiar-contrasena" element={<CambiarContrasenaPage />} />
          <Route element={<DashboardLayout />}>
            <Route path="dashboard"      element={<Suspense fallback={<Cargando />}><DashboardPage /></Suspense>} />
            <Route path="servicios"      element={<Suspense fallback={<Cargando />}><ServiciosSeccion /></Suspense>} />
            <Route path="tecnicos"       element={<Suspense fallback={<Cargando />}><TecnicosSeccion /></Suspense>} />
            <Route path="clientes"       element={<Suspense fallback={<Cargando />}><TecnicosPage tipo="clientes" /></Suspense>} />
            <Route path="pagos"          element={<Suspense fallback={<Cargando />}><FinanzasPage /></Suspense>} />
            <Route path="soporte"        element={<Suspense fallback={<Cargando />}><SoportePage /></Suspense>} />
            <Route path="configuracion"  element={<Suspense fallback={<Cargando />}><ConfiguracionSeccion /></Suspense>} />
            {/* Direcciones anteriores: siguen funcionando y llevan a su nuevo lugar */}
            <Route path="validaciones"    element={<Navigate to="/tecnicos?vista=por-aprobar" replace />} />
            <Route path="mapa"            element={<Navigate to="/servicios?vista=mapa" replace />} />
            <Route path="finanzas"        element={<Navigate to="/pagos" replace />} />
            <Route path="administradores" element={<Navigate to="/configuracion?vista=equipo" replace />} />
            <Route path="perfil"         element={<Suspense fallback={<Cargando />}><PerfilPage /></Suspense>} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
