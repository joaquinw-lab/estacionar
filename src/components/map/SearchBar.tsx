import { useEffect, useRef, useState } from 'react'
import { Search, X, Loader2 } from 'lucide-react'
import { searchAddress } from '@/lib/geo'
import type { LatLng } from '@/lib/types'

interface Props { onSelect: (point: LatLng, label: string) => void }

export function SearchBar({ onSelect }: Props) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<{ label: string; lat: number; lng: number }[]>([])
  const [loading, setLoading] = useState(false)
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    if (query.trim().length < 3) { setResults([]); setError(null); return }
    const timer = window.setTimeout(async () => {
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller
      setLoading(true)
      try {
        const found = await searchAddress(query, controller.signal)
        setResults(found)
        setError(found.length === 0 ? 'No encontramos esa dirección en Palermo.' : null)
        setOpen(true)
      } catch (e) {
        if ((e as Error).name !== 'AbortError') setError('No pudimos buscar. Revisá tu conexión.')
      } finally {
        setLoading(false)
      }
    }, 450)
    return () => window.clearTimeout(timer)
  }, [query])

  return (
    <div className="relative">
      <div className="card flex items-center gap-2 px-3 h-11">
        <Search size={18} className="text-muted shrink-0" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => results.length && setOpen(true)}
          placeholder="Buscar calle o dirección en Palermo"
          aria-label="Buscar calle o dirección en Palermo"
          className="flex-1 bg-transparent text-sm text-ink placeholder:text-muted outline-none"
        />
        {loading && <Loader2 size={16} className="text-muted animate-spin" />}
        {query && !loading && (
          <button onClick={() => { setQuery(''); setResults([]); setOpen(false) }} aria-label="Borrar búsqueda">
            <X size={16} className="text-muted" />
          </button>
        )}
      </div>

      {open && (results.length > 0 || error) && (
        <ul className="absolute top-12 left-0 right-0 card p-1 z-20 max-h-64 overflow-y-auto animate-fade-in">
          {error && <li className="px-3 py-2.5 text-sm text-muted">{error}</li>}
          {results.map((r, i) => (
            <li key={`${r.lat}-${r.lng}-${i}`}>
              <button
                onClick={() => { onSelect({ lat: r.lat, lng: r.lng }, r.label); setOpen(false); setQuery(r.label) }}
                className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-canvas text-sm text-ink"
              >
                {r.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
