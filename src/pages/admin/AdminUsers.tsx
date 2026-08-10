import { useEffect, useState } from 'react'
import { Search } from 'lucide-react'
import { Spinner, SkeletonRow } from '@/components/ui/Spinner'
import { ErrorNotice } from '@/components/ui/ErrorNotice'
import { EmptyState } from '@/components/ui/EmptyState'
import { supabase, readableError } from '@/lib/supabase'
import { useToast } from '@/context/ToastContext'
import { formatDate } from '@/lib/format'
import type { AccountStatus, Profile } from '@/lib/types'
import { Users } from 'lucide-react'

const STATUSES: AccountStatus[] = ['active', 'limited', 'suspended']
const STATUS_TEXT: Record<AccountStatus, string> = {
  active: 'Activa', limited: 'Limitada', suspended: 'Suspendida',
}

export function AdminUsers() {
  const { toast } = useToast()
  const [users, setUsers] = useState<Profile[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [coinsFor, setCoinsFor] = useState<string | null>(null)
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')

  const load = async () => {
    setLoading(true)
    const { data, error: err } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200)
    if (err) setError(readableError(err))
    else { setError(null); setUsers((data ?? []) as Profile[]) }
    setLoading(false)
  }

  useEffect(() => { void load() }, [])

  const changeStatus = async (id: string, status: AccountStatus) => {
    setBusy(id)
    const { error: err } = await supabase.rpc('admin_set_account_status', {
      p_user_id: id, p_status: status, p_reason: 'Cambio desde el panel',
    })
    setBusy(null)
    if (err) { toast(readableError(err), 'error'); return }
    toast(`Cuenta marcada como ${STATUS_TEXT[status].toLowerCase()}.`, 'success')
    void load()
  }

  const adjustCoins = async (id: string) => {
    const value = Number(amount)
    if (!Number.isInteger(value) || value === 0) { toast('Ingresá un número entero distinto de cero.', 'error'); return }
    setBusy(id)
    const { error: err } = await supabase.rpc('admin_adjust_coins', {
      p_user_id: id, p_amount: value, p_reason: reason || 'Ajuste manual',
    })
    setBusy(null)
    if (err) { toast(readableError(err), 'error'); return }
    toast('Ajuste registrado en el libro contable.', 'success')
    setCoinsFor(null); setAmount(''); setReason('')
    void load()
  }

  const filtered = users.filter((u) => u.display_name.toLowerCase().includes(query.toLowerCase()))

  return (
    <div className="space-y-3">
      <div className="card flex items-center gap-2 px-3 h-11">
        <Search size={17} className="text-muted" />
        <input
          className="flex-1 bg-transparent text-sm outline-none"
          placeholder="Buscar por nombre visible"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Buscar usuarios"
        />
      </div>

      {loading && <><SkeletonRow /><SkeletonRow /></>}
      {error && <ErrorNotice message={error} onRetry={() => void load()} />}
      {!loading && filtered.length === 0 && (
        <div className="card">
          <EmptyState icon={Users} title="Sin usuarios" description="No hay cuentas que coincidan con esa búsqueda." />
        </div>
      )}

      {filtered.map((u) => (
        <div key={u.id} className="card p-4">
          <div className="flex items-start gap-3">
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-ink truncate">{u.display_name}</p>
              <p className="text-xs text-muted">
                Nivel {u.level} · {u.reports_count} reportes · {Math.round(u.reliability)}% confiable · desde {formatDate(u.created_at)}
              </p>
              <p className="text-xs text-muted mt-0.5">
                Saldo {u.coins_available} · pendientes {u.coins_pending}
              </p>
            </div>
            {busy === u.id && <Spinner size={16} />}
          </div>

          <div className="flex flex-wrap gap-2 mt-3">
            {STATUSES.map((s) => (
              <button
                key={s}
                onClick={() => changeStatus(u.id, s)}
                disabled={u.account_status === s || busy === u.id}
                className={`chip h-8 text-xs ${u.account_status === s ? 'chip-active' : ''}`}
              >
                {STATUS_TEXT[s]}
              </button>
            ))}
            <button
              className="chip h-8 text-xs"
              onClick={() => setCoinsFor(coinsFor === u.id ? null : u.id)}
            >
              Ajustar ParkCoins
            </button>
          </div>

          {coinsFor === u.id && (
            <div className="mt-3 pt-3 border-t border-hairline flex flex-col sm:flex-row gap-2">
              <input
                className="input sm:w-32" type="number" placeholder="+10 / -10"
                value={amount} onChange={(e) => setAmount(e.target.value)} aria-label="Cantidad"
              />
              <input
                className="input flex-1" placeholder="Motivo del ajuste"
                value={reason} onChange={(e) => setReason(e.target.value)} aria-label="Motivo"
              />
              <button className="btn-primary sm:w-32" onClick={() => adjustCoins(u.id)} disabled={busy === u.id}>
                Registrar
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
