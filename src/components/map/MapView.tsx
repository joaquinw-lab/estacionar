import { useEffect, useImperativeHandle, useRef, forwardRef } from 'react'
import maplibregl, { type Map as MapLibreMap, type StyleSpecification } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { loadMarkerImages } from './markers'
import { ageBucket } from '@/lib/format'
import { MAP_ATTRIBUTION, MAP_STYLE_TILES, PALERMO_CENTER, PALERMO_ZOOM } from '@/lib/constants'
import type { LatLng, ParkingBusiness, PublicReport, ServiceArea } from '@/lib/types'
import type { MapFilter } from './MapFilters'

const STYLE: StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tiles: [MAP_STYLE_TILES],
      tileSize: 256,
      minzoom: 0,
      maxzoom: 19,
      attribution: MAP_ATTRIBUTION,
    },
  },
  layers: [
    { id: 'bg', type: 'background', paint: { 'background-color': '#F7F8FA' } },
    { id: 'osm', type: 'raster', source: 'osm', paint: { 'raster-saturation': -0.25 } },
  ],
}

export interface MapViewHandle {
  flyTo: (point: LatLng, zoom?: number) => void
  highlight: (reportId: string) => void
  getCenter: () => LatLng
}

interface Props {
  reports: PublicReport[]
  businesses: ParkingBusiness[]
  filter: MapFilter
  areas: ServiceArea[]
  userPosition: LatLng | null
  userAccuracy: number | null
  pickMode: boolean
  pickPoint: LatLng | null
  radar: { lat: number; lng: number; radius_m: number } | null
  onSelectReport: (id: string) => void
  onSelectBusiness: (id: string) => void
  onPick: (point: LatLng) => void
}

const emptyFC = { type: 'FeatureCollection', features: [] } as GeoJSON.FeatureCollection

export const MapView = forwardRef<MapViewHandle, Props>(function MapView(
  {
    reports, businesses, filter, areas, userPosition, userAccuracy,
    pickMode, pickPoint, radar, onSelectReport, onSelectBusiness, onPick,
  },
  ref,
) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const readyRef = useRef(false)
  const handlersRef = useRef({ onSelectReport, onSelectBusiness, onPick, pickMode })
  handlersRef.current = { onSelectReport, onSelectBusiness, onPick, pickMode }

  // ------------------------------------------------------------- init
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: STYLE,
      center: [PALERMO_CENTER.lng, PALERMO_CENTER.lat],
      zoom: PALERMO_ZOOM,
      minZoom: 11,
      maxZoom: 19,
      attributionControl: { compact: true },
      dragRotate: false,
      pitchWithRotate: false,
    })
    map.touchZoomRotate.disableRotation()
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right')
    map.keyboard.enable()
    mapRef.current = map

    map.on('load', async () => {
      await loadMarkerImages(
        (id, img, opts) => map.addImage(id, img as HTMLImageElement, opts),
        (id) => map.hasImage(id),
      )

      // ---------------- área operativa
      map.addSource('area', { type: 'geojson', data: emptyFC })
      map.addLayer({
        id: 'area-fill', type: 'fill', source: 'area',
        paint: { 'fill-color': '#2563EB', 'fill-opacity': 0.03 },
      })
      map.addLayer({
        id: 'area-line', type: 'line', source: 'area',
        paint: { 'line-color': '#2563EB', 'line-width': 1.5, 'line-dasharray': [3, 3], 'line-opacity': 0.45 },
      })

      // ---------------- radar
      map.addSource('radar', { type: 'geojson', data: emptyFC })
      map.addLayer({
        id: 'radar-fill', type: 'fill', source: 'radar',
        paint: { 'fill-color': '#F5B700', 'fill-opacity': 0.1 },
      })
      map.addLayer({
        id: 'radar-line', type: 'line', source: 'radar',
        paint: { 'line-color': '#F5B700', 'line-width': 2, 'line-opacity': 0.7 },
      })

      // ---------------- estacionamientos
      map.addSource('garages', {
        type: 'geojson', data: emptyFC, cluster: true, clusterRadius: 45, clusterMaxZoom: 15,
      })
      map.addLayer({
        id: 'garages-cluster', type: 'circle', source: 'garages', filter: ['has', 'point_count'],
        paint: {
          'circle-color': '#2563EB', 'circle-opacity': 0.92,
          'circle-radius': ['step', ['get', 'point_count'], 16, 5, 20, 15, 25],
          'circle-stroke-width': 2.5, 'circle-stroke-color': '#FFFFFF',
        },
      })
      map.addLayer({
        id: 'garages-cluster-count', type: 'symbol', source: 'garages', filter: ['has', 'point_count'],
        layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-size': 12, 'text-font': ['Open Sans Bold'] },
        paint: { 'text-color': '#FFFFFF' },
      })
      map.addLayer({
        id: 'garages-point', type: 'symbol', source: 'garages', filter: ['!', ['has', 'point_count']],
        layout: {
          'icon-image': 'garage', 'icon-size': 0.5, 'icon-anchor': 'bottom',
          'icon-allow-overlap': true, 'symbol-sort-key': 2,
        },
      })

      // ---------------- lugares libres
      map.addSource('spots', {
        type: 'geojson', data: emptyFC, cluster: true, clusterRadius: 40, clusterMaxZoom: 16,
      })
      map.addLayer({
        id: 'spots-cluster', type: 'circle', source: 'spots', filter: ['has', 'point_count'],
        paint: {
          'circle-color': '#19A974', 'circle-opacity': 0.92,
          'circle-radius': ['step', ['get', 'point_count'], 16, 5, 20, 15, 25],
          'circle-stroke-width': 2.5, 'circle-stroke-color': '#FFFFFF',
        },
      })
      map.addLayer({
        id: 'spots-cluster-count', type: 'symbol', source: 'spots', filter: ['has', 'point_count'],
        layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-size': 12, 'text-font': ['Open Sans Bold'] },
        paint: { 'text-color': '#FFFFFF' },
      })
      map.addLayer({
        id: 'spots-halo', type: 'circle', source: 'spots',
        filter: ['all', ['!', ['has', 'point_count']], ['==', ['get', 'highlight'], true]],
        paint: { 'circle-radius': 22, 'circle-color': '#F5B700', 'circle-opacity': 0.35 },
      })
      map.addLayer({
        id: 'spots-point', type: 'symbol', source: 'spots', filter: ['!', ['has', 'point_count']],
        layout: {
          'icon-image': ['match', ['get', 'bucket'], 'fresh', 'spot-fresh', 'mid', 'spot-mid', 'spot-old'],
          'icon-size': 0.5, 'icon-anchor': 'bottom', 'icon-allow-overlap': true, 'symbol-sort-key': 1,
        },
      })

      // ---------------- ubicación del usuario (solo en este navegador)
      map.addSource('me', { type: 'geojson', data: emptyFC })
      map.addLayer({
        id: 'me-accuracy', type: 'circle', source: 'me',
        paint: {
          'circle-color': '#2563EB', 'circle-opacity': 0.12,
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 12, 6, 19, 60],
        },
      })
      map.addLayer({
        id: 'me-dot', type: 'circle', source: 'me',
        paint: {
          'circle-radius': 6, 'circle-color': '#2563EB',
          'circle-stroke-width': 2.5, 'circle-stroke-color': '#FFFFFF',
        },
      })

      // ---------------- punto elegido al reportar
      map.addSource('pick', { type: 'geojson', data: emptyFC })
      map.addLayer({
        id: 'pick-point', type: 'symbol', source: 'pick',
        layout: { 'icon-image': 'spot-fresh', 'icon-size': 0.62, 'icon-anchor': 'bottom', 'icon-allow-overlap': true },
      })

      readyRef.current = true
      map.resize()

      // ---------------- interacción
      const clickable = ['spots-point', 'garages-point', 'spots-cluster', 'garages-cluster']
      clickable.forEach((layer) => {
        map.on('mouseenter', layer, () => { map.getCanvas().style.cursor = 'pointer' })
        map.on('mouseleave', layer, () => { map.getCanvas().style.cursor = handlersRef.current.pickMode ? 'crosshair' : '' })
      })

      map.on('click', 'spots-point', (e) => {
        const id = e.features?.[0]?.properties?.id as string | undefined
        if (id) handlersRef.current.onSelectReport(id)
      })
      map.on('click', 'garages-point', (e) => {
        const id = e.features?.[0]?.properties?.id as string | undefined
        if (id) handlersRef.current.onSelectBusiness(id)
      })

      const zoomIntoCluster = (sourceId: string) => async (e: maplibregl.MapMouseEvent) => {
        const features = map.queryRenderedFeatures(e.point, { layers: [`${sourceId}-cluster`] })
        const clusterId = features[0]?.properties?.cluster_id
        if (clusterId == null) return
        const source = map.getSource(sourceId) as maplibregl.GeoJSONSource
        const zoom = await source.getClusterExpansionZoom(clusterId)
        const geom = features[0].geometry as GeoJSON.Point
        map.easeTo({ center: geom.coordinates as [number, number], zoom, duration: 400 })
      }
      map.on('click', 'spots-cluster', zoomIntoCluster('spots'))
      map.on('click', 'garages-cluster', zoomIntoCluster('garages'))

      map.on('click', (e) => {
        if (!handlersRef.current.pickMode) return
        const hits = map.queryRenderedFeatures(e.point, { layers: ['spots-point', 'garages-point'] })
        if (hits.length > 0) return
        handlersRef.current.onPick({ lat: e.lngLat.lat, lng: e.lngLat.lng })
      })
    })

    return () => { map.remove(); mapRef.current = null; readyRef.current = false }
  }, [])

  // -------------------------------------------------------- data sync
  useEffect(() => {
    const map = mapRef.current
    if (!map || !readyRef.current) return
    const src = map.getSource('spots') as maplibregl.GeoJSONSource | undefined
    if (!src) return
    const show = filter === 'all' || filter === 'spots'
    src.setData({
      type: 'FeatureCollection',
      features: show
        ? reports.map((r) => ({
            type: 'Feature' as const,
            geometry: { type: 'Point' as const, coordinates: [r.lng, r.lat] },
            properties: { id: r.id, bucket: ageBucket(r.age_seconds), highlight: false },
          }))
        : [],
    })
  }, [reports, filter])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !readyRef.current) return
    const src = map.getSource('garages') as maplibregl.GeoJSONSource | undefined
    if (!src) return
    const show = filter === 'all' || filter === 'garages'
    src.setData({
      type: 'FeatureCollection',
      features: show
        ? businesses.map((b) => ({
            type: 'Feature' as const,
            geometry: { type: 'Point' as const, coordinates: [b.lng, b.lat] },
            properties: { id: b.id, name: b.name },
          }))
        : [],
    })
  }, [businesses, filter])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !readyRef.current || areas.length === 0) return
    const src = map.getSource('area') as maplibregl.GeoJSONSource | undefined
    if (!src) return
    // Un polígono por barrio activo.
    src.setData({
      type: 'FeatureCollection',
      features: areas.map((a) => ({
        type: 'Feature' as const,
        properties: { name: a.name },
        geometry: {
          type: 'Polygon' as const,
          coordinates: [[...a.polygon, a.polygon[0]]],
        },
      })),
    })
  }, [areas])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !readyRef.current) return
    const src = map.getSource('me') as maplibregl.GeoJSONSource | undefined
    if (!src) return
    src.setData(
      userPosition
        ? {
            type: 'FeatureCollection',
            features: [{
              type: 'Feature',
              properties: { accuracy: userAccuracy ?? 0 },
              geometry: { type: 'Point', coordinates: [userPosition.lng, userPosition.lat] },
            }],
          }
        : emptyFC,
    )
  }, [userPosition, userAccuracy])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !readyRef.current) return
    const src = map.getSource('pick') as maplibregl.GeoJSONSource | undefined
    if (!src) return
    src.setData(
      pickPoint
        ? {
            type: 'FeatureCollection',
            features: [{
              type: 'Feature', properties: {},
              geometry: { type: 'Point', coordinates: [pickPoint.lng, pickPoint.lat] },
            }],
          }
        : emptyFC,
    )
  }, [pickPoint])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !readyRef.current) return
    const src = map.getSource('radar') as maplibregl.GeoJSONSource | undefined
    if (!src) return
    src.setData(radar ? circlePolygon(radar.lat, radar.lng, radar.radius_m) : emptyFC)
  }, [radar])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    map.getCanvas().style.cursor = pickMode ? 'crosshair' : ''
  }, [pickMode])

  // ----------------------------------------------------------- handle
  useImperativeHandle(ref, () => ({
    flyTo: (point, zoom = 16) => {
      mapRef.current?.flyTo({ center: [point.lng, point.lat], zoom, duration: 700, essential: true })
    },
    highlight: (reportId) => {
      const map = mapRef.current
      if (!map || !readyRef.current) return
      const src = map.getSource('spots') as maplibregl.GeoJSONSource | undefined
      if (!src) return
      const target = reports.find((r) => r.id === reportId)
      if (!target) return
      map.flyTo({ center: [target.lng, target.lat], zoom: 17, duration: 800 })
      src.setData({
        type: 'FeatureCollection',
        features: reports.map((r) => ({
          type: 'Feature' as const,
          geometry: { type: 'Point' as const, coordinates: [r.lng, r.lat] },
          properties: { id: r.id, bucket: ageBucket(r.age_seconds), highlight: r.id === reportId },
        })),
      })
    },
    getCenter: () => {
      const c = mapRef.current?.getCenter()
      return c ? { lat: c.lat, lng: c.lng } : PALERMO_CENTER
    },
  }), [reports])

  return (
    <div
      ref={containerRef}
      className="absolute inset-0"
      role="application"
      aria-label="Mapa de lugares libres y estacionamientos en Palermo"
    />
  )
})

/** Círculo aproximado (para dibujar el radio del Radar). */
function circlePolygon(lat: number, lng: number, radiusMeters: number): GeoJSON.FeatureCollection {
  const points: [number, number][] = []
  const steps = 64
  const dLat = radiusMeters / 111320
  const dLng = radiusMeters / (111320 * Math.cos((lat * Math.PI) / 180))
  for (let i = 0; i <= steps; i++) {
    const theta = (i / steps) * 2 * Math.PI
    points.push([lng + dLng * Math.cos(theta), lat + dLat * Math.sin(theta)])
  }
  return {
    type: 'FeatureCollection',
    features: [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [points] } }],
  }
}
