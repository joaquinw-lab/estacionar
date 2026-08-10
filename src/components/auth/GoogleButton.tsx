import { useState } from 'react'
import { supabase, readableError } from '@/lib/supabase'
import { Spinner } from '@/components/ui/Spinner'

/** Logo oficial de Google, dibujado como SVG para no depender de una imagen externa. */
function GoogleLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#4285F4" d="M45.12 24.5c0-1.56-.14-3.06-.4-4.5H24v8.51h11.84c-.51 2.75-2.06 5.08-4.39 6.64v5.52h7.11c4.16-3.83 6.56-9.47 6.56-16.17z" />
      <path fill="#34A853" d="M24 46c5.94 0 10.92-1.97 14.56-5.33l-7.11-5.52c-1.97 1.32-4.49 2.1-7.45 2.1-5.73 0-10.58-3.87-12.31-9.07H4.34v5.7C7.96 41.07 15.4 46 24 46z" />
      <path fill="#FBBC05" d="M11.69 28.18C11.25 26.86 11 25.45 11 24s.25-2.86.69-4.18v-5.7H4.34C2.85 17.09 2 20.45 2 24s.85 6.91 2.34 9.88l7.35-5.7z" />
      <path fill="#EA4335" d="M24 10.75c3.23 0 6.13 1.11 8.41 3.29l6.31-6.31C34.91 4.18 29.93 2 24 2 15.4 2 7.96 6.93 4.34 14.12l7.35 5.7c1.73-5.2 6.58-9.07 12.31-9.07z" />
    </svg>
  )
}

/**
 * Inicia el flujo de OAuth con Google.
 * `redirectTo` usa el origen actual, así funciona igual en desarrollo y en producción
 * sin tener que tocar el código cuando cambia el dominio.
 */
export function GoogleButton({ label = 'Continuar con Google' }: { label?: string }) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const signIn = async () => {
    setLoading(true)
    setError(null)
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
        queryParams: { prompt: 'select_account' },
      },
    })
    // Si sale bien, el navegador se va a Google y esta línea no llega a ejecutarse.
    if (err) {
      setLoading(false)
      setError(readableError(err))
    }
  }

  return (
    <div>
      <button type="button" onClick={signIn} disabled={loading} className="btn-secondary w-full">
        {loading ? <Spinner size={16} /> : <><GoogleLogo /> {label}</>}
      </button>
      {error && <p className="text-sm text-danger mt-2" role="alert">{error}</p>}
    </div>
  )
}

/** Separador "o" entre el botón de Google y el formulario de correo. */
export function AuthDivider() {
  return (
    <div className="flex items-center gap-3 my-5">
      <span className="h-px flex-1 bg-hairline" />
      <span className="text-xs text-muted">o</span>
      <span className="h-px flex-1 bg-hairline" />
    </div>
  )
}
