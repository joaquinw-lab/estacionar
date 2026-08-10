import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode,
} from 'react'
import type { LatLng } from '@/lib/types'

export type LocationState = 'idle' | 'asking' | 'granted' | 'denied' | 'unavailable'

interface LocationContextValue {
  state: LocationState
  position: LatLng | null
  accuracy: number | null
  error: string | null
  promptVisible: boolean
  openPrompt: () => void
  dismissPrompt: () => void
  requestPermission: () => void
  stopWatching: () => void
}

const LocationContext = createContext<LocationContextValue | null>(null)
const CHOICE_KEY = 'estacionar.location.choice' // solo preferencia de UI, no datos

export function LocationProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<LocationState>('idle')
  const [position, setPosition] = useState<LatLng | null>(null)
  const [accuracy, setAccuracy] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [promptVisible, setPromptVisible] = useState(false)
  const watchId = useRef<number | null>(null)

  const startWatching = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setState('unavailable')
      setError('Tu navegador no permite compartir la ubicación.')
      return
    }
    watchId.current = navigator.geolocation.watchPosition(
      (pos) => {
        // La ubicación vive solo en memoria del navegador. No se envía a Supabase.
        setPosition({ lat: pos.coords.latitude, lng: pos.coords.longitude })
        setAccuracy(pos.coords.accuracy)
        setState('granted')
        setError(null)
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setState('denied')
          setError('No nos diste permiso de ubicación. Podés activarlo cuando quieras desde Perfil.')
        } else {
          setState('unavailable')
          setError('No pudimos obtener tu ubicación. Buscá la calle a mano.')
        }
      },
      { enableHighAccuracy: true, maximumAge: 15000, timeout: 12000 },
    )
  }, [])

  const requestPermission = useCallback(() => {
    setPromptVisible(false)
    setState('asking')
    try { localStorage.setItem(CHOICE_KEY, 'granted') } catch { /* modo privado */ }
    startWatching()
  }, [startWatching])

  const dismissPrompt = useCallback(() => {
    setPromptVisible(false)
    try { localStorage.setItem(CHOICE_KEY, 'later') } catch { /* modo privado */ }
  }, [])

  const openPrompt = useCallback(() => {
    if (state === 'granted') return
    setPromptVisible(true)
  }, [state])

  const stopWatching = useCallback(() => {
    if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current)
    watchId.current = null
    setPosition(null)
    setState('idle')
    try { localStorage.removeItem(CHOICE_KEY) } catch { /* noop */ }
  }, [])

  // Solo re-pedimos si el usuario ya había aceptado antes en este dispositivo.
  useEffect(() => {
    let choice: string | null = null
    try { choice = localStorage.getItem(CHOICE_KEY) } catch { /* noop */ }
    if (choice === 'granted') startWatching()
    return () => {
      if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current)
    }
  }, [startWatching])

  const value = useMemo<LocationContextValue>(
    () => ({
      state, position, accuracy, error, promptVisible,
      openPrompt, dismissPrompt, requestPermission, stopWatching,
    }),
    [state, position, accuracy, error, promptVisible, openPrompt, dismissPrompt, requestPermission, stopWatching],
  )

  return <LocationContext.Provider value={value}>{children}</LocationContext.Provider>
}

export function useLocation() {
  const ctx = useContext(LocationContext)
  if (!ctx) throw new Error('useLocation debe usarse dentro de LocationProvider')
  return ctx
}
