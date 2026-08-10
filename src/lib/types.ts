export type ReportStatus = 'available' | 'occupied' | 'expired' | 'removed' | 'disputed'
export type AccountStatus = 'active' | 'limited' | 'suspended'
export type CoinKind =
  | 'report_created' | 'report_confirmed' | 'daily_bonus'
  | 'radar_activation' | 'radar_refund' | 'admin_adjustment'
export type CoinStatus = 'pending' | 'confirmed' | 'reverted'
export type RadarStatus = 'active' | 'expired' | 'cancelled'
export type FlagStatus = 'open' | 'accepted' | 'rejected'

export interface Profile {
  id: string
  display_name: string
  avatar_url: string | null
  level: number
  coins_available: number
  coins_pending: number
  reports_count: number
  reports_confirmed: number
  reliability: number
  account_status: AccountStatus
  created_at: string
  updated_at: string
}

/** Fila de public_parking_reports: sin autor, sin identidad. */
export interface PublicReport {
  id: string
  lat: number
  lng: number
  street_address: string | null
  created_at: string
  expires_at: string
  author_trust: number
  confirmations_count: number
  seconds_left: number
  age_seconds: number
}

export interface MyReport {
  id: string
  lat: number
  lng: number
  street_address: string | null
  status: ReportStatus
  created_at: string
  expires_at: string
  occupied_at: string | null
  removed_at: string | null
  confirmations_count: number
  coins_earned: number
  coins_pending: number
}

export interface ParkingBusiness {
  id: string
  name: string
  address: string | null
  lat: number
  lng: number
  phone: string | null
  opening_hours: string | null
  price_hour: number | null
  price_stay: number | null
  prices_verified: boolean
  services: string[]
  source: string
  verified: boolean
  updated_at: string
}

export interface AdminBusiness extends ParkingBusiness {
  is_active: boolean
  source_ref: string | null
  notes: string | null
}

export interface CoinTransaction {
  id: string
  user_id: string
  amount: number
  kind: CoinKind
  status: CoinStatus
  report_id: string | null
  radar_id: string | null
  description: string
  created_at: string
}

export interface RadarSession {
  id: string
  user_id: string
  lat: number
  lng: number
  radius_m: number
  coins_spent: number
  status: RadarStatus
  started_at: string
  expires_at: string
  hits_count: number
}

export interface AppNotification {
  id: string
  user_id: string
  type: string
  title: string
  body: string | null
  data: Record<string, unknown>
  read_at: string | null
  created_at: string
}

export interface ServiceArea {
  id: string
  name: string
  polygon: [number, number][]
  center_lat: number
  center_lng: number
  default_zoom: number
  is_active: boolean
}

export interface AdminStats {
  users_total: number
  users_suspended: number
  reports_active: number
  reports_today: number
  reports_confirmed: number
  flags_open: number
  corrections_open: number
  businesses_total: number
  businesses_pending: number
  radars_active: number
  coins_circulating: number
}

export interface LatLng { lat: number; lng: number }
