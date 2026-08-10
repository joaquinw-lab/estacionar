import { Link } from 'react-router-dom'
import { CheckCircle2 } from 'lucide-react'
import { AuthShell } from './AuthShell'
import { useAuth } from '@/context/AuthContext'

export function EmailVerifiedPage() {
  const { session } = useAuth()
  return (
    <AuthShell
      title={session ? 'Cuenta verificada' : 'Verificación completada'}
      subtitle={session ? 'Ya podés reportar lugares y ganar ParkCoins.' : 'Entrá con tu correo y contraseña.'}
    >
      <div className="card p-5 text-center space-y-3">
        <div className="h-12 w-12 rounded-2xl bg-free/10 text-free grid place-items-center mx-auto">
          <CheckCircle2 size={22} />
        </div>
        <Link to={session ? '/' : '/entrar'} className="btn-primary w-full">
          {session ? 'Ir al mapa' : 'Entrar'}
        </Link>
      </div>
    </AuthShell>
  )
}
