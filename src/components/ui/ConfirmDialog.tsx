import { useEffect } from 'react'
import { Spinner } from './Spinner'

interface Props {
  open: boolean
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  tone?: 'primary' | 'danger'
  loading?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({
  open, title, description, confirmLabel = 'Confirmar', cancelLabel = 'Cancelar',
  tone = 'primary', loading = false, onConfirm, onCancel,
}: Props) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !loading) onCancel() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onCancel, loading])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[60] grid place-items-center p-4">
      <div className="absolute inset-0 bg-ink/35 animate-fade-in" onClick={loading ? undefined : onCancel} />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        className="relative card w-full max-w-sm p-5 animate-fade-in"
      >
        <h3 id="confirm-title" className="text-base font-semibold text-ink">{title}</h3>
        <p className="text-sm text-muted mt-1.5 leading-relaxed">{description}</p>
        <div className="flex gap-2 mt-5">
          <button className="btn-secondary flex-1" onClick={onCancel} disabled={loading}>
            {cancelLabel}
          </button>
          <button
            className={`${tone === 'danger' ? 'btn-danger' : 'btn-primary'} flex-1`}
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? <Spinner size={16} /> : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
