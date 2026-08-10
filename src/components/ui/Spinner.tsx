export function Spinner({ size = 20, className = '' }: { size?: number; className?: string }) {
  return (
    <span
      role="status"
      aria-label="Cargando"
      className={`inline-block animate-spin rounded-full border-2 border-current border-t-transparent ${className}`}
      style={{ width: size, height: size }}
    />
  )
}

export function FullScreenLoader({ label = 'Cargando…' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center h-full gap-3 text-muted">
      <Spinner size={26} />
      <p className="text-sm">{label}</p>
    </div>
  )
}

export function SkeletonRow() {
  return (
    <div className="card p-4 flex items-center gap-3">
      <div className="h-10 w-10 rounded-xl bg-canvas animate-pulse" />
      <div className="flex-1 space-y-2">
        <div className="h-3.5 w-2/3 rounded bg-canvas animate-pulse" />
        <div className="h-3 w-1/3 rounded bg-canvas animate-pulse" />
      </div>
    </div>
  )
}
