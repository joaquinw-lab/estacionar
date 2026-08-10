import { useEffect, useMemo, useState } from 'react'
import { Radar, Award, History, Timer, X } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { CoinBadge } from '@/components/ui/CoinBadge'
import { Spinner, SkeletonRow } from '@/components/ui/Spinner'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorNotice } from '@/components/ui/ErrorNotice'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { useAuth } from '@/context/AuthContext'
import { useLocation } from '@/context/LocationContext'
import { useToast } from '@/context/ToastContext'
import { useRadar } from '@/hooks/useRadar'
import { useServiceArea } from '@/hooks/useServiceArea'
import { supabase, readableError } from '@/lib/supabase'
import { formatCountdown, formatDateTime } from '@/lib/format'
import { isInServiceArea } from '@/lib/geo'
import { COINS, OUT_OF_AREA_MESSAGE, RADAR_COST, RADAR_MINUTES, RADAR_RADII } from '@/lib/constants'
import type { CoinTransaction, LatLng } from '@/lib/types'

export function RewardsPage() {
  const { profile } = useAuth()
  const { position } = useLocation()
  const { area } = useServiceArea()
  const { toast } = useToast()
  const { radar, secondsLeft, activate, cancel } = useRadar()

  const [transactions, setTransactions] = useState<CoinTransaction[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [radius, setRadius] = useState<number>(500)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [activating, setActivating] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)

  const loadTransactions = async () => {
    const { data, error: err } = await supabase
      .from('coin_transactions')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50)
    if (err) setError(readableError(err))
    else { setError(null); setTransactions((data ?? []) as CoinTransaction[]) }
    setLoading(false)
  }

  useEffect(() => { void loadTransactions() }, [])

  const center: LatLng | null = useMemo(
    () => position ?? (area ? { lat: area.center_lat, lng: area.center_lng } : null),
    [position, area],
  )

  const canActivate =
    Boolean(profile && profile.coins_available >= RADAR_COST) && !radar && Boolean(center)

  const doActivate = async () => {
    if (!center) return
    if (!isInServiceArea(center, area)) { toast(OUT_OF_AREA_MESSAGE, 'error'); setConfirmOpen(false); return }
    setActivating(true)
    try {
      await activate(center.lat, center.lng, radius)
      toast(`Radar activo por ${RADAR_MINUTES} minutos.`, 'success')
      void loadTransactions()
    } catch (e) {
      toast((e as Error).message, 'error')
    } finally {
      setActivating(false)
      setConfirmOpen(false)
    }
  }

  const badges = useMemo(() => {
    if (!profile) return []
    return [
      { id: 'first', label: 'Primer reporte', earned: profile.reports_count >= 1, hint: 'Publicá tu primer lugar' },
      { id: 'ten', label: '10 reportes', earned: profile.reports_count >= 10, hint: 'Publicá 10 lugares' },
      { id: 'confirmed5', label: '5 confirmados', earned: profile.reports_confirmed >= 5, hint: 'Que 5 de tus lugares se ocupen' },
      { id: 'trust', label: 'Confiable', earned: profile.reliability >= 70, hint: 'Superá 70% de confiabilidad' },
      { id: 'level5', label: 'Nivel 5', earned: profile.level >= 5, hint: 'Llegá al nivel 5' },
    ]
  }, [profile])

  return (
    <div className="h-full overflow-y-auto pb-20 md:pb-6">
      <PageHeader title="Recompensas" subtitle="Tus ParkCoins y el Radar" />

      <div className="max-w-2xl mx-auto p-4 space-y-4">
        {/* ------------------------------------------------------ saldo */}
        <section className="card p-5">
          <p className="text-sm text-muted">Saldo disponible</p>
          <CoinBadge amount={profile?.coins_available ?? 0} size="lg" />
          <div className="flex items-center gap-4 mt-3 pt-3 border-t border-hairline text-sm">
            <div>
              <p className="text-muted text-xs">Pendientes</p>
              <CoinBadge amount={profile?.coins_pending ?? 0} size="sm" />
            </div>
            <div>
              <p className="text-muted text-xs">Reportes</p>
              <p className="font-semibold text-ink">{profile?.reports_count ?? 0}</p>
            </div>
            <div>
              <p className="text-muted text-xs">Confirmados</p>
              <p className="font-semibold text-ink">{profile?.reports_confirmed ?? 0}</p>
            </div>
          </div>
          <p className="hint mt-3 leading-relaxed">
            Ganás {COINS.onReport} al publicar (pendientes) y {COINS.onConfirmed} más cuando alguien confirma que se
            ocupó: {COINS.totalConfirmed} en total. El primer reporte confirmado del día suma {COINS.firstOfDayBonus} extra.
          </p>
        </section>

        {/* ------------------------------------------------------ radar */}
        <section className="card p-5">
          <div className="flex items-center gap-2.5 mb-1">
            <div className="h-9 w-9 rounded-xl bg-coin/15 text-coin grid place-items-center">
              <Radar size={18} />
            </div>
            <div>
              <h2 className="font-semibold text-ink">Radar</h2>
              <p className="text-xs text-muted">{RADAR_COST} ParkCoins · {RADAR_MINUTES} minutos</p>
            </div>
          </div>

          {radar ? (
            <div className="mt-3 space-y-3">
              <div className="rounded-xl bg-coin/10 border border-coin/30 p-3 flex items-center gap-3">
                <Timer size={18} className="text-coin" />
                <div className="flex-1">
                  <p className="text-sm font-semibold text-ink">Radar activo · {formatCountdown(secondsLeft)}</p>
                  <p className="text-xs text-muted">
                    Radio de {radar.radius_m} m · {radar.hits_count} aviso{radar.hits_count === 1 ? '' : 's'}
                  </p>
                </div>
              </div>
              <p className="hint">Te avisamos acá adentro cuando aparezca un lugar nuevo dentro del radio.</p>
              <button className="btn-secondary w-full text-danger" onClick={() => setCancelOpen(true)}>
                <X size={16} /> Terminar el Radar
              </button>
            </div>
          ) : (
            <div className="mt-3 space-y-3">
              <p className="text-sm text-muted leading-relaxed">
                Te avisa dentro de la app cuando alguien libere un lugar cerca del punto que elijas.
                {position ? ' Vamos a usar tu ubicación actual como centro.' : ' Sin ubicación activa, usamos el centro de Palermo.'}
              </p>

              <div>
                <p className="label">Radio</p>
                <div className="flex gap-2">
                  {RADAR_RADII.map((r) => (
                    <button
                      key={r}
                      onClick={() => setRadius(r)}
                      aria-pressed={radius === r}
                      className={`chip flex-1 justify-center ${radius === r ? 'chip-active' : ''}`}
                    >
                      {r} m
                    </button>
                  ))}
                </div>
              </div>

              <button className="btn-primary w-full" onClick={() => setConfirmOpen(true)} disabled={!canActivate}>
                Activar por {RADAR_COST} ParkCoins
              </button>

              {profile && profile.coins_available < RADAR_COST && (
                <p className="hint text-center">
                  Te faltan {RADAR_COST - profile.coins_available} ParkCoins. Reportá lugares para sumarlas.
                </p>
              )}
            </div>
          )}

          <p className="hint mt-4 pt-3 border-t border-hairline leading-relaxed">
            Las ParkCoins no son dinero real, no se retiran ni se transfieren, y no reservan ni garantizan un lugar.
          </p>
        </section>

        {/* --------------------------------------------------- insignias */}
        <section className="card p-5">
          <h2 className="font-semibold text-ink flex items-center gap-2 mb-3">
            <Award size={17} className="text-muted" /> Insignias
          </h2>
          <ul className="grid grid-cols-2 gap-2">
            {badges.map((b) => (
              <li
                key={b.id}
                className={`rounded-xl border p-3 ${b.earned ? 'border-free/40 bg-free/5' : 'border-hairline bg-canvas'}`}
              >
                <p className={`text-sm font-semibold ${b.earned ? 'text-free' : 'text-muted'}`}>{b.label}</p>
                <p className="text-xs text-muted mt-0.5">{b.earned ? 'Conseguida' : b.hint}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* --------------------------------------------------- historial */}
        <section>
          <h2 className="font-semibold text-ink flex items-center gap-2 mb-2 px-1">
            <History size={17} className="text-muted" /> Historial
          </h2>

          {loading && <div className="space-y-2"><SkeletonRow /><SkeletonRow /></div>}
          {error && <ErrorNotice message={error} onRetry={() => void loadTransactions()} />}

          {!loading && !error && transactions.length === 0 && (
            <div className="card">
              <EmptyState
                icon={History}
                title="Todavía no hay movimientos"
                description="Cuando publiques tu primer lugar vas a ver acá cada ParkCoin que sumás."
              />
            </div>
          )}

          <ul className="space-y-2">
            {transactions.map((t) => (
              <li key={t.id} className="card p-3.5 flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-ink truncate">{t.description}</p>
                  <p className="text-xs text-muted">
                    {formatDateTime(t.created_at)}
                    {t.status === 'pending' && ' · pendiente'}
                    {t.status === 'reverted' && ' · anulada'}
                  </p>
                </div>
                <span
                  className={`text-sm font-semibold shrink-0 ${
                    t.status === 'reverted' ? 'text-muted line-through' : t.amount > 0 ? 'text-free' : 'text-ink'
                  }`}
                >
                  {t.amount > 0 ? '+' : ''}{t.amount}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title={`¿Activar el Radar por ${RADAR_COST} ParkCoins?`}
        description={`Vamos a avisarte durante ${RADAR_MINUTES} minutos cuando aparezca un lugar en un radio de ${radius} metros. El gasto no se devuelve una vez activado.`}
        confirmLabel="Activar"
        loading={activating}
        onConfirm={doActivate}
        onCancel={() => setConfirmOpen(false)}
      />

      <ConfirmDialog
        open={cancelOpen}
        title="¿Terminar el Radar?"
        description="Se apaga ahora y las ParkCoins gastadas no se devuelven."
        confirmLabel="Terminar"
        tone="danger"
        onConfirm={async () => {
          try { await cancel(); toast('Radar terminado.', 'info') }
          catch (e) { toast((e as Error).message, 'error') }
          setCancelOpen(false)
        }}
        onCancel={() => setCancelOpen(false)}
      />
    </div>
  )
}
