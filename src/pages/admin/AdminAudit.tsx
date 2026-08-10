import { useEffect, useState } from 'react'
import { ScrollText } from 'lucide-react'
import { SkeletonRow } from '@/components/ui/Spinner'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorNotice } from '@/components/ui/ErrorNotice'
import { supabase, readableError } from '@/lib/supabase'
import { formatDateTime } from '@/lib/format'

interface AuditRow {
  id: string
  actor_id: string | null
  action: string
  entity: string
  entity_id: string | null
  metadata: Record<string, unknown>
  created_at: string
}

export function AdminAudit() {
  const [rows, setRows] = useState<AuditRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    const { data, error: err } = await supabase
      .from('audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200)
    if (err) setError(readableError(err))
    else { setError(null); setRows((data ?? []) as AuditRow[]) }
    setLoading(false)
  }

  useEffect(() => { void load() }, [])

  if (loading) return <><SkeletonRow /><SkeletonRow /></>
  if (error) return <ErrorNotice message={error} onRetry={() => void load()} />
  if (rows.length === 0) {
    return (
      <div className="card">
        <EmptyState icon={ScrollText} title="Sin registros todavía" description="Acá queda cada acción sensible: reportes, confirmaciones, sanciones y ajustes." />
      </div>
    )
  }

  return (
    <div className="card divide-y divide-hairline">
      {rows.map((r) => (
        <div key={r.id} className="p-3.5">
          <div className="flex items-start gap-2">
            <code className="text-xs font-medium text-garage bg-garage/5 rounded px-1.5 py-0.5 shrink-0">
              {r.action}
            </code>
            <p className="text-xs text-muted ml-auto shrink-0">{formatDateTime(r.created_at)}</p>
          </div>
          <p className="text-xs text-muted mt-1.5 break-all">
            {r.entity}{r.entity_id ? ` · ${r.entity_id}` : ''}
          </p>
          {Object.keys(r.metadata).length > 0 && (
            <p className="text-xs text-muted mt-1 break-all">{JSON.stringify(r.metadata)}</p>
          )}
        </div>
      ))}
    </div>
  )
}
