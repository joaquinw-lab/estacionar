import { useState } from 'react'
import { Clock, MapPin, Navigation, ShieldCheck, Flag, Trash2 } from 'lucide-react'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Spinner } from '@/components/ui/Spinner'
import { Disclaimer } from '@/components/ui/Disclaimer'
import { supabase, readableError } from '@/lib/supabase'
import { distanceMeters } from '@/lib/geo'
import { googleMapsUrl, wazeUrl } from '@/lib/navigation'
import { formatCountdown, formatDistance, reportAgeLabel, trustLabel } from '@/lib/format'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'
import type { LatLng, PublicReport } from '@/lib/types'

interface Props {
  report: PublicReport | null
  userPosition: LatLng | null
  isMine: boolean
  onClose: () => void
  onChanged: () => void
  onNeedsAccount: () => void
}

export function ReportDetail({ report, userPosition, isMine, onClose, onChanged, onNeedsAccount }: Props) {
  const { user } = useAuth()
  const { toast } = useToast()
  const [confirming, setConfirming] = useState(false)
  const [loading, setLoading] = useState(false)
  const [flagOpen, setFlagOpen] = useState(false)
  const [flagReason, setFlagReason] = useState('')
  const [removeOpen, setRemoveOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!report) return null

  const trust = trustLabel(report.author_trust)
  const distance = userPosition ? distanceMeters(userPosition, { lat: report.lat, lng: report.lng }) : null

  const requireAccount = () => {
    if (!user) { onNeedsAccount(); return false }
    return true
  }

  const confirmOccupied = async () => {
    setLoading(true)
    setError(null)
    const { error: err } = await supabase.rpc('confirm_report_occupied', { p_report_id: report.id })
    setLoading(false)
    setConfirming(false)
    if (err) { setError(readableError(err)); return }
    toast('Gracias. Sacamos el lugar del mapa.', 'success')
    onChanged()
    onClose()
  }

  const sendFlag = async () => {
    setLoading(true)
    setError(null)
    const { error: err } = await supabase.rpc('flag_report', { p_report_id: report.id, p_reason: flagReason })
    setLoading(false)
    if (err) { setError(readableError(err)); return }
    setFlagOpen(false)
    setFlagReason('')
    toast('Recibimos tu denuncia. La revisa el equipo de moderación.', 'success')
    onChanged()
  }

  const removeMine = async () => {
    setLoading(true)
    const { error: err } = await supabase.rpc('remove_own_report', { p_report_id: report.id })
    setLoading(false)
    setRemoveOpen(false)
    if (err) { setError(readableError(err)); return }
    toast('Retiramos tu reporte.', 'info')
    onChanged()
    onClose()
  }

  const mapsUrl = googleMapsUrl(report.lat, report.lng)
  const wazeLink = wazeUrl(report.lat, report.lng)

  return (
    <>
      <BottomSheet open onClose={onClose} title="Lugar libre">
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <div className="h-11 w-11 rounded-2xl bg-free/10 text-free grid place-items-center shrink-0">
              <MapPin size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-base font-semibold text-ink leading-snug">
                {report.street_address ?? 'Calle sin identificar'}
              </h3>
              <p className="text-sm text-muted mt-0.5">Dirección aproximada, en Palermo</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Fact
              icon={<Clock size={15} />}
              label="Antigüedad"
              value={reportAgeLabel(report.age_seconds, report.seconds_left)}
            />
            <Fact icon={<Clock size={15} />} label="Vence en" value={formatCountdown(report.seconds_left)} />
            {distance != null && (
              <Fact icon={<Navigation size={15} />} label="Distancia" value={formatDistance(distance)} />
            )}
            <Fact
              icon={<ShieldCheck size={15} />}
              label="Confianza"
              value={trust.label}
              tone={trust.tone === 'high' ? 'free' : trust.tone === 'mid' ? 'ink' : 'muted'}
            />
          </div>

          {error && <p className="text-sm text-danger" role="alert">{error}</p>}

          {isMine ? (
            <div className="space-y-2">
              <p className="text-sm text-muted">Este lugar lo publicaste vos.</p>
              <button className="btn-secondary w-full text-danger" onClick={() => setRemoveOpen(true)}>
                <Trash2 size={16} /> Retirar mi reporte
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <button
                className="btn-primary w-full"
                onClick={() => { if (requireAccount()) setConfirming(true) }}
              >
                Ya está ocupado
              </button>
              <button
                className="btn-secondary w-full"
                onClick={() => { if (requireAccount()) setFlagOpen((v) => !v) }}
              >
                <Flag size={16} /> Información incorrecta
              </button>
            </div>
          )}

          {flagOpen && !isMine && (
            <div className="card p-3 space-y-2">
              <label className="label" htmlFor="flag-reason">¿Qué está mal?</label>
              <textarea
                id="flag-reason"
                value={flagReason}
                onChange={(e) => setFlagReason(e.target.value)}
                rows={3}
                maxLength={300}
                placeholder="Por ejemplo: no hay ningún lugar libre en esa cuadra."
                className="input h-auto py-2 resize-none"
              />
              <button className="btn-danger w-full" onClick={sendFlag} disabled={flagReason.trim().length < 3 || loading}>
                {loading ? <Spinner size={16} /> : 'Enviar denuncia'}
              </button>
            </div>
          )}

          <div className="space-y-2">
            <a href={mapsUrl} target="_blank" rel="noreferrer" className="btn-primary w-full">
              <Navigation size={16} /> Cómo llegar
            </a>
            <a href={wazeLink} target="_blank" rel="noreferrer" className="btn-secondary w-full">
              Abrir en Waze
            </a>
            <p className="text-xs text-muted text-center">
              Mirá el camino antes de arrancar. No uses el teléfono mientras manejás.
            </p>
          </div>

          <Disclaimer className="pt-1 border-t border-hairline" />
        </div>
      </BottomSheet>

      <ConfirmDialog
        open={confirming}
        title="¿Confirmás que ya está ocupado?"
        description="Vamos a sacar el lugar del mapa para todos y a acreditarle las ParkCoins a quien lo reportó."
        confirmLabel="Sí, está ocupado"
        loading={loading}
        onConfirm={confirmOccupied}
        onCancel={() => setConfirming(false)}
      />

      <ConfirmDialog
        open={removeOpen}
        title="¿Retirás tu reporte?"
        description="Se saca del mapa y se anulan las ParkCoins pendientes de este lugar."
        confirmLabel="Retirar"
        tone="danger"
        loading={loading}
        onConfirm={removeMine}
        onCancel={() => setRemoveOpen(false)}
      />
    </>
  )
}

function Fact({
  icon, label, value, tone = 'ink',
}: { icon: React.ReactNode; label: string; value: string; tone?: 'ink' | 'muted' | 'free' }) {
  const color = tone === 'free' ? 'text-free' : tone === 'muted' ? 'text-muted' : 'text-ink'
  return (
    <div className="card p-3">
      <p className="flex items-center gap-1.5 text-xs text-muted">{icon} {label}</p>
      <p className={`text-sm font-semibold mt-1 ${color}`}>{value}</p>
    </div>
  )
}
