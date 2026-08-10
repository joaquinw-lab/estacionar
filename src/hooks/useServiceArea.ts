import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import type { ServiceArea } from '@/lib/types'

let cache: ServiceArea[] | null = null

/**
 * Trae TODAS las áreas activas (un barrio por fila).
 * `area` es la primera y se usa para centrar el mapa al abrir;
 * `areas` es la lista completa, que se usa para validar y para dibujar.
 */
export function useServiceArea() {
  const [areas, setAreas] = useState<ServiceArea[]>(cache ?? [])
  const [loading, setLoading] = useState(!cache)

  useEffect(() => {
    if (cache) return
    let alive = true
    supabase
      .from('service_areas')
      .select('*')
      .eq('is_active', true)
      .order('created_at')
      .then(({ data }) => {
        if (!alive) return
        if (data) {
          cache = data as ServiceArea[]
          setAreas(cache)
        }
        setLoading(false)
      })
    return () => { alive = false }
  }, [])

  return { areas, area: areas[0] ?? null, loading }
}
