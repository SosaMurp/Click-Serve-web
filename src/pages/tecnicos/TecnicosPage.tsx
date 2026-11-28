import { useEffect, useState } from 'react'
import { Search, Star } from 'lucide-react'
import { Badge } from '@components/ui'
import TechProfileModal from '@components/modals/TechProfileModal'
import PageHeader from '@components/ui/PageHeader'
import './tecnicos.css'

import { useAdminUsers } from '../../hooks/useAdminQueries'
import { formatearTelefono } from '../../lib/formatos'

type Estado = 'Activo' | 'En revisión' | 'Suspendido' | 'Rechazado'

// estado_cuenta de la app → estado que ve el administrador. Un técnico sin identidad verificada sigue
// en revisión aunque su cuenta figure como activa.
function estadoLegible(estado?: string | null, sinVerificar = false): Estado {
  const e = (estado || '').toUpperCase()
  if (e === 'SUSPENDIDO') return 'Suspendido'
  if (e === 'RECHAZADO') return 'Rechazado'
  if (sinVerificar) return 'En revisión'
  if (e === 'ACTIVO' || e === 'APROBADO') return 'Activo'
  return 'En revisión'
}
const TONO: Record<Estado, 'success' | 'warning' | 'danger'> = {
  Activo: 'success', 'En revisión': 'warning', Suspendido: 'danger', Rechazado: 'danger',
}

// Los administradores tienen su propia sección (Configuración › Equipo): aquí solo están las cuentas de la app
type Tab = 'tecnicos' | 'clientes'

const fechaCorta = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'

/**
 * Lista de cuentas de la app. Técnicos y clientes son secciones separadas del menú (mismo componente).
 * Un buscador y una fila de estados: suficiente para encontrar a cualquiera sin abrir ventanas de filtros.
 */
export default function TecnicosPage({ tipo = 'tecnicos' }: { tipo?: Tab }) {
  const tab = tipo
  const [search, setSearch] = useState('')
  const [estado, setEstado] = useState<Estado | 'Todos'>('Todos')
  const [abierto, setAbierto] = useState<number | null>(null)

  // Cada sección parte de cero para no filtrar con algo que ya no se ve
  useEffect(() => { setEstado('Todos'); setSearch('') }, [tipo])

  const { data: usersData, isLoading, isError } = useAdminUsers({ role: tab === 'tecnicos' ? '2' : '1' })

  const data = (usersData || []).map(u => ({
    id: u.id_usuario,
    name: `${u.nombre} ${u.apellido}`,
    contacto: u.telefono ? formatearTelefono(u.telefono) : u.correo,
    email: u.correo ?? '',
    phone: u.telefono ?? '',
    specialty: u.especialidad || 'Sin especialidad',
    status: estadoLegible(u.estado_cuenta, u.id_rol === 2 && !u.identidad_verificada),
    rating: u.metricas?.calificacion || null,
    jobs: u.metricas?.trabajos ?? null,
    servicios: u.metricas?.servicios ?? 0,
    registro: u.fecha_registro ?? null,
  }))

  const conteo = (e: Estado) => data.filter(r => r.status === e).length
  // Solo se muestran los estados que existen en la lista (más "Todos"); un chip en cero no ayuda
  const chips: (Estado | 'Todos')[] = ['Todos', ...(['Activo', 'En revisión', 'Suspendido', 'Rechazado'] as Estado[]).filter(e => conteo(e) > 0)]
  const plural: Record<Estado, string> = { Activo: 'Activos', 'En revisión': 'En revisión', Suspendido: 'Suspendidos', Rechazado: 'Rechazados' }

  const q = search.trim().toLowerCase()
  const filtered = data.filter(r =>
    (estado === 'Todos' || r.status === estado) &&
    (!q || [r.name, r.email, r.phone, tab === 'tecnicos' ? r.specialty : ''].some(v => v.toLowerCase().includes(q))))

  const persona = tab === 'tecnicos' ? 'técnicos' : 'clientes'

  return (
    <div className="tec-page fade-in">
      <PageHeader title={tab === 'tecnicos' ? 'Técnicos' : 'Clientes'}
        sub={tab === 'tecnicos' ? 'Todos los técnicos registrados en la app' : 'Personas que piden servicios en la app'} />

      <div className="val-toolbar">
        <div className="val-search">
          <Search size={14} aria-hidden />
          <input type="search" aria-label={`Buscar ${persona}`}
            placeholder={tab === 'tecnicos' ? 'Buscar por nombre, teléfono, correo o especialidad…' : 'Buscar por nombre, teléfono o correo…'}
            value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        {!isLoading && !isError && data.length > 0 && (
          <div className="ca-chips" role="group" aria-label="Filtrar por estado">
            {chips.map(c => (
              <button key={c} type="button" aria-pressed={estado === c}
                className={`ca-chip ${estado === c ? 'ca-chip--on' : ''}`} onClick={() => setEstado(c)}>
                {c === 'Todos' ? 'Todos' : plural[c]} <span className="tec-chip-n">{c === 'Todos' ? data.length : conteo(c)}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="dash-card" style={{ padding: 0, overflow: 'hidden' }}>
        {isLoading ? (
          <p role="status" className="srv-state">Cargando {persona}…</p>
        ) : isError ? (
          <p role="alert" className="srv-state srv-state--error">No se pudieron cargar los {persona}. Revisa tu conexión y vuelve a intentarlo.</p>
        ) : (
          <div className="table-scroll"><table className="dash-table tec-table">
            <thead>
              <tr>
                <th>{tab === 'tecnicos' ? 'Técnico' : 'Cliente'}</th>
                <th>{tab === 'tecnicos' ? 'Especialidad' : 'Cliente desde'}</th>
                <th>Estado</th>
                <th>{tab === 'tecnicos' ? 'Calificación' : 'Servicios'}</th>
                <th><span className="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr><td colSpan={5} className="table-empty">
                  {data.length === 0 ? `Todavía no hay ${persona} registrados` : `Ningún ${tab === 'tecnicos' ? 'técnico' : 'cliente'} coincide con la búsqueda`}
                </td></tr>
              )}
              {filtered.map(row => (
                <tr key={row.id}>
                  <td>
                    <div className="val-tech-cell">
                      <div className="tec-avatar" aria-hidden>{row.name[0]}</div>
                      <div>
                        <p className="dash-table-name">{row.name}</p>
                        {row.contacto && <p className="dash-table-id">{row.contacto}</p>}
                      </div>
                    </div>
                  </td>
                  <td>
                    {tab === 'tecnicos'
                      ? <span className="dash-table-spec">{row.specialty}</span>
                      : <span className="dash-table-id">{fechaCorta(row.registro)}</span>}
                  </td>
                  <td><Badge variant={TONO[row.status]}>{row.status}</Badge></td>
                  <td>
                    {tab === 'tecnicos' ? (
                      row.rating ? (
                        <div className="tec-rating">
                          <Star size={12} fill="currentColor" aria-hidden />
                          <strong>{row.rating}</strong>
                          <span>{row.jobs} {row.jobs === 1 ? 'trabajo' : 'trabajos'}</span>
                        </div>
                      ) : <span className="dash-table-id">Sin trabajos aún</span>
                    ) : (
                      row.servicios > 0
                        ? <span className="dash-table-spec">{row.servicios} {row.servicios === 1 ? 'servicio' : 'servicios'}</span>
                        : <span className="dash-table-id">Ninguno aún</span>
                    )}
                  </td>
                  <td>
                    <button className="tec-action-btn" onClick={() => setAbierto(row.id)}>Ver perfil</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}

        {/* El servidor entrega hasta 1000 cuentas por sección y la lista se filtra aquí: no hay páginas */}
        {!isLoading && !isError && (
          <div className="tec-pagination">
            <p className="tec-page-info">{filtered.length === data.length ? `${data.length} ${persona}` : `${filtered.length} de ${data.length} ${persona}`}</p>
          </div>
        )}
      </div>

      {abierto != null && <TechProfileModal key={abierto} isOpen onClose={() => setAbierto(null)} userId={abierto} />}
    </div>
  )
}
