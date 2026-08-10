import { MapPin, ShieldCheck } from 'lucide-react'
import { LOCATION_PROMPT } from '@/lib/constants'

interface Props { open: boolean; onAllow: () => void; onDismiss: () => void }

export function LocationPrompt({ open, onAllow, onDismiss }: Props) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-[60] grid place-items-end md:place-items-center p-3 md:p-4">
      <div className="absolute inset-0 bg-ink/30 animate-fade-in" onClick={onDismiss} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="loc-title"
        className="relative card w-full max-w-sm p-5 animate-sheet-up md:animate-fade-in"
      >
        <div className="h-11 w-11 rounded-2xl bg-garage/10 text-garage grid place-items-center mb-3">
          <MapPin size={20} />
        </div>
        <h2 id="loc-title" className="text-lg font-semibold text-ink">¿Querés usar tu ubicación?</h2>
        <p className="text-sm text-muted mt-2 leading-relaxed">{LOCATION_PROMPT}</p>
        <p className="flex items-center gap-2 text-xs text-free mt-3">
          <ShieldCheck size={14} /> No guardamos tu recorrido ni tu ubicación en el servidor.
        </p>
        <div className="flex flex-col gap-2 mt-5">
          <button className="btn-primary" onClick={onAllow}>Permitir ubicación</button>
          <button className="btn-ghost" onClick={onDismiss}>Ahora no</button>
        </div>
      </div>
    </div>
  )
}
