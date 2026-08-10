import { useState } from 'react'
import { Link } from 'react-router-dom'
import { MailCheck } from 'lucide-react'
import { AuthShell } from './AuthShell'
import { Spinner } from '@/components/ui/Spinner'
import { supabase, readableError } from '@/lib/supabase'

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/nueva-contrasena`,
    })
    setLoading(false)
    if (err) { setError(readableError(err)); return }
    setSent(true)
  }

  if (sent) {
    return (
      <AuthShell title="Revisá tu correo" subtitle={`Si ${email} tiene una cuenta, le mandamos un enlace para cambiar la contraseña.`}>
        <div className="card p-5 text-center space-y-3">
          <div className="h-12 w-12 rounded-2xl bg-free/10 text-free grid place-items-center mx-auto">
            <MailCheck size={22} />
          </div>
          <Link to="/entrar" className="btn-secondary w-full">Volver a entrar</Link>
        </div>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      title="Recuperar contraseña"
      subtitle="Te mandamos un enlace para elegir una nueva."
      footer={<Link to="/entrar" className="text-free font-semibold">Volver a entrar</Link>}
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div>
          <label className="label" htmlFor="email">Correo</label>
          <input
            id="email" type="email" required autoComplete="email" className="input"
            value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vos@correo.com"
          />
        </div>
        {error && <p className="text-sm text-danger" role="alert">{error}</p>}
        <button type="submit" className="btn-primary w-full" disabled={loading || !email}>
          {loading ? <Spinner size={16} /> : 'Enviar enlace'}
        </button>
      </form>
    </AuthShell>
  )
}
