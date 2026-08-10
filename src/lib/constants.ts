import type { LatLng } from './types'

/** Fallback si todavía no cargó service_areas (Plaza Italia / Palermo). */
export const PALERMO_CENTER: LatLng = { lat: -34.581, lng: -58.421 }
export const PALERMO_ZOOM = 14

export const REPORT_TTL_MINUTES = 15
export const RADAR_COST = 50
export const RADAR_MINUTES = 30
export const RADAR_RADII = [300, 500, 800] as const

export const COINS = {
  onReport: 2,
  onConfirmed: 8,
  totalConfirmed: 10,
  firstOfDayBonus: 5,
} as const

export const TIMEZONE = 'America/Argentina/Buenos_Aires'

// Respaldo: normalmente se usa outOfAreaMessage(areas), que nombra los barrios reales.
export const OUT_OF_AREA_MESSAGE = 'Por ahora, Estacionar funciona únicamente en los barrios habilitados.'
export const LEGAL_DISCLAIMER =
  'Estacionar muestra reportes de la comunidad. Verificá la señalización y las normas de tránsito antes de estacionar.'
export const SAFETY_NOTICE =
  'Publicá el lugar únicamente cuando estés detenido y sea seguro hacerlo.'
export const LOCATION_PROMPT =
  'La utilizaremos únicamente para mostrarte lugares libres y estacionamientos cercanos. Tu ubicación no se comparte con otros usuarios ni se guarda en tu perfil.'

/** Nominatim (OSM). Uso moderado y con User-Agent identificable. */
export const NOMINATIM = 'https://nominatim.openstreetmap.org'
export const PALERMO_VIEWBOX = '-58.4850,-34.5310,-58.3680,-34.6080'

export const MAP_STYLE_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
export const MAP_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>'
