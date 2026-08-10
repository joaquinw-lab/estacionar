import { useState } from 'react'
import { Link } from 'react-router-dom'
import { MailCheck } from 'lucide-react'
import { AuthShell } from './AuthShell'
import { Spinner } from '@/components/ui/Spinner'
import { GoogleButton, AuthDivider } from '@/components/auth/GoogleButton'
import { supabase, readableError } from '@/lib/supabase'

export function RegisterPage() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  const passwordValid = password.length >= 8
  const nameValid = name.trim().length >= 2

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!passwordValid || !nameValid) return
    setLoading(true)
    setError(null)
    const { error: err } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { display_name: name.trim() },
        emailRedirectTo: `${window.location.origin}/correo-verificado`,
      },
    })
    setLoading(false)
    if (err) { setError(readableError(err)); return }
    setSent(true)
  }

  if (sent) {
    return (
      <AuthShell title="Revisá tu correo" subtitle={`Te mandamos un enlace de verificación a ${email}.`}>
        <div className="card p-5 text-center space-y-3">
          <div className="h-12 w-12 rounded-2xl bg-free/10 text-free grid place-items-center mx-auto">
            <MailCheck size={22} />
          </div>
          <p className="text-sm text-muted leading-relaxed">
            Tocá el enlace del correo para activar tu cuenta. Si no lo ves, revisá el correo no deseado.
          </p>
          <Link to="/entrar" className="btn-secondary w-full">Ir a entrar</Link>
        </div>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      title="Crear cuenta"
      subtitle="Necesitás una cuenta para reportar, confirmar y ganar ParkCoins."
      footer={<>¿Ya tenés cuenta? <Link to="/entrar" className="text-free font-semibold">Entrá</Link></>}
    >
      <GoogleButton label="Registrarme con Google" />
      <AuthDivider />

      <form onSubmit={submit} className="space-y-4" noValidate>
        <div>
          <label className="label" htmlFor="name">Nombre visible</label>
          <input
            id="name" type="text" required maxLength={40} className="input"
            value={name} onChange={(e) => setName(e.target.value)} placeholder="Cómo querés que te vean"
          />
          {name && !nameValid && <p className="hint text-danger mt-1">Usá al menos 2 caracteres.</p>}
        </div>

        <div>
          <label className="label" htmlFor="email">Correo</label>
          <input
            id="email" type="email" required autoComplete="email" className="input"
            value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vos@correo.com"
          />
        </div>

        <div>
          <label className="label" htmlFor="password">Contraseña</label>
          <input
            id="password" type="password" required autoComplete="new-password" className="input"
            value={password} onChange={(e) => setPassword(e.target.value)}
          />
          <p className={`hint mt-1 ${password && !passwordValid ? 'text-danger' : ''}`}>
            Mínimo 8 caracteres.
          </p>
        </div>

        {error && <p className="text-sm text-danger" role="alert">{error}</p>}

        <button
          type="submit" className="btn-primary w-full"
          disabled={loading || !email || !passwordValid || !nameValid}
        >
          {loading ? <Spinner size={16} /> : 'Crear cuenta'}
        </button>

        <p className="hint text-center leading-relaxed">
          Tu correo nunca se muestra a otros usuarios ni se asocia públicamente a tus reportes.
        </p>
      </form>
    </AuthShell>
  )
}
