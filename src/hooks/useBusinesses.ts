import { useCallback, useEffect, useState } from 'react'
import { supabase, readableError } from '@/lib/supabase'
import type { ParkingBusiness } from '@/lib/types'

export function useBusinesses() {
  const [businesses, setBusinesses] = useState<ParkingBusiness[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchBusinesses = useCallback(async () => {
    const { data, error: err } = await supabase
      .from('public_parking_businesses')
      .select('*')
      .order('name')
    if (err) setError(readableError(err))
    else { setError(null); setBusinesses((data ?? []) as ParkingBusiness[]) }
    setLoading(false)
  }, [])

  useEffect(() => { void fetchBusinesses() }, [fetchBusinesses])

  return { businesses, loading, error, refetch: fetchBusinesses }
}

/** "Lun-Vie 08:00-20:00" de OSM → abierto/cerrado aproximado. */
export function isOpenNow(openingHours: string | null): boolean | null {
  if (!openingHours) return null
  const oh = openingHours.trim().toLowerCase()
  if (oh === '24/7') return true
  return null // Cualquier otro formato requiere un parser de opening_hours: no adivinamos.
}
