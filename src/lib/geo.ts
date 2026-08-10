import type { LatLng, ServiceArea } from './types'
import { NOMINATIM, PALERMO_VIEWBOX } from './constants'

export function distanceMeters(a: LatLng, b: LatLng): number {
  const R = 6371000
  const dLat = ((b.lat - a.lat) * Math.PI) / 180
  const dLng = ((b.lng - a.lng) * Math.PI) / 180
  const lat1 = (a.lat * Math.PI) / 180
  const lat2 = (b.lat * Math.PI) / 180
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

/** Ray casting: misma lógica que is_in_service_area() en Postgres. */
export function pointInPolygon(point: LatLng, polygon: [number, number][]): boolean {
  if (!polygon || polygon.length < 3) return true
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i]
    const [xj, yj] = polygon[j]
    const intersects =
      yi > point.lat !== yj > point.lat &&
      point.lng < ((xj - xi) * (point.lat - yi)) / (yj - yi) + xi
    if (intersects) inside = !inside
  }
  return inside
}

/**
 * Está dentro si cae en CUALQUIERA de las áreas activas.
 * Acepta una sola área o una lista, para no romper llamadas viejas.
 */
export function isInServiceArea(
  point: LatLng,
  areas: ServiceArea | ServiceArea[] | null,
): boolean {
  if (!areas) return true
  const list = Array.isArray(areas) ? areas : [areas]
  if (list.length === 0) return true
  return list.some((a) => pointInPolygon(point, a.polygon))
}

/** Nombre del barrio que contiene el punto, o null si está fuera. */
export function barrioDe(point: LatLng, areas: ServiceArea[]): string | null {
  return areas.find((a) => pointInPolygon(point, a.polygon))?.name ?? null
}

/** Mensaje de fuera de zona, armado con los barrios realmente activos. */
export function outOfAreaMessage(areas: ServiceArea[]): string {
  if (areas.length === 0) return 'Por ahora, Estacionar no tiene barrios habilitados.'
  const nombres = areas.map((a) => a.name).join(', ')
  return `Por ahora, Estacionar funciona únicamente en ${nombres}.`
}

export function polygonBounds(polygon: [number, number][]): [[number, number], [number, number]] {
  const lngs = polygon.map((p) => p[0])
  const lats = polygon.map((p) => p[1])
  return [
    [Math.min(...lngs), Math.min(...lats)],
    [Math.max(...lngs), Math.max(...lats)],
  ]
}

interface NominatimPlace { display_name: string; lat: string; lon: string; type?: string }

/** Geocodificación directa acotada a Palermo. */
export async function searchAddress(query: string, signal?: AbortSignal) {
  const url =
    `${NOMINATIM}/search?format=jsonv2&q=${encodeURIComponent(query)}` +
    `&viewbox=${PALERMO_VIEWBOX}&bounded=1&countrycodes=ar&limit=6&accept-language=es`
  const res = await fetch(url, { signal, headers: { Accept: 'application/json' } })
  if (!res.ok) throw new Error('No pudimos buscar esa dirección.')
  const data = (await res.json()) as NominatimPlace[]
  return data.map((p) => ({
    label: p.display_name.split(',').slice(0, 3).join(', '),
    lat: Number(p.lat),
    lng: Number(p.lon),
  }))
}

/** Geocodificación inversa: calle aproximada de un punto. */
export async function reverseGeocode(point: LatLng, signal?: AbortSignal): Promise<string | null> {
  try {
    const url =
      `${NOMINATIM}/reverse?format=jsonv2&lat=${point.lat}&lon=${point.lng}` +
      `&zoom=18&accept-language=es`
    const res = await fetch(url, { signal, headers: { Accept: 'application/json' } })
    if (!res.ok) return null
    const data = await res.json()
    const a = data.address ?? {}
    const street = a.road ?? a.pedestrian ?? a.footway ?? null
    const number = a.house_number ?? null
    if (!street) return null
    return number ? `${street} ${number}` : street
  } catch {
    return null
  }
}
