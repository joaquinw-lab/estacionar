import { useEffect, useState } from 'react'
import { Spinner } from '@/components/ui/Spinner'
import { ErrorNotice } from '@/components/ui/ErrorNotice'
import { supabase, readableError } from '@/lib/supabase'
import type { AdminStats } from '@/lib/types'

const CARDS: { key: keyof AdminStats; label: string; tone?: string }[] = [
  { key: 'reports_active', label: 'Lugares activos ahora', tone: 'text-free' },
  { key: 'reports_today', label: 'Reportes de hoy' },
  { key: 'reports_confirmed', label: 'Reportes confirmados' },
  { key: 'users_total', label: 'Usuarios' },
  { key: 'users_suspended', label: 'Cuentas restringidas', tone: 'text-danger' },
  { key: 'flags_open', label: 'Denuncias abiertas', tone: 'text-danger' },
  { key: 'corrections_open', label: 'Correcciones pendientes' },
  { key: 'businesses_total', label: 'Estacionamientos activos', tone: 'text-garage' },
  { key: 'businesses_pending', label: 'Sin verificar', tone: 'text-coin' },
  { key: 'radars_active', label: 'Radares activos' },
  { key: 'coins_circulating', label: 'ParkCoins en circulación', tone: 'text-coin' },
]

export function AdminDashboard() {
  const [stats, setStats] = useState<AdminStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    const { data, error: err } = await supabase.rpc('admin_stats')
    if (err) setError(readableError(err))
    else { setError(null); setStats(data as AdminStats) }
    setLoading(false)
  }

  useEffect(() => { void load() }, [])

  if (loading) return <div className="grid place-items-center py-16"><Spinner /></div>
  if (error) return <ErrorNotice message={error} onRetry={() => void load()} />
  if (!stats) return null

  return (
    <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
      {CARDS.map(({ key, label, tone }) => (
        <div key={key} className="card p-4">
          <p className="text-xs text-muted leading-snug">{label}</p>
          <p className={`text-2xl font-semibold mt-1 ${tone ?? 'text-ink'}`}>
            {Number(stats[key]).toLocaleString('es-AR')}
          </p>
        </div>
      ))}
    </div>
  )
}
