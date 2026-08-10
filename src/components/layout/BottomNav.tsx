import { NavLink } from 'react-router-dom'
import { Map, Gift, ListChecks, User } from 'lucide-react'

const ITEMS = [
  { to: '/', label: 'Mapa', icon: Map, end: true },
  { to: '/recompensas', label: 'Recompensas', icon: Gift, end: false },
  { to: '/actividad', label: 'Actividad', icon: ListChecks, end: false },
  { to: '/perfil', label: 'Perfil', icon: User, end: false },
]

export function BottomNav() {
  return (
    <nav
      aria-label="Navegación principal"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-surface/95 backdrop-blur border-t border-hairline pb-safe"
    >
      <ul className="grid grid-cols-4">
        {ITEMS.map(({ to, label, icon: Icon, end }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 h-14 text-[11px] font-medium transition-colors ${
                  isActive ? 'text-free' : 'text-muted'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon size={21} strokeWidth={isActive ? 2.4 : 1.9} />
                  {label}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
