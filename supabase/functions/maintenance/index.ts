// =====================================================================
// maintenance
// Alternativa a pg_cron: vence reportes y sesiones de Radar.
// Protegida con un secreto compartido (header x-maintenance-secret).
// Programala con Supabase Cron, GitHub Actions o cron-job.org (cada minuto).
// =====================================================================
import { corsHeaders, json } from '../_shared/cors.ts'
import { serviceClient } from '../_shared/admin.ts'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  const secret = Deno.env.get('MAINTENANCE_SECRET')
  if (!secret || req.headers.get('x-maintenance-secret') !== secret) {
    return json({ error: 'No autorizado' }, 401)
  }

  const svc = serviceClient()
  const { data, error } = await svc.rpc('run_maintenance')
  if (error) return json({ error: error.message }, 500)
  return json(data)
})
