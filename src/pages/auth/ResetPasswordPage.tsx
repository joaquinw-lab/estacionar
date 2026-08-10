import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AuthShell } from './AuthShell'
import { Spinner } from '@/components/ui/Spinner'
import { supabase, readableError } from '@/lib/supabase'
import { useToast } from '@/context/ToastContext'

export function ResetPasswordPage() {
  const navigate = useNavigate()
  const { toast } = useToast()
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [ready, setReady] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // El enlace del correo crea una sesión temporal de recuperación.
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setReady(Boolean(data.session)))
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY' || event === 'SIGNED_IN') setReady(true)
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password !== repeat) { setError('Las contraseñas no coinciden.'); return }
    if (password.length < 8) { setError('La contraseña necesita al menos 8 caracteres.'); return }
    setLoading(true)
    setError(null)
    const { error: err } = await supabase.auth.updateUser({ password })
    setLoading(false)
    if (err) { setError(readableError(err)); return }
    toast('Cambiamos tu contraseña.', 'success')
    navigate('/', { replace: true })
  }

  return (
    <AuthShell
      title="Elegí una nueva contraseña"
      subtitle={ready ? 'Ya podés cambiarla.' : 'Abrí esta pantalla desde el enlace que te mandamos por correo.'}
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div>
          <label className="label" htmlFor="pass">Nueva contraseña</label>
          <input
            id="pass" type="password" required autoComplete="new-password" className="input"
            value={password} onChange={(e) => setPassword(e.target.value)} disabled={!ready}
          />
        </div>
        <div>
          <label className="label" htmlFor="repeat">Repetila</label>
          <input
            id="repeat" type="password" required autoComplete="new-password" className="input"
            value={repeat} onChange={(e) => setRepeat(e.target.value)} disabled={!ready}
          />
        </div>
        {error && <p className="text-sm text-danger" role="alert">{error}</p>}
        <button type="submit" className="btn-primary w-full" disabled={!ready || loading}>
          {loading ? <Spinner size={16} /> : 'Guardar contraseña'}
        </button>
      </form>
    </AuthShell>
  )
}
