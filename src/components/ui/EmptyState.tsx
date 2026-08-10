import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

interface Props {
  icon: LucideIcon
  title: string
  description: string
  action?: ReactNode
  tone?: 'neutral' | 'error'
}

export function EmptyState({ icon: Icon, title, description, action, tone = 'neutral' }: Props) {
  return (
    <div className="flex flex-col items-center justify-center text-center px-6 py-12 gap-3">
      <div
        className={`h-12 w-12 rounded-2xl grid place-items-center ${
          tone === 'error' ? 'bg-danger/10 text-danger' : 'bg-canvas text-muted'
        }`}
      >
        <Icon size={22} />
      </div>
      <div className="space-y-1">
        <h3 className="text-base font-semibold text-ink">{title}</h3>
        <p className="text-sm text-muted max-w-xs mx-auto leading-relaxed">{description}</p>
      </div>
      {action && <div className="pt-1">{action}</div>}
    </div>
  )
}
