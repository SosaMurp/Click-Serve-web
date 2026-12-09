import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { useAuthStore } from "@store/authStore"
import {
  ComposedChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts"
import {
  Download, RefreshCw, AlertTriangle, WifiOff, ArrowUpRight, ChevronRight, CheckCircle2,
  Activity, Users, Wrench, DollarSign,
  type LucideIcon,
} from "lucide-react"
import PageHeader from "@components/ui/PageHeader"
import RangoFechas from "@components/ui/RangoFechas"
import ReportGeneratorModal from "@components/modals/ReportGeneratorModal"
import ServiceDetailModal from "@components/modals/ServiceDetailModal"
import TechProfileModal from "@components/modals/TechProfileModal"
import {
  useDashboardStats,
  useServiciosMes,
  usePendientes,
} from "@hooks/useDashboard"
import type { ActividadItem } from "@/types/dashboard"
import { etiquetaRango, guardarRango, leerRango, type Rango } from "@/lib/rango"
import { esErrorDeRed, mensajeDeError } from "@/lib/errores"
import CentroActividad from "./CentroActividad"
import "./dashboard.css"
import { useTema } from "@/lib/tema"

// ── Paleta: azul marino + naranja de la app móvil, con turquesa y cielo de apoyo ──
// Cada modo tiene la suya: en el oscuro, el azul marino se cambia por un azul claro que se distingue del fondo.
const PALETAS = {
  claro: {
    orange: "#E25900", navy: "#0C1C40", teal: "#0E7C86", sky: "#2F6FD0", skyBar: "#B9CEF3",
    slate: "#667085", mist: "#CFD4DC", track: "#E4E7EC",
    grid: "#EEF0F3", tick: "#667085", cursor: "rgba(16,24,40,.04)", punto: "#FFFFFF",
  },
  oscuro: {
    orange: "#FF7A1A", navy: "#8FA6D8", teal: "#2CC5CF", sky: "#7AA7F7", skyBar: "#33477A",
    slate: "#8592A8", mist: "#4A566E", track: "#232E45",
    grid: "rgba(255,255,255,.07)", tick: "#8592A8", cursor: "rgba(255,255,255,.04)", punto: "#121A2B",
  },
}
function usePaleta() {
  return { C: PALETAS[useTema()] }
}

// ── Helpers ──────────────────────────────────────────────────────────────────
function parseNum(val: number | string | null | undefined): number {
  if (val == null) return 0
  const n = typeof val === "number" ? val : parseFloat(val)
  return isNaN(n) ? 0 : n
}

function fmtCurrency(n: number | string | null | undefined) {
  return new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }).format(parseNum(n))
}

function greeting(date = new Date()) {
  const h = date.getHours()
  if (h >= 5 && h < 12) return "Buenos días"
  if (h >= 12 && h < 19) return "Buenas tardes"
  return "Buenas noches"
}

// "2026-11-05" → "05 nov"
function fmtDia(iso: string) {
  return new Date(`${iso}T12:00:00`).toLocaleDateString("es-MX", { day: "2-digit", month: "short" }).replace(".", "")
}

// ── Pequeños componentes ─────────────────────────────────────────────────────
function SkeletonBox({ w = "100%", h = 20, radius = 8 }: { w?: string | number; h?: number; radius?: number }) {
  return <div className="db-skeleton" style={{ width: w, height: h, borderRadius: radius }} />
}

function PanelEmpty({ icon, text, height = 220 }: { icon: React.ReactNode; text: string; height?: number }) {
  return (
    <div className="db-empty" style={{ height }}>
      {icon}
      <p>{text}</p>
    </div>
  )
}

function PanelHead({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <header className="db-panel-head">
      <div>
        <h2 className="db-panel-title">{title}</h2>
        {sub && <p className="db-panel-sub">{sub}</p>}
      </div>
      {children}
    </header>
  )
}

function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ name: string; value: number; color: string }>; label?: string }) {
  if (!active || !payload?.length) return null
  return (
    <div className="db-tooltip">
      <p className="db-tooltip-label">{label && /^\d{4}-\d{2}-\d{2}$/.test(label) ? fmtDia(label) : label}</p>
      {payload.map((p) => (
        <p key={p.name} className="db-tooltip-item">
          <span className="db-dot" style={{ background: p.color }} />
          {p.name}<strong>{p.value}</strong>
        </p>
      ))}
    </div>
  )
}

// ── Métrica del resumen ──────────────────────────────────────────────────────
function Metric({ label, value, note, to, icon: Icon, tono }: {
  label: string; value: string | number; note?: string; to?: string
  icon?: LucideIcon; tono?: "teal" | "sky" | "orange"
}) {
  const navigate = useNavigate()
  const contenido = (
    <>
      <span className="db-metric-head">
        <span className="db-metric-label">
          {Icon && <span className={`db-metric-ico db-metric-ico--${tono ?? "sky"}`} aria-hidden><Icon size={15} /></span>}
          {label}
        </span>
      </span>
      <span className="db-metric-body">
        <span className="db-metric-value">{value}</span>
      </span>
      {note && <span className="db-metric-note">{note}</span>}
    </>
  )
  // Con destino, toda la caja es el botón
  return to ? (
    <button type="button" className="db-metric db-metric--link" onClick={() => navigate(to)} title={`Ir a ${label.toLowerCase()}`}>
      {contenido}
      <ArrowUpRight size={16} className="db-metric-go" aria-hidden />
    </button>
  ) : (
    <div className="db-metric">{contenido}</div>
  )
}

// ── Main Dashboard ────────────────────────────────────────────────────────────
/**
 * Inicio: lo que espera una decisión, tres cifras de la operación y cómo van los servicios.
 * Nada más: el detalle vive en cada sección.
 */
export default function DashboardPage() {
  const { C } = usePaleta()
  const navigate = useNavigate()
  const [rango, setRangoState] = useState<Rango>(leerRango)
  const [isReportOpen, setIsReportOpen] = useState(false)
  // Elemento de la actividad reciente que se está inspeccionando
  const [servicioId, setServicioId] = useState<number | null>(null)
  const [tecnicoId, setTecnicoId] = useState<number | null>(null)

  const setRango = (r: Rango) => { setRangoState(r); guardarRango(r) }

  const nombre = useAuthStore(s => s.user?.nombre?.trim())
  const stats = useDashboardStats(rango)
  const mes = useServiciosMes(rango)
  const pendientes = usePendientes()
  const etiqueta = etiquetaRango(rango)
  const esHoy = rango.preset === "hoy"

  const consultas = [stats, mes, pendientes]
  const primerError = consultas.find(q => q.isError)?.error
  const hasAnyError = Boolean(primerError)
  const sinRed = esErrorDeRed(primerError)
  const pend = pendientes.data
  const porAtender = [
    { id: "validaciones", label: "Técnicos por aprobar", n: pend?.validaciones ?? 0, to: "/tecnicos?vista=por-aprobar" },
    { id: "especialidades", label: "Especialidades por revisar", n: pend?.especialidades ?? 0, to: "/tecnicos?vista=especialidades" },
    { id: "retiros", label: "Retiros por autorizar", n: pend?.retiros ?? 0, to: "/pagos" },
    { id: "reembolsos", label: "Reembolsos por hacer", n: pend?.reembolsos ?? 0, to: "/pagos" },
    { id: "incidencias", label: "Problemas sin resolver", n: pend?.incidencias ?? 0, to: "/soporte" },
    { id: "tickets", label: "Mensajes sin responder", n: pend?.tickets ?? 0, to: "/soporte", state: { seccion: "tickets" } },
  ].filter(p => p.n > 0)

  // Cada fila de la actividad lleva al elemento: se inspecciona aquí o se abre su sección
  const abrirActividad = (item: ActividadItem) => {
    if (item.tipo === "servicio") setServicioId(item.id)
    else if (item.tipo === "tecnico") setTecnicoId(item.id)
    else if (item.tipo === "alerta") navigate("/soporte", { state: { incidencia: item.id } })
    else if (item.tipo === "ticket") navigate("/soporte", { state: { seccion: "tickets" } })
    else navigate("/pagos")
  }

  return (
    <div className="dash-page fade-in">

      <PageHeader title={`${greeting()}${nombre ? `, ${nombre}` : ""}`} sub="Resumen de la operación en Lázaro Cárdenas">
        <RangoFechas value={rango} onChange={setRango} />
        <button className="db-btn-outline" onClick={() => setIsReportOpen(true)}>
          <Download size={15} /> Exportar reporte
        </button>
      </PageHeader>

      {hasAnyError && (
        <div className="db-error-banner" role="alert">
          {sinRed ? <WifiOff size={16} /> : <AlertTriangle size={16} />}
          <span>
            {sinRed
              ? 'No hay conexión con el servidor. Revisa tu red o que el backend esté encendido.'
              : `Parte del inicio no se pudo cargar: ${mensajeDeError(primerError, 'error del servidor.')}`}
          </span>
          <button className="db-retry-btn" onClick={() => consultas.forEach(q => { if (q.isError) q.refetch() })}>
            <RefreshCw size={13} /> Reintentar
          </button>
        </div>
      )}

      {/* ── Por atender + resumen de la operación ── */}
      <section className="db-hero" aria-label="Resumen">
        <div className="db-hero-main">
          <h2 className="db-panel-title">Por atender</h2>
          {pendientes.isLoading ? (
            <div className="db-todo-list">{Array.from({ length: 3 }).map((_, i) => <SkeletonBox key={i} h={48} radius={10} />)}</div>
          ) : pendientes.isError ? (
            <PanelEmpty icon={<AlertTriangle size={18} />} text="Pendientes no disponibles" height={110} />
          ) : porAtender.length === 0 ? (
            <p className="db-todo-ok"><CheckCircle2 size={18} aria-hidden /> Todo al día: no hay nada esperando tu decisión.</p>
          ) : (
            <ul className="db-todo-list">
              {porAtender.map(p => (
                <li key={p.id}>
                  <button type="button" className="db-todo-item"
                    onClick={() => navigate(p.to, p.state ? { state: p.state } : undefined)}>
                    <span className="db-todo-count">{p.n}</span>
                    <span>{p.label}</span>
                    <ChevronRight size={16} aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="db-hero-side">
          {stats.isLoading ? (
            Array.from({ length: 3 }).map((_, i) => <SkeletonBox key={i} h={64} radius={10} />)
          ) : stats.isError ? (
            <PanelEmpty icon={<AlertTriangle size={18} />} text="Cifras no disponibles" height={110} />
          ) : (
            <>
              <Metric label="Técnicos conectados" icon={Users} tono="teal" value={parseNum(stats.data?.tecnicos_online)} note="Ahora mismo" to="/tecnicos?vista=todos" />
              <Metric label="Servicios en curso" icon={Wrench} tono="sky" value={parseNum(stats.data?.servicios_en_curso)} note="Ver en el mapa" to="/servicios?vista=mapa" />
              <Metric label={esHoy ? "Ingresos de hoy" : "Ingresos"} icon={DollarSign} tono="orange" value={fmtCurrency(stats.data?.ingresos_periodo)}
                note={etiqueta} to="/pagos" />
            </>
          )}
        </div>
      </section>

      {/* ── Gráfica + actividad reciente ── */}
      <div className="db-grid-main">
        <section className="db-panel">
          <PanelHead title="Servicios por día" sub={etiqueta}>
            <div className="db-legend">
              <span className="db-legend-item"><span className="db-dot" style={{ background: C.orange }} />Completados</span>
              <span className="db-legend-item"><span className="db-dot" style={{ background: C.navy }} />Cancelados</span>
            </div>
          </PanelHead>

          {mes.isLoading ? (
            <SkeletonBox h={270} radius={10} />
          ) : mes.isError ? (
            <PanelEmpty icon={<WifiOff size={22} />} text="No se pudo cargar la gráfica" height={270} />
          ) : !mes.data?.puntos?.length ? (
            <PanelEmpty icon={<Activity size={22} />} text="Sin servicios registrados en este periodo" height={270} />
          ) : (
            <ResponsiveContainer width="100%" height={290}>
              <ComposedChart data={mes.data.puntos} margin={{ top: 8, right: 4, left: -20, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke={C.grid} />
                <XAxis dataKey="fecha" tickFormatter={fmtDia} tick={{ fontSize: 12, fill: C.tick }} axisLine={false} tickLine={false} minTickGap={24} />
                <YAxis tick={{ fontSize: 12, fill: C.tick }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip content={<ChartTooltip />} cursor={{ stroke: C.mist }} />
                <Line type="monotone" dataKey="completados" name="Completados" stroke={C.orange} strokeWidth={2.5} dot={false} activeDot={{ r: 5, stroke: C.punto, strokeWidth: 2 }} />
                <Line type="monotone" dataKey="cancelados" name="Cancelados" stroke={C.navy} strokeWidth={2} dot={false} activeDot={{ r: 4, stroke: C.punto, strokeWidth: 2 }} />
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </section>

        <CentroActividad onAbrir={abrirActividad} />
      </div>

      {/* ── Modales ── */}
      <ReportGeneratorModal isOpen={isReportOpen} onClose={() => setIsReportOpen(false)} />
      {servicioId != null && (
        <ServiceDetailModal isOpen onClose={() => setServicioId(null)} serviceId={servicioId} />
      )}
      <TechProfileModal isOpen={tecnicoId != null} onClose={() => setTecnicoId(null)} userId={tecnicoId} />
    </div>
  )
}
