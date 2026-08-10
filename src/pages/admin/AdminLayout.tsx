import { NavLink, Outlet, Link } from 'react-router-dom'
import { ArrowLeft, BarChart3, Users, Flag, Building2, ScrollText } from 'lucide-react'

const TABS = [
  { to: '/admin', label: 'Resumen', icon: BarChart3, end: true },
  { to: '/admin/usuarios', label: 'Usuarios', icon: Users, end: false },
  { to: '/admin/moderacion', label: 'Moderación', icon: Flag, end: false },
  { to: '/admin/estacionamientos', label: 'Estacionamientos', icon: Building2, end: false },
  { to: '/admin/auditoria', label: 'Auditoría', icon: ScrollText, end: false },
]

export function AdminLayout() {
  return (
    <div className="h-full overflow-y-auto bg-canvas">
      <header className="sticky top-0 z-20 bg-surface border-b border-hairline pt-safe">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center gap-3">
          <Link to="/" className="btn-ghost h-9 !px-2 text-sm"><ArrowLeft size={16} /> Mapa</Link>
          <h1 className="text-lg font-semibold text-ink">Panel</h1>
        </div>
        <nav aria-label="Secciones del panel" className="max-w-5xl mx-auto px-4 pb-2 flex gap-2 overflow-x-auto">
          {TABS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `chip whitespace-nowrap ${isActive ? 'chip-active' : ''}`
              }
            >
              <Icon size={15} /> {label}
            </NavLink>
          ))}
        </nav>
      </header>

      <div className="max-w-5xl mx-auto p-4 pb-24">
        <Outlet />
      </div>
    </div>
  )
}
