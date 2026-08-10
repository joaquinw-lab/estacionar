import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

interface Props {
  open: boolean
  onClose: () => void
  title?: string
  children: ReactNode
  /** En escritorio se muestra como panel lateral izquierdo. */
  desktopSide?: boolean
}

export function BottomSheet({ open, onClose, title, children, desktopSide = true }: Props) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    ref.current?.focus()
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-stretch md:justify-start">
      <div
        className="absolute inset-0 bg-ink/25 animate-fade-in"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={`relative w-full bg-surface shadow-sheet animate-sheet-up rounded-t-2xl
                    max-h-[85vh] overflow-y-auto outline-none
                    ${desktopSide ? 'md:max-w-md md:rounded-none md:rounded-r-2xl md:max-h-none md:h-full md:animate-fade-in' : 'md:max-w-lg md:mx-auto md:rounded-2xl md:mb-8'}`}
      >
        <div className="sticky top-0 bg-surface/95 backdrop-blur-sm border-b border-hairline px-4 py-3 flex items-center gap-3 z-10">
          <div className="md:hidden absolute left-1/2 -translate-x-1/2 -top-0 pt-1.5">
            <div className="h-1 w-9 rounded-full bg-hairline" />
          </div>
          <h2 className="text-base font-semibold text-ink flex-1 pt-1">{title}</h2>
          <button onClick={onClose} className="btn-ghost h-9 w-9 !px-0" aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>
        <div className="p-4 pb-safe">{children}</div>
      </div>
    </div>
  )
}
