import { useEffect, useState } from 'react'
import { AlertTriangle, Crosshair, MapPin } from 'lucide-react'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { Spinner } from '@/components/ui/Spinner'
import { supabase, readableError } from '@/lib/supabase'
import { reverseGeocode, isInServiceArea } from '@/lib/geo'
import { OUT_OF_AREA_MESSAGE, SAFETY_NOTICE, COINS } from '@/lib/constants'
import { useToast } from '@/context/ToastContext'
import type { LatLng, ServiceArea } from '@/lib/types'

interface Props {
  open: boolean
  point: LatLng | null
  areas: ServiceArea[]
  hasLocation: boolean
  onClose: () => void
  onCreated: () => void
  onUseMyLocation: () => void
}

export function ReportSheet({ open, point, areas, hasLocation, onClose, onCreated, onUseMyLocation }: Props) {
  const { toast } = useToast()
  const [street, setStreet] = useState<string | null>(null)
  const [geocoding, setGeocoding] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const inside = point ? isInServiceArea(point, areas) : true

  useEffect(() => {
    if (!open || !point) return
    let alive = true
    const controller = new AbortController()
    setGeocoding(true)
    setStreet(null)
    reverseGeocode(point, controller.signal).then((value) => {
      if (!alive) return
      setStreet(value)
      setGeocoding(false)
    })
    return () => { alive = false; controller.abort() }
  }, [open, point])

  const submit = async () => {
    if (!point) return
    if (!inside) { setError(OUT_OF_AREA_MESSAGE); return }
    setSubmitting(true)
    setError(null)
    const { error: err } = await supabase.rpc('create_parking_report', {
      p_lat: point.lat, p_lng: point.lng, p_street: street,
    })
    setSubmitting(false)
    if (err) { setError(readableError(err)); return }
    toast(`Publicamos tu lugar. Ganaste ${COINS.onReport} ParkCoins pendientes.`, 'success')
    onCreated()
  }

  return (
    <BottomSheet open={open} onClose={onClose} title="Liberé un lugar" desktopSide={false}>
      <div className="space-y-4">
        <div className="flex items-start gap-2.5 rounded-xl bg-coin/10 border border-coin/30 p-3">
          <AlertTriangle size={18} className="text-coin shrink-0 mt-0.5" />
          <p className="text-sm text-ink leading-snug">{SAFETY_NOTICE}</p>
        </div>

        <div>
          <p className="label">Ubicación del lugar</p>
          {point ? (
            <div className="card p-3.5 flex items-start gap-2.5">
              <MapPin size={18} className="text-free shrink-0 mt-0.5" />
              <div className="min-w-0">
                {geocoding ? (
                  <p className="text-sm text-muted flex items-center gap-2"><Spinner size={13} /> Buscando la calle…</p>
                ) : (
                  <p className="text-sm font-medium text-ink truncate">{street ?? 'Calle sin identificar'}</p>
                )}
                <p className="hint mt-0.5">
                  {point.lat.toFixed(5)}, {point.lng.toFixed(5)}
                </p>
              </div>
            </div>
          ) : (
            <div className="card p-3.5">
              <p className="text-sm text-muted">Tocá el mapa para marcar dónde quedó el lugar.</p>
            </div>
          )}
          <p className="hint mt-2">
            Movelo tocando otro punto del mapa. {hasLocation ? '' : 'Activá tu ubicación para arrancar más cerca.'}
          </p>
        </div>

        {hasLocation && (
          <button className="btn-secondary w-full" onClick={onUseMyLocation}>
            <Crosshair size={16} /> Usar mi ubicación actual
          </button>
        )}

        {!inside && (
          <p className="text-sm text-danger" role="alert">{OUT_OF_AREA_MESSAGE}</p>
        )}
        {error && <p className="text-sm text-danger" role="alert">{error}</p>}

        <div className="rounded-xl bg-canvas p-3">
          <p className="text-xs text-muted leading-relaxed">
            Vas a sumar <strong className="text-ink">{COINS.onReport} ParkCoins pendientes</strong>. Se confirman
            (hasta {COINS.totalConfirmed} en total) cuando otra persona marque el lugar como ocupado. El reporte dura 15 minutos.
          </p>
        </div>

        <button className="btn-primary w-full" onClick={submit} disabled={!point || submitting || !inside}>
          {submitting ? <Spinner size={16} /> : 'Publicar el lugar'}
        </button>
      </div>
    </BottomSheet>
  )
}
