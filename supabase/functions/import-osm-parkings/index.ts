// =====================================================================
// import-osm-parkings
// Consulta estacionamientos públicos de Palermo en OpenStreetMap
// (Overpass API), los normaliza y los guarda en parking_businesses.
//
// - Solo administradores autenticados.
// - No inventa nada: si OSM no tiene teléfono, horario o precio, quedan
//   en NULL y el registro entra como `verified = false`.
// - Idempotente: upsert por (source, source_ref).
//
// Invocación:
//   POST /functions/v1/import-osm-parkings
//   Authorization: Bearer <access_token de un admin>
// =====================================================================
import { corsHeaders, json } from '../_shared/cors.ts'
import { requireAdmin, serviceClient } from '../_shared/admin.ts'

const OVERPASS = Deno.env.get('OVERPASS_API_URL') ?? 'https://overpass-api.de/api/interpreter'

// Bounding box de Palermo (sur, oeste, norte, este)
const BBOX = '-34.6020,-58.4460,-34.5510,-58.3850'

const QUERY = `
[out:json][timeout:90];
(
  node["amenity"="parking"](${BBOX});
  way["amenity"="parking"](${BBOX});
  relation["amenity"="parking"](${BBOX});
);
out center tags;
`

type OsmElement = {
  type: string
  id: number
  lat?: number
  lon?: number
  center?: { lat: number; lon: number }
  tags?: Record<string, string>
}

function buildServices(tags: Record<string, string>): string[] {
  const s: string[] = []
  if (tags['parking'] === 'underground') s.push('Subterráneo')
  if (tags['parking'] === 'multi-storey') s.push('Varios niveles')
  if (tags['parking'] === 'surface') s.push('A nivel')
  if (tags['covered'] === 'yes') s.push('Techado')
  if (tags['surveillance'] || tags['supervised'] === 'yes') s.push('Vigilancia')
  if (tags['capacity:disabled']) s.push('Lugares para discapacidad')
  if (tags['motorcycle'] === 'yes' || tags['capacity:motorcycle']) s.push('Motos')
  if (tags['charging_station'] === 'yes' || tags['capacity:charging']) s.push('Carga eléctrica')
  if (tags['fee'] === 'no') s.push('Sin cargo')
  return s
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'Método no permitido' }, 405)

  const adminId = await requireAdmin(req)
  if (!adminId) return json({ error: 'Necesitás permisos de administrador.' }, 403)

  let elements: OsmElement[] = []
  try {
    const res = await fetch(OVERPASS, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': 'Estacionar/1.0 (importador OSM para Palermo, CABA)',
      },
      body: new URLSearchParams({ data: QUERY }),
    })
    if (!res.ok) return json({ error: `Overpass respondió ${res.status}` }, 502)
    const payload = await res.json()
    elements = payload.elements ?? []
  } catch (e) {
    return json({ error: 'No pudimos consultar OpenStreetMap.', detail: String(e) }, 502)
  }

  const rows = elements
    .map((el) => {
      const tags = el.tags ?? {}
      const lat = el.lat ?? el.center?.lat
      const lng = el.lon ?? el.center?.lon
      if (lat == null || lng == null) return null

      // Solo negocios identificables: sin nombre no lo mostramos como estacionamiento.
      const name = tags['name'] ?? tags['operator'] ?? null
      if (!name) return null

      // Excluimos playas privadas de uso exclusivo.
      const access = tags['access']
      if (access === 'private' || access === 'no') return null

      const street = tags['addr:street']
      const number = tags['addr:housenumber']
      const address = street ? [street, number].filter(Boolean).join(' ') : null

      return {
        name: name.slice(0, 140),
        address,
        lat,
        lng,
        phone: tags['phone'] ?? tags['contact:phone'] ?? null,
        opening_hours: tags['opening_hours'] ?? null,
        price_hour: null,          // OSM no da precios confiables: los carga un admin.
        price_stay: null,
        prices_verified: false,
        services: buildServices(tags),
        source: 'osm',
        source_ref: `${el.type}/${el.id}`,
        verified: false,           // queda pendiente de revisión humana
        is_active: true,
        notes: tags['fee'] ? `fee=${tags['fee']}` : null,
      }
    })
    .filter(Boolean)

  if (rows.length === 0) return json({ imported: 0, message: 'OSM no devolvió estacionamientos con nombre.' })

  const svc = serviceClient()
  const { data, error } = await svc
    .from('parking_businesses')
    .upsert(rows as never[], { onConflict: 'source,source_ref', ignoreDuplicates: false })
    .select('id')

  if (error) return json({ error: 'No pudimos guardar los estacionamientos.', detail: error.message }, 500)

  await svc.from('audit_logs').insert({
    actor_id: adminId,
    action: 'admin.import_osm',
    entity: 'parking_businesses',
    metadata: { imported: data?.length ?? 0, source: 'overpass' },
  })

  return json({
    imported: data?.length ?? 0,
    message: `Importamos ${data?.length ?? 0} estacionamientos desde OpenStreetMap. Quedan sin verificar hasta que los revises.`,
  })
})
