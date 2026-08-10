import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'

export function AuthShell({
  title, subtitle, children, footer,
}: { title: string; subtitle: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="min-h-full bg-canvas flex flex-col">
      <div className="px-4 pt-safe">
        <Link to="/" className="btn-ghost h-11 !px-2 mt-2 text-sm">
          <ArrowLeft size={17} /> Volver al mapa
        </Link>
      </div>
      <div className="flex-1 flex items-center justify-center px-4 py-6">
        <div className="w-full max-w-sm">
          <div className="flex items-center gap-2.5 mb-6">
            <span className="h-10 w-10 rounded-2xl bg-free grid place-items-center text-white font-bold">P</span>
            <div>
              <p className="font-semibold text-ink leading-tight">Estacionar</p>
              <p className="text-xs text-muted">Lugares libres en Palermo</p>
            </div>
          </div>

          <h1 className="text-2xl font-semibold text-ink">{title}</h1>
          <p className="text-sm text-muted mt-1.5 leading-relaxed">{subtitle}</p>

          <div className="mt-6">{children}</div>
          {footer && <div className="mt-6 text-sm text-muted text-center">{footer}</div>}
        </div>
      </div>
    </div>
  )
}
