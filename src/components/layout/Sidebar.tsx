import { NavLink } from 'react-router-dom'
import { Map, Gift, ListChecks, User, ShieldCheck } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { CoinBadge } from '@/components/ui/CoinBadge'

const ITEMS = [
  { to: '/', label: 'Mapa', icon: Map, end: true },
  { to: '/recompensas', label: 'Recompensas', icon: Gift, end: false },
  { to: '/actividad', label: 'Actividad', icon: ListChecks, end: false },
  { to: '/perfil', label: 'Perfil', icon: User, end: false },
]

export function Sidebar() {
  const { profile, isAdmin } = useAuth()

  return (
    <aside className="hidden md:flex flex-col w-[76px] lg:w-56 shrink-0 border-r border-hairline bg-surface">
      <div className="h-16 flex items-center gap-2 px-4 border-b border-hairline">
        <span className="h-8 w-8 rounded-xl bg-free grid place-items-center text-white font-bold text-sm shrink-0">P</span>
        <span className="hidden lg:block font-semibold text-ink">Estacionar</span>
      </div>

      <nav aria-label="Navegación principal" className="flex-1 p-2 space-y-1">
        {ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex items-center gap-3 h-11 px-3 rounded-xl text-sm font-medium transition-colors ${
                isActive ? 'bg-free/10 text-free' : 'text-muted hover:bg-canvas hover:text-ink'
              }`
            }
            title={label}
          >
            <Icon size={20} className="shrink-0" />
            <span className="hidden lg:block">{label}</span>
          </NavLink>
        ))}

        {isAdmin && (
          <NavLink
            to="/admin"
            className={({ isActive }) =>
              `flex items-center gap-3 h-11 px-3 rounded-xl text-sm font-medium transition-colors ${
                isActive ? 'bg-garage/10 text-garage' : 'text-muted hover:bg-canvas hover:text-ink'
              }`
            }
            title="Panel"
          >
            <ShieldCheck size={20} className="shrink-0" />
            <span className="hidden lg:block">Panel</span>
          </NavLink>
        )}
      </nav>

      {profile && (
        <div className="p-3 border-t border-hairline">
          <div className="hidden lg:block">
            <p className="text-xs text-muted">Tu saldo</p>
            <CoinBadge amount={profile.coins_available} />
          </div>
          <div className="lg:hidden grid place-items-center">
            <CoinBadge amount={profile.coins_available} size="sm" />
          </div>
        </div>
      )}
    </aside>
  )
}
