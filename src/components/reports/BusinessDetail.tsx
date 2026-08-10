import { useState } from 'react'
import { Building2, Phone, Navigation, Clock, BadgeCheck, Flag } from 'lucide-react'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { Spinner } from '@/components/ui/Spinner'
import { Disclaimer } from '@/components/ui/Disclaimer'
import { supabase, readableError } from '@/lib/supabase'
import { formatDateTime, formatMoney, formatDistance } from '@/lib/format'
import { distanceMeters } from '@/lib/geo'
import { googleMapsUrl } from '@/lib/navigation'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'
import type { LatLng, ParkingBusiness } from '@/lib/types'

interface Props {
  business: ParkingBusiness | null
  userPosition: LatLng | null
  onClose: () => void
  onNeedsAccount: () => void
}

const FIELDS = [
  { value: 'horarios', label: 'Horarios' },
  { value: 'precio', label: 'Precios' },
  { value: 'telefono', label: 'Teléfono' },
  { value: 'direccion', label: 'Dirección' },
  { value: 'nombre', label: 'Nombre' },
  { value: 'otro', label: 'Otro' },
]

export function BusinessDetail({ business, userPosition, onClose, onNeedsAccount }: Props) {
  const { user } = useAuth()
  const { toast } = useToast()
  const [formOpen, setFormOpen] = useState(false)
  const [field, setField] = useState('horarios')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!business) return null

  const distance = userPosition ? distanceMeters(userPosition, { lat: business.lat, lng: business.lng }) : null

  const send = async () => {
    setLoading(true)
    setError(null)
    const { error: err } = await supabase.rpc('report_business_issue', {
      p_business_id: business.id, p_field: field, p_message: message,
    })
    setLoading(false)
    if (err) { setError(readableError(err)); return }
    setFormOpen(false)
    setMessage('')
    toast('Gracias. Vamos a revisar ese dato.', 'success')
  }

  return (
    <BottomSheet open onClose={onClose} title="Estacionamiento">
      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <div className="h-11 w-11 rounded-2xl bg-garage/10 text-garage grid place-items-center shrink-0">
            <Building2 size={20} />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-semibold text-ink leading-snug flex items-center gap-1.5">
              {business.name}
              {business.verified && <BadgeCheck size={16} className="text-garage shrink-0" aria-label="Datos verificados" />}
            </h3>
            {business.address && <p className="text-sm text-muted mt-0.5">{business.address}</p>}
            {distance != null && <p className="text-xs text-muted mt-1">A {formatDistance(distance)}</p>}
          </div>
        </div>

        <dl className="space-y-2">
          <Row label="Horarios" icon={<Clock size={15} />}>
            {business.opening_hours ?? <span className="text-muted">Sin datos cargados</span>}
          </Row>
          <Row label="Precio por hora">
            {business.prices_verified && business.price_hour != null
              ? formatMoney(business.price_hour)
              : <span className="text-muted">Sin precio verificado</span>}
          </Row>
          <Row label="Precio por estadía">
            {business.prices_verified && business.price_stay != null
              ? formatMoney(business.price_stay)
              : <span className="text-muted">Sin precio verificado</span>}
          </Row>
          {business.services.length > 0 && (
            <Row label="Servicios">
              <span className="flex flex-wrap gap-1.5">
                {business.services.map((s) => (
                  <span key={s} className="chip h-7 !px-2.5 text-xs">{s}</span>
                ))}
              </span>
            </Row>
          )}
          <Row label="Última actualización">{formatDateTime(business.updated_at)}</Row>
          <Row label="Origen del dato">
            {business.source === 'osm' ? 'OpenStreetMap' : 'Carga manual'}
            {!business.verified && <span className="text-muted"> · sin verificar</span>}
          </Row>
        </dl>

        <div className="grid grid-cols-2 gap-2">
          {business.phone ? (
            <a href={`tel:${business.phone.replace(/\s/g, '')}`} className="btn-secondary">
              <Phone size={16} /> Llamar
            </a>
          ) : (
            <button className="btn-secondary" disabled title="Sin teléfono cargado">
              <Phone size={16} /> Llamar
            </button>
          )}
          <a
            href={googleMapsUrl(business.lat, business.lng)}
            target="_blank"
            rel="noreferrer"
            className="btn-blue"
          >
            <Navigation size={16} /> Cómo llegar
          </a>
        </div>

        <button
          className="btn-ghost w-full"
          onClick={() => { if (!user) { onNeedsAccount(); return } setFormOpen((v) => !v) }}
        >
          <Flag size={16} /> Informar datos incorrectos
        </button>

        {formOpen && (
          <div className="card p-3 space-y-2">
            <label className="label" htmlFor="corr-field">¿Qué dato está mal?</label>
            <select id="corr-field" className="input" value={field} onChange={(e) => setField(e.target.value)}>
              {FIELDS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
            </select>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={3}
              maxLength={500}
              placeholder="Contanos el dato correcto."
              className="input h-auto py-2 resize-none"
              aria-label="Detalle de la corrección"
            />
            {error && <p className="text-sm text-danger" role="alert">{error}</p>}
            <button className="btn-primary w-full" onClick={send} disabled={message.trim().length < 3 || loading}>
              {loading ? <Spinner size={16} /> : 'Enviar corrección'}
            </button>
          </div>
        )}

        <Disclaimer className="pt-1 border-t border-hairline" />
      </div>
    </BottomSheet>
  )
}

function Row({ label, icon, children }: { label: string; icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 py-1.5 border-b border-hairline last:border-0">
      <dt className="flex items-center gap-1.5 text-sm text-muted shrink-0">{icon} {label}</dt>
      <dd className="text-sm text-ink text-right">{children}</dd>
    </div>
  )
}
