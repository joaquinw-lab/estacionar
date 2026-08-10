import { useState } from 'react'
import { ChevronDown } from 'lucide-react'

export function MapLegend() {
  const [open, setOpen] = useState(false)

  return (
    <div className="card overflow-hidden">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-2 px-3 h-9 text-xs font-semibold text-ink"
        aria-expanded={open}
      >
        Referencias
        <ChevronDown size={14} className={`ml-auto text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <ul className="px-3 pb-3 space-y-1.5 text-xs text-muted border-t border-hairline pt-2">
          <li className="flex items-center gap-2"><Dot color="#19A974" /> Libre hace menos de 5 min</li>
          <li className="flex items-center gap-2"><Dot color="#4FBE95" /> Entre 5 y 10 min</li>
          <li className="flex items-center gap-2"><Dot color="#8FCFB5" /> Entre 10 y 15 min</li>
          <li className="flex items-center gap-2"><Dot color="#2563EB" /> Estacionamiento</li>
          <li className="flex items-center gap-2"><Dot color="#2563EB" small /> Tu ubicación</li>
        </ul>
      )}
    </div>
  )
}

function Dot({ color, small = false }: { color: string; small?: boolean }) {
  return (
    <span
      className="rounded-full shrink-0 ring-2 ring-white"
      style={{ background: color, width: small ? 8 : 12, height: small ? 8 : 12 }}
    />
  )
}
