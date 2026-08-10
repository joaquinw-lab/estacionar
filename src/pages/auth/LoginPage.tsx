import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Eye, EyeOff } from 'lucide-react'
import { AuthShell } from './AuthShell'
import { Spinner } from '@/components/ui/Spinner'
import { GoogleButton, AuthDivider } from '@/components/auth/GoogleButton'
import { supabase, readableError } from '@/lib/supabase'

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setLoading(false)
    if (err) { setError(readableError(err)); return }
    navigate(from, { replace: true })
  }

  return (
    <AuthShell
      title="Entrar"
      subtitle="Con una cuenta podés reportar lugares, confirmar y ganar ParkCoins."
      footer={<>¿No tenés cuenta? <Link to="/crear-cuenta" className="text-free font-semibold">Creá una</Link></>}
    >
      <GoogleButton label="Continuar con Google" />
      <AuthDivider />

      <form onSubmit={submit} className="space-y-4" noValidate>
        <div>
          <label className="label" htmlFor="email">Correo</label>
          <input
            id="email" type="email" required autoComplete="email" className="input"
            value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vos@correo.com"
          />
        </div>

        <div>
          <label className="label" htmlFor="password">Contraseña</label>
          <div className="relative">
            <input
              id="password" type={showPassword ? 'text' : 'password'} required autoComplete="current-password"
              className="input pr-11" value={password} onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted"
              aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            >
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
          <Link to="/recuperar" className="hint text-free mt-1.5 inline-block">Olvidé mi contraseña</Link>
        </div>

        {error && <p className="text-sm text-danger" role="alert">{error}</p>}

        <button type="submit" className="btn-primary w-full" disabled={loading || !email || !password}>
          {loading ? <Spinner size={16} /> : 'Entrar'}
        </button>
      </form>
    </AuthShell>
  )
}
