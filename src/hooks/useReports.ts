import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase, readableError } from '@/lib/supabase'
import type { PublicReport } from '@/lib/types'

/**
 * Lugares libres vigentes + Realtime.
 * La vista public_parking_reports ya excluye vencidos; igual recalculamos
 * en el cliente cada 15 s para que un marcador nunca sobreviva su expires_at.
 */
export function useReports() {
  const [reports, setReports] = useState<PublicReport[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [tick, setTick] = useState(0)
  const debounce = useRef<number | null>(null)

  const fetchReports = useCallback(async () => {
    const { data, error: err } = await supabase
      .from('public_parking_reports')
      .select('*')
      .order('created_at', { ascending: false })

    if (err) {
      setError(readableError(err))
    } else {
      setError(null)
      setReports((data ?? []) as PublicReport[])
    }
    setLoading(false)
  }, [])

  useEffect(() => { void fetchReports() }, [fetchReports])

  useEffect(() => {
    const channel = supabase
      .channel('public:parking_reports')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'parking_reports' }, () => {
        if (debounce.current) window.clearTimeout(debounce.current)
        debounce.current = window.setTimeout(() => { void fetchReports() }, 350)
      })
      .subscribe()

    return () => {
      if (debounce.current) window.clearTimeout(debounce.current)
      void supabase.removeChannel(channel)
    }
  }, [fetchReports])

  // Reloj para envejecer marcadores y descartar vencidos sin pedir al servidor.
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 15000)
    return () => window.clearInterval(id)
  }, [])

  const now = Date.now()
  const live = reports
    .filter((r) => new Date(r.expires_at).getTime() > now)
    .map((r) => {
      const age = Math.floor((now - new Date(r.created_at).getTime()) / 1000)
      const left = Math.floor((new Date(r.expires_at).getTime() - now) / 1000)
      return { ...r, age_seconds: Math.max(0, age), seconds_left: Math.max(0, left) }
    })

  return { reports: live, loading, error, refetch: fetchReports, tick }
}
