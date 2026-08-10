import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!url || !anonKey) {
  throw new Error(
    'Faltan VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY. Copiá .env.example a .env y completá los valores.',
  )
}

export const supabase = createClient(url, anonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    flowType: 'pkce',
    storageKey: 'estacionar.auth',
  },
  realtime: { params: { eventsPerSecond: 5 } },
  global: { headers: { 'x-application-name': 'estacionar' } },
})

/** Traduce errores de Supabase/Postgres a algo que se pueda leer. */
export function readableError(error: unknown): string {
  if (!error) return 'Algo salió mal. Probá de nuevo.'
  const e = error as { message?: string; code?: string; status?: number }
  const msg = e.message ?? ''

  if (msg.includes('Failed to fetch') || msg.includes('NetworkError')) {
    return 'No hay conexión. Revisá tu internet y probá de nuevo.'
  }
  if (msg.includes('Invalid login credentials')) return 'El correo o la contraseña no coinciden.'
  if (msg.includes('Email not confirmed')) return 'Confirmá tu correo antes de entrar.'
  if (msg.includes('User already registered')) return 'Ese correo ya tiene una cuenta.'
  if (msg.includes('Password should be at least')) return 'La contraseña necesita al menos 8 caracteres.'
  if (msg.includes('rate limit') || msg.includes('Too many requests')) {
    return 'Demasiados intentos. Esperá unos minutos.'
  }
  if (msg.includes('JWT') || e.status === 401) return 'Tu sesión venció. Volvé a iniciar sesión.'
  // Los RAISE de las funciones SQL ya vienen en español.
  return msg || 'Algo salió mal. Probá de nuevo.'
}
