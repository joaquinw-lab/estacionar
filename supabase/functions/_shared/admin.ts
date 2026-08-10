import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4'

/** Cliente con service role. Solo vive del lado del servidor. */
export function serviceClient(): SupabaseClient {
  return createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  )
}

/**
 * Verifica el JWT del llamador y confirma que sea administrador.
 * Devuelve el user id o null.
 */
export async function requireAdmin(req: Request): Promise<string | null> {
  const auth = req.headers.get('Authorization')
  if (!auth?.startsWith('Bearer ')) return null

  const svc = serviceClient()
  const { data, error } = await svc.auth.getUser(auth.replace('Bearer ', ''))
  if (error || !data.user) return null

  const { data: admin } = await svc
    .from('admin_users')
    .select('user_id')
    .eq('user_id', data.user.id)
    .maybeSingle()

  return admin ? data.user.id : null
}
