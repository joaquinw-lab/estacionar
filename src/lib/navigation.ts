/**
 * Enlaces a las apps de navegación.
 *
 * En las dos, el punto de partida se omite a propósito: tanto Google Maps
 * como Waze usan la ubicación actual del dispositivo cuando no se indica
 * un origen. Así el usuario ve el camino de una, sin tener que escribir
 * desde dónde sale.
 *
 * Ninguna de las dos necesita clave de API.
 * En el celular abren la app si está instalada; si no, la versión web.
 */

/**
 * Google Maps. `dir_action=navigate` arranca directamente en modo
 * navegación paso a paso cuando el dispositivo tiene ubicación disponible.
 */
export function googleMapsUrl(lat: number, lng: number): string {
  const destino = encodeURIComponent(`${lat},${lng}`)
  return `https://www.google.com/maps/dir/?api=1&destination=${destino}&travelmode=driving&dir_action=navigate`
}

/** Waze. `navigate=yes` inicia la navegación en lugar de solo mostrar el punto. */
export function wazeUrl(lat: number, lng: number): string {
  const punto = encodeURIComponent(`${lat},${lng}`)
  return `https://www.waze.com/ul?ll=${punto}&navigate=yes`
}

/**
 * Apple Maps, para iPhone sin Google Maps ni Waze instalados.
 * `dirflg=d` es el modo en auto.
 */
export function appleMapsUrl(lat: number, lng: number): string {
  return `https://maps.apple.com/?daddr=${lat},${lng}&dirflg=d`
}
