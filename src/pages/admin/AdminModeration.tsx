import { useEffect, useState } from 'react'
import { Flag, Check, X } from 'lucide-react'
import { SkeletonRow, Spinner } from '@/components/ui/Spinner'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorNotice } from '@/components/ui/ErrorNotice'
import { supabase, readableError } from '@/lib/supabase'
import { useToast } from '@/context/ToastContext'
import { formatDateTime } from '@/lib/format'

interface FlagRow {
  id: string
  report_id: string
  reason: string
  status: string
  created_at: string
  street_address: string | null
  report_status: string
}

interface CorrectionRow {
  id: string
  business_id: string
  field: string
  message: string
  status: string
  created_at: string
}

export function AdminModeration() {
  const { toast } = useToast()
  const [flags, setFlags] = useState<FlagRow[]>([])
  const [corrections, setCorrections] = useState<CorrectionRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    const [flagsRes, corrRes] = await Promise.all([
      supabase.from('admin_flag_queue').select('*').eq('status', 'open').order('created_at', { ascending: false }),
      supabase.from('business_corrections').select('*').eq('status', 'open').order('created_at', { ascending: false }),
    ])
    if (flagsRes.error) setError(readableError(flagsRes.error))
    else {
      setError(null)
      setFlags((flagsRes.data ?? []) as FlagRow[])
      setCorrections((corrRes.data ?? []) as CorrectionRow[])
    }
    setLoading(false)
  }

  useEffect(() => { void load() }, [])

  const resolveFlag = async (id: string, accept: boolean) => {
    setBusy(id)
    const { error: err } = await supabase.rpc('admin_resolve_flag', { p_flag_id: id, p_accept: accept })
    setBusy(null)
    if (err) { toast(readableError(err), 'error'); return }
    toast(accept ? 'Reporte dado de baja.' : 'Denuncia rechazada.', 'success')
    void load()
  }

  const resolveCorrection = async (id: string, accept: boolean) => {
    setBusy(id)
    const { error: err } = await supabase
      .from('business_corrections')
      .update({ status: accept ? 'accepted' : 'rejected', resolved_at: new Date().toISOString() })
      .eq('id', id)
    setBusy(null)
    if (err) { toast(readableError(err), 'error'); return }
    toast('Corrección resuelta.', 'success')
    void load()
  }

  if (loading) return <><SkeletonRow /><SkeletonRow /></>
  if (error) return <ErrorNotice message={error} onRetry={() => void load()} />

  return (
    <div className="space-y-6">
      <section className="space-y-2">
        <h2 className="text-sm font-semibold text-ink px-1">Denuncias sobre reportes</h2>
        {flags.length === 0 && (
          <div className="card">
            <EmptyState icon={Flag} title="Sin denuncias abiertas" description="Cuando alguien marque un lugar como incorrecto, aparece acá." />
          </div>
        )}
        {flags.map((f) => (
          <div key={f.id} className="card p-4">
            <p className="text-sm font-semibold text-ink">{f.street_address ?? 'Calle sin identificar'}</p>
            <p className="text-sm text-muted mt-1">{f.reason}</p>
            <p className="text-xs text-muted mt-1">{formatDateTime(f.created_at)} · reporte {f.report_status}</p>
            <div className="flex gap-2 mt-3">
              <button className="btn-danger h-9 text-sm flex-1" onClick={() => resolveFlag(f.id, true)} disabled={busy === f.id}>
                {busy === f.id ? <Spinner size={15} /> : <><Check size={15} /> Dar de baja</>}
              </button>
              <button className="btn-secondary h-9 text-sm flex-1" onClick={() => resolveFlag(f.id, false)} disabled={busy === f.id}>
                <X size={15} /> Rechazar
              </button>
            </div>
          </div>
        ))}
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold text-ink px-1">Correcciones de estacionamientos</h2>
        {corrections.length === 0 && (
          <div className="card">
            <EmptyState icon={Flag} title="Sin correcciones pendientes" description="Los avisos sobre horarios o precios incorrectos llegan acá." />
          </div>
        )}
        {corrections.map((c) => (
          <div key={c.id} className="card p-4">
            <p className="text-sm font-semibold text-ink capitalize">{c.field}</p>
            <p className="text-sm text-muted mt-1">{c.message}</p>
            <p className="text-xs text-muted mt-1">{formatDateTime(c.created_at)}</p>
            <div className="flex gap-2 mt-3">
              <button className="btn-primary h-9 text-sm flex-1" onClick={() => resolveCorrection(c.id, true)} disabled={busy === c.id}>
                <Check size={15} /> Aplicada
              </button>
              <button className="btn-secondary h-9 text-sm flex-1" onClick={() => resolveCorrection(c.id, false)} disabled={busy === c.id}>
                <X size={15} /> Descartar
              </button>
            </div>
          </div>
        ))}
      </section>
    </div>
  )
}
