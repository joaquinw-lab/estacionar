export type MapFilter = 'all' | 'spots' | 'garages'

const OPTIONS: { value: MapFilter; label: string }[] = [
  { value: 'all', label: 'Todo' },
  { value: 'spots', label: 'Lugares libres' },
  { value: 'garages', label: 'Estacionamientos' },
]

export function MapFilters({ value, onChange }: { value: MapFilter; onChange: (v: MapFilter) => void }) {
  return (
    <div role="group" aria-label="Filtrar el mapa" className="flex gap-2 overflow-x-auto no-scrollbar">
      {OPTIONS.map((opt) => (
        <button
          key={opt.value}
          onClick={() => onChange(opt.value)}
          aria-pressed={value === opt.value}
          className={`chip shadow-card whitespace-nowrap ${value === opt.value ? 'chip-active' : ''}`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  )
}
