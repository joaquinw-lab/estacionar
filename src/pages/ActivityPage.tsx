import { useCallback, useEffect, useState } from 'react'
import { ListChecks, MapPin } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { SkeletonRow } from '@/components/ui/Spinner'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorNotice } from '@/components/ui/ErrorNotice'
import { supabase, readableError } from '@/lib/supabase'
import { formatDateTime } from '@/lib/format'
import type { MyReport, ReportStatus } from '@/lib/types'

const STATUS_LABEL: Record<ReportStatus, { text: string; className: string }> = {
  available: { text: 'Activo', className: 'bg-free/10 text-free' },
  occupied:  { text: 'Ocupado', className: 'bg-garage/10 text-garage' },
  expired:   { text: 'Vencido', className: 'bg-canvas text-muted' },
  removed:   { text: 'Retirado', className: 'bg-canvas text-muted' },
  disputed:  { text: 'En revisión', className: 'bg-coin/15 text-coin' },
}

export function ActivityPage() {
  const [reports, setReports] = useState<MyReport[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    const { data, error: err } = await supabase
      .from('my_parking_reports')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100)
    if (err) setError(readableError(err))
    else { setError(null); setReports((data ?? []) as MyReport[]) }
    setLoading(false)
  }, [])

  useEffect(() => { void load() }, [load])

  return (
    <div className="h-full overflow-y-auto pb-20 md:pb-6">
      <PageHeader title="Actividad" subtitle="Tus reportes y lo que ganaste" />

      <div className="max-w-2xl mx-auto p-4 space-y-2">
        {loading && <><SkeletonRow /><SkeletonRow /><SkeletonRow /></>}
        {error && <ErrorNotice message={error} onRetry={() => void load()} />}

        {!loading && !error && reports.length === 0 && (
          <div className="card">
            <EmptyState
              icon={ListChecks}
              title="Todavía no reportaste ningún lugar"
              description="Cuando liberes un lugar en Palermo y lo publiques, va a aparecer acá con su estado y sus ParkCoins."
            />
          </div>
        )}

        {reports.map((r) => {
          const status = STATUS_LABEL[r.status]
          return (
            <article key={r.id} className="card p-4">
              <div className="flex items-start gap-3">
                <div className="h-9 w-9 rounded-xl bg-canvas text-muted grid place-items-center shrink-0">
                  <MapPin size={17} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start gap-2">
                    <h3 className="text-sm font-semibold text-ink flex-1 leading-snug">
                      {r.street_address ?? 'Calle sin identificar'}
                    </h3>
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full shrink-0 ${status.className}`}>
                      {status.text}
                    </span>
                  </div>
                  <p className="text-xs text-muted mt-1">{formatDateTime(r.created_at)}</p>
                  <div className="flex items-center gap-3 mt-2 text-xs">
                    {r.coins_earned > 0 && (
                      <span className="text-free font-semibold">+{r.coins_earned} ParkCoins</span>
                    )}
                    {r.coins_pending > 0 && (
                      <span className="text-muted">{r.coins_pending} pendientes</span>
                    )}
                    {r.coins_earned === 0 && r.coins_pending === 0 && (
                      <span className="text-muted">Sin recompensa</span>
                    )}
                  </div>
                </div>
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}
