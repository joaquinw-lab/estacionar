import { TIMEZONE } from './constants'

const dateFmt = new Intl.DateTimeFormat('es-AR', {
  timeZone: TIMEZONE, day: '2-digit', month: '2-digit', year: 'numeric',
})
const timeFmt = new Intl.DateTimeFormat('es-AR', {
  timeZone: TIMEZONE, hour: '2-digit', minute: '2-digit', hour12: false,
})
const longFmt = new Intl.DateTimeFormat('es-AR', {
  timeZone: TIMEZONE, day: 'numeric', month: 'long', year: 'numeric',
})

export const formatDate = (iso: string) => dateFmt.format(new Date(iso))
export const formatTime = (iso: string) => timeFmt.format(new Date(iso))
export const formatDateTime = (iso: string) => `${dateFmt.format(new Date(iso))}, ${timeFmt.format(new Date(iso))}`
export const formatLongDate = (iso: string) => longFmt.format(new Date(iso))

/** "Recién reportado" / "Hace 8 min" / "Por vencer" */
export function reportAgeLabel(ageSeconds: number, secondsLeft: number): string {
  if (secondsLeft <= 0) return 'Vencido'
  if (secondsLeft <= 120) return 'Por vencer'
  if (ageSeconds < 60) return 'Recién reportado'
  const min = Math.floor(ageSeconds / 60)
  return `Hace ${min} min`
}

/** 0–5 / 5–10 / 10–15 minutos de vida */
export function ageBucket(ageSeconds: number): 'fresh' | 'mid' | 'old' {
  if (ageSeconds < 300) return 'fresh'
  if (ageSeconds < 600) return 'mid'
  return 'old'
}

export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters / 10) * 10} m`
  return `${(meters / 1000).toLocaleString('es-AR', { maximumFractionDigits: 1 })} km`
}

export function formatCountdown(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  const m = Math.floor(s / 60)
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

export function formatCoins(n: number): string {
  return n.toLocaleString('es-AR')
}

export function formatMoney(n: number | null): string | null {
  if (n == null) return null
  return n.toLocaleString('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 })
}

export function trustLabel(trust: number): { label: string; tone: 'high' | 'mid' | 'low' } {
  if (trust >= 70) return { label: 'Confianza alta', tone: 'high' }
  if (trust >= 35) return { label: 'Confianza media', tone: 'mid' }
  return { label: 'Confianza en construcción', tone: 'low' }
}
