import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  LogOut, MapPin, ShieldCheck, HelpCircle, Lock, Check, Pencil, ShieldAlert,
} from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Spinner } from '@/components/ui/Spinner'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Disclaimer } from '@/components/ui/Disclaimer'
import { useAuth } from '@/context/AuthContext'
import { useLocation } from '@/context/LocationContext'
import { useToast } from '@/context/ToastContext'
import { supabase, readableError } from '@/lib/supabase'
import { formatLongDate } from '@/lib/format'

const ACCOUNT_LABEL = {
  active: { text: 'Activa', className: 'text-free' },
  limited: { text: 'Limitada', className: 'text-coin' },
  suspended: { text: 'Suspendida', className: 'text-danger' },
} as const

export function ProfilePage() {
  const { user, profile, isAdmin, signOut, refreshProfile } = useAuth()
  const { state: locationState, openPrompt, stopWatching } = useLocation()
  const { toast } = useToast()

  const [editing, setEditing] = useState(false)
  const [name, setName] = useState('')
  const [avatar, setAvatar] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [signOutOpen, setSignOutOpen] = useState(false)

  useEffect(() => {
    if (profile) { setName(profile.display_name); setAvatar(profile.avatar_url ?? '') }
  }, [profile])

  const save = async () => {
    setSaving(true)
    setError(null)
    const { error: err } = await supabase
      .from('profiles')
      .update({ display_name: name.trim(), avatar_url: avatar.trim() || null })
      .eq('id', user!.id)
    setSaving(false)
    if (err) { setError(readableError(err)); return }
    await refreshProfile()
    setEditing(false)
    toast('Guardamos tus datos.', 'success')
  }

  if (!profile) {
    return (
      <div className="h-full grid place-items-center">
        <Spinner />
      </div>
    )
  }

  const account = ACCOUNT_LABEL[profile.account_status]

  return (
    <div className="h-full overflow-y-auto pb-20 md:pb-6">
      <PageHeader title="Perfil" />

      <div className="max-w-2xl mx-auto p-4 space-y-4">
        {/* --------------------------------------------------- identidad */}
        <section className="card p-5">
          <div className="flex items-center gap-3">
            <div className="h-14 w-14 rounded-2xl bg-canvas grid place-items-center overflow-hidden shrink-0">
              {profile.avatar_url ? (
                <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="text-xl font-semibold text-muted">
                  {profile.display_name.charAt(0).toUpperCase()}
                </span>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-lg font-semibold text-ink truncate">{profile.display_name}</h2>
              <p className="text-sm text-muted">Nivel {profile.level} · desde {formatLongDate(profile.created_at)}</p>
            </div>
            <button className="btn-ghost h-9 w-9 !px-0" onClick={() => setEditing((v) => !v)} aria-label="Editar perfil">
              <Pencil size={16} />
            </button>
          </div>

          {editing && (
            <div className="mt-4 space-y-3 pt-4 border-t border-hairline">
              <div>
                <label className="label" htmlFor="name">Nombre visible</label>
                <input
                  id="name" className="input" value={name} maxLength={40}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div>
                <label className="label" htmlFor="avatar">Foto (URL, opcional)</label>
                <input
                  id="avatar" className="input" value={avatar} placeholder="https://…"
                  onChange={(e) => setAvatar(e.target.value)}
                />
              </div>
              {error && <p className="text-sm text-danger" role="alert">{error}</p>}
              <div className="flex gap-2">
                <button className="btn-secondary flex-1" onClick={() => setEditing(false)}>Cancelar</button>
                <button className="btn-primary flex-1" onClick={save} disabled={saving || name.trim().length < 2}>
                  {saving ? <Spinner size={16} /> : <><Check size={16} /> Guardar</>}
                </button>
              </div>
            </div>
          )}

          <dl className="grid grid-cols-3 gap-2 mt-4 pt-4 border-t border-hairline">
            <Stat label="Reportes" value={String(profile.reports_count)} />
            <Stat label="Confirmados" value={String(profile.reports_confirmed)} />
            <Stat label="Confiabilidad" value={`${Math.round(profile.reliability)}%`} />
          </dl>

          <p className="text-sm mt-3 pt-3 border-t border-hairline">
            <span className="text-muted">Estado de la cuenta: </span>
            <span className={`font-semibold ${account.className}`}>{account.text}</span>
          </p>
          {profile.account_status !== 'active' && (
            <p className="hint mt-1">
              {profile.account_status === 'limited'
                ? 'No podés publicar lugares nuevos hasta que se revise tu cuenta.'
                : 'Tu cuenta está suspendida. Escribinos si creés que es un error.'}
            </p>
          )}
        </section>

        {/* -------------------------------------------------- privacidad */}
        <section className="card divide-y divide-hairline">
          <Item icon={<Lock size={17} />} title="Privacidad">
            <p className="hint leading-relaxed">
              Tu correo, tu ubicación y tu identidad como autor de un reporte nunca se muestran a otros usuarios.
              Guardamos quién confirma cada lugar de forma privada, solo para moderación.
            </p>
          </Item>

          <Item icon={<MapPin size={17} />} title="Permiso de ubicación">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="hint">
                {locationState === 'granted' ? 'Activo en este dispositivo' :
                 locationState === 'denied' ? 'Bloqueado desde el navegador' : 'Sin activar'}
              </span>
              {locationState === 'granted' ? (
                <button className="btn-secondary h-8 text-xs" onClick={stopWatching}>Dejar de usar</button>
              ) : (
                <button className="btn-secondary h-8 text-xs" onClick={openPrompt}>Activar</button>
              )}
            </div>
            {locationState === 'denied' && (
              <p className="hint mt-1.5">
                Si lo bloqueaste, habilitalo desde la configuración de tu navegador para este sitio.
              </p>
            )}
          </Item>

          <Item icon={<HelpCircle size={17} />} title="Cómo funciona">
            <p className="hint leading-relaxed">
              Publicá un lugar solo cuando estés detenido. El reporte dura 15 minutos o hasta que alguien lo marque
              como ocupado. Las ParkCoins se acreditan cuando la comunidad confirma tu reporte.
            </p>
          </Item>

          {isAdmin && (
            <Item icon={<ShieldAlert size={17} />} title="Moderación">
              <Link to="/admin" className="btn-secondary h-9 text-sm mt-1">
                <ShieldCheck size={15} /> Abrir el panel
              </Link>
            </Item>
          )}
        </section>

        <Disclaimer className="px-1" />

        <button className="btn-secondary w-full text-danger" onClick={() => setSignOutOpen(true)}>
          <LogOut size={16} /> Cerrar sesión
        </button>
      </div>

      <ConfirmDialog
        open={signOutOpen}
        title="¿Cerrar sesión?"
        description="Vas a poder seguir viendo el mapa, pero no reportar ni confirmar lugares."
        confirmLabel="Cerrar sesión"
        tone="danger"
        onConfirm={() => { void signOut(); setSignOutOpen(false) }}
        onCancel={() => setSignOutOpen(false)}
      />
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="text-center rounded-xl bg-canvas py-2.5">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="text-base font-semibold text-ink mt-0.5">{value}</dd>
    </div>
  )
}

function Item({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="p-4">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-ink mb-1.5">
        <span className="text-muted">{icon}</span> {title}
      </h3>
      {children}
    </div>
  )
}
