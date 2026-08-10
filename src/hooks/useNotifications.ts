import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'
import type { AppNotification } from '@/lib/types'

/** Avisos dentro de la app (Radar). Llegan por Realtime filtrados por usuario. */
export function useNotifications(onRadarHit?: (reportId: string) => void) {
  const { user } = useAuth()
  const { toast } = useToast()
  const [items, setItems] = useState<AppNotification[]>([])

  const fetchItems = useCallback(async () => {
    if (!user) { setItems([]); return }
    const { data } = await supabase
      .from('notifications')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(30)
    setItems((data ?? []) as AppNotification[])
  }, [user])

  useEffect(() => { void fetchItems() }, [fetchItems])

  useEffect(() => {
    if (!user) return
    const channel = supabase
      .channel(`notifications:${user.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` },
        (payload) => {
          const n = payload.new as AppNotification
          setItems((prev) => [n, ...prev])
          toast(`${n.title} · ${n.body ?? ''}`.trim(), 'success')
          if (n.type === 'radar_new_spot' && onRadarHit) {
            const reportId = (n.data as { report_id?: string })?.report_id
            if (reportId) onRadarHit(reportId)
          }
        },
      )
      .subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [user, toast, onRadarHit])

  const markAllRead = useCallback(async () => {
    if (!user) return
    await supabase
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .is('read_at', null)
    void fetchItems()
  }, [user, fetchItems])

  return { notifications: items, unread: items.filter((n) => !n.read_at).length, markAllRead, refetch: fetchItems }
}
