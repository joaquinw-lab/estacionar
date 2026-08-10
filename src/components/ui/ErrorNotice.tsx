import { AlertCircle, RefreshCw } from 'lucide-react'

export function ErrorNotice({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="card p-4 border-danger/30 bg-danger/5" role="alert">
      <div className="flex items-start gap-2.5">
        <AlertCircle size={18} className="text-danger shrink-0 mt-0.5" />
        <div className="flex-1">
          <p className="text-sm text-ink leading-snug">{message}</p>
          {onRetry && (
            <button onClick={onRetry} className="btn-ghost h-8 !px-2 mt-2 text-danger text-sm">
              <RefreshCw size={14} /> Reintentar
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
