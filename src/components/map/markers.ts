/**
 * Marcadores SVG propios (sin emojis, sin iconos de terceros).
 * Se rasterizan una sola vez y se registran en el mapa con addImage().
 */
const PIN = (fill: string, glyph: string) => `
<svg xmlns="http://www.w3.org/2000/svg" width="72" height="88" viewBox="0 0 36 44">
  <path d="M18 43.5C18 43.5 34 27.6 34 17A16 16 0 1 0 2 17c0 10.6 16 26.5 16 26.5z"
        fill="${fill}" stroke="#FFFFFF" stroke-width="2.5" stroke-linejoin="round"/>
  ${glyph}
</svg>`

/** Lugar libre: hueco entre dos vehículos (símbolo de espacio disponible). */
const FREE_GLYPH = `
  <rect x="8.5" y="10" width="4" height="13" rx="1.2" fill="#FFFFFF" opacity="0.95"/>
  <rect x="23.5" y="10" width="4" height="13" rx="1.2" fill="#FFFFFF" opacity="0.95"/>
  <path d="M15 12.5v8M15 12.5l-2.2 2.2M15 12.5l2.2 2.2M21 12.5v8M21 20.5l-2.2-2.2M21 20.5l2.2-2.2"
        stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round" fill="none"/>
`

/** Estacionamiento: "P" blanca. */
const GARAGE_GLYPH = `
  <path d="M13.2 25V9h6.1c3.4 0 5.6 2.1 5.6 5.4s-2.2 5.4-5.6 5.4h-2.4V25h-3.7zm3.7-8.5h2c1.5 0 2.4-.8 2.4-2.1s-.9-2.1-2.4-2.1h-2v4.2z"
        fill="#FFFFFF"/>
`

export const MARKER_SVGS: Record<string, string> = {
  'spot-fresh': PIN('#19A974', FREE_GLYPH),
  'spot-mid': PIN('#4FBE95', FREE_GLYPH),
  'spot-old': PIN('#8FCFB5', FREE_GLYPH),
  'garage': PIN('#2563EB', GARAGE_GLYPH),
}

export async function loadMarkerImages(
  addImage: (id: string, img: ImageBitmap | HTMLImageElement, opts?: { pixelRatio?: number }) => void,
  hasImage: (id: string) => boolean,
): Promise<void> {
  await Promise.all(
    Object.entries(MARKER_SVGS).map(async ([id, svg]) => {
      if (hasImage(id)) return
      const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
      const image = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image()
        el.onload = () => resolve(el)
        el.onerror = () => reject(new Error(`No se pudo cargar el marcador ${id}`))
        el.src = url
      })
      if (!hasImage(id)) addImage(id, image, { pixelRatio: 2 })
    }),
  )
}
