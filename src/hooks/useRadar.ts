import { useCallback, useEffect, useState } from 'react'
import { supabase, readableError } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import type { RadarSession } from '@/lib/types'

export function useRadar() {
  const { user } = useAuth()
  const [radar, setRadar] = useState<RadarSession | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [secondsLeft, setSecondsLeft] = useState(0)

  const fetchRadar = useCallback(async () => {
    if (!user) { setRadar(null); setLoading(false); return }
    const { data, error: err } = await supabase
      .from('radar_sessions')
      .select('*')
      .eq('user_id', user.id)
      .eq('status', 'active')
      .gt('expires_at', new Date().toISOString())
      .order('started_at', { ascending: false })
      .limit(1)
      .maybeSingle()
    if (err) setError(readableError(err))
    else { setError(null); setRadar((data as RadarSession) ?? null) }
    setLoading(false)
  }, [user])

  useEffect(() => { void fetchRadar() }, [fetchRadar])

  useEffect(() => {
    if (!radar) { setSecondsLeft(0); return }
    const compute = () => {
      const left = Math.floor((new Date(radar.expires_at).getTime() - Date.now()) / 1000)
      setSecondsLeft(Math.max(0, left))
      if (left <= 0) setRadar(null)
    }
    compute()
    const id = window.setInterval(compute, 1000)
    return () => window.clearInterval(id)
  }, [radar])

  const activate = useCallback(
    async (lat: number, lng: number, radius: number) => {
      const { error: err } = await supabase.rpc('activate_radar', {
        p_lat: lat, p_lng: lng, p_radius: radius,
      })
      if (err) throw new Error(readableError(err))
      await fetchRadar()
    },
    [fetchRadar],
  )

  const cancel = useCallback(async () => {
    if (!radar) return
    const { error: err } = await supabase.rpc('cancel_radar', { p_radar_id: radar.id })
    if (err) throw new Error(readableError(err))
    setRadar(null)
  }, [radar])

  return { radar, secondsLeft, loading, error, activate, cancel, refetch: fetchRadar }
}
