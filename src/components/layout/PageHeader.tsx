import type { ReactNode } from 'react'

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <header className="sticky top-0 z-20 bg-canvas/95 backdrop-blur border-b border-hairline px-4 py-3 pt-safe">
      <div className="flex items-center gap-3 max-w-2xl mx-auto">
        <div className="flex-1 min-w-0">
          <h1 className="text-lg font-semibold text-ink truncate">{title}</h1>
          {subtitle && <p className="text-sm text-muted truncate">{subtitle}</p>}
        </div>
        {action}
      </div>
    </header>
  )
}
