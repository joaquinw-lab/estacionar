import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Crosshair, Plus, X, WifiOff } from 'lucide-react'
import { MapView, type MapViewHandle } from '@/components/map/MapView'
import { MapFilters, type MapFilter } from '@/components/map/MapFilters'
import { MapLegend } from '@/components/map/MapLegend'
import { SearchBar } from '@/components/map/SearchBar'
import { ReportSheet } from '@/components/reports/ReportSheet'
import { ReportDetail } from '@/components/reports/ReportDetail'
import { BusinessDetail } from '@/components/reports/BusinessDetail'
import { LocationPrompt } from '@/components/reports/LocationPrompt'
import { Spinner } from '@/components/ui/Spinner'
import { useReports } from '@/hooks/useReports'
import { useBusinesses } from '@/hooks/useBusinesses'
import { useServiceArea } from '@/hooks/useServiceArea'
import { useRadar } from '@/hooks/useRadar'
import { useNotifications } from '@/hooks/useNotifications'
import { useAuth } from '@/context/AuthContext'
import { useLocation } from '@/context/LocationContext'
import { useToast } from '@/context/ToastContext'
import { supabase } from '@/lib/supabase'
import { isInServiceArea, outOfAreaMessage } from '@/lib/geo'
import { OUT_OF_AREA_MESSAGE, PALERMO_CENTER } from '@/lib/constants'
import type { LatLng } from '@/lib/types'

export function MapPage() {
  const navigate = useNavigate()
  const mapRef = useRef<MapViewHandle>(null)
  const { user } = useAuth()
  const { toast } = useToast()
  const { areas, area } = useServiceArea()
  const { reports, loading: reportsLoading, error: reportsError, refetch } = useReports()
  const { businesses, loading: businessesLoading } = useBusinesses()
  const { radar } = useRadar()
  const {
    state: locationState, position, accuracy, promptVisible,
    openPrompt, dismissPrompt, requestPermission,
  } = useLocation()

  const [filter, setFilter] = useState<MapFilter>('all')
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null)
  const [selectedBusinessId, setSelectedBusinessId] = useState<string | null>(null)
  const [pickMode, setPickMode] = useState(false)
  const [pickPoint, setPickPoint] = useState<LatLng | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [myReportIds, setMyReportIds] = useState<Set<string>>(new Set())

  const onRadarHit = useCallback((reportId: string) => {
    window.setTimeout(() => mapRef.current?.highlight(reportId), 600)
  }, [])
  useNotifications(onRadarHit)

  const selectedReport = useMemo(
    () => reports.find((r) => r.id === selectedReportId) ?? null,
    [reports, selectedReportId],
  )
  const selectedBusiness = useMemo(
    () => businesses.find((b) => b.id === selectedBusinessId) ?? null,
    [businesses, selectedBusinessId],
  )

  // Para saber si un marcador es propio sin exponer autores: consultamos
  // report_authors, que por RLS solo devuelve nuestras propias filas.
  const loadMyReports = useCallback(async () => {
    if (!user) { setMyReportIds(new Set()); return }
    const { data } = await supabase.from('report_authors').select('report_id')
    setMyReportIds(new Set((data ?? []).map((r) => (r as { report_id: string }).report_id)))
  }, [user])

  useEffect(() => { void loadMyReports() }, [loadMyReports])

  const centerOnMe = () => {
    if (locationState !== 'granted' || !position) { openPrompt(); return }
    mapRef.current?.flyTo(position, 16)
  }

  const startReport = () => {
    if (!user) { navigate('/entrar', { state: { from: '/' } }); return }
    const start = position ?? mapRef.current?.getCenter() ?? PALERMO_CENTER
    if (!isInServiceArea(start, areas)) {
      toast(outOfAreaMessage(areas), 'error')
      return
    }
    setPickPoint(start)
    setPickMode(true)
    setSheetOpen(true)
    mapRef.current?.flyTo(start, 17)
  }

  const cancelReport = () => {
    setPickMode(false)
    setPickPoint(null)
    setSheetOpen(false)
  }

  const handlePick = (point: LatLng) => {
    if (!isInServiceArea(point, areas)) {
      toast(outOfAreaMessage(areas), 'error')
      return
    }
    setPickPoint(point)
  }

  const loading = reportsLoading || businessesLoading
  const emptyMap = !loading && reports.length === 0 && businesses.length === 0

  return (
    <div className="relative h-full">
      <MapView
        ref={mapRef}
        reports={reports}
        businesses={businesses}
        filter={filter}
        areas={areas}
        userPosition={position}
        userAccuracy={accuracy}
        pickMode={pickMode}
        pickPoint={pickPoint}
        radar={radar}
        onSelectReport={(id) => { if (!pickMode) setSelectedReportId(id) }}
        onSelectBusiness={(id) => { if (!pickMode) setSelectedBusinessId(id) }}
        onPick={handlePick}
      />

      {/* ---------------------------------------------------- controles */}
      <div className="absolute top-0 left-0 right-0 p-3 pt-safe space-y-2.5 pointer-events-none">
        <div className="max-w-md mx-auto md:mx-0 space-y-2.5 pointer-events-auto">
          <SearchBar onSelect={(point) => mapRef.current?.flyTo(point, 17)} />
          <MapFilters value={filter} onChange={setFilter} />
        </div>
      </div>

      {pickMode && (
        <div className="absolute top-[104px] left-0 right-0 px-3 pointer-events-none">
          <div className="max-w-md mx-auto md:mx-0 card px-3 py-2.5 flex items-center gap-2 pointer-events-auto animate-fade-in">
            <p className="text-sm text-ink flex-1">Tocá el mapa para mover el marcador.</p>
            <button onClick={cancelReport} className="btn-ghost h-8 !px-2 text-sm" aria-label="Cancelar reporte">
              <X size={15} /> Cancelar
            </button>
          </div>
        </div>
      )}

      <div className="absolute left-3 bottom-24 md:bottom-8 space-y-2 w-[168px]">
        <MapLegend />
      </div>

      <div className="absolute right-3 bottom-[136px] md:bottom-24 flex flex-col gap-2">
        <button
          onClick={centerOnMe}
          className="h-11 w-11 rounded-xl bg-surface shadow-card border border-hairline grid place-items-center text-ink hover:bg-canvas"
          aria-label="Centrar el mapa en mi ubicación"
        >
          <Crosshair size={19} className={locationState === 'granted' ? 'text-garage' : 'text-muted'} />
        </button>
      </div>

      {!pickMode && (
        <button
          onClick={startReport}
          className="absolute right-3 bottom-[76px] md:bottom-8 btn-primary shadow-fab h-12 pr-5"
        >
          <Plus size={19} /> Liberé un lugar
        </button>
      )}

      {/* ------------------------------------------------------ estados */}
      {loading && (
        <div className="absolute top-[104px] left-1/2 -translate-x-1/2 card px-3 py-2 flex items-center gap-2 text-sm text-muted">
          <Spinner size={14} /> Cargando el mapa…
        </div>
      )}

      {reportsError && (
        <div className="absolute top-[104px] left-3 right-3 md:max-w-md card border-danger/30 bg-danger/5 px-3 py-2.5 flex items-center gap-2">
          <WifiOff size={16} className="text-danger shrink-0" />
          <p className="text-sm text-ink flex-1">{reportsError}</p>
          <button onClick={() => void refetch()} className="text-sm font-semibold text-danger">Reintentar</button>
        </div>
      )}

      {emptyMap && !reportsError && (
        <div className="absolute bottom-40 md:bottom-24 left-3 right-3 md:max-w-sm card p-4 text-center">
          <p className="text-sm font-semibold text-ink">Todavía no hay lugares reportados</p>
          <p className="text-sm text-muted mt-1">
            Cuando alguien libere un lugar en Palermo, va a aparecer acá al instante.
          </p>
        </div>
      )}

      {/* -------------------------------------------------------- capas */}
      <LocationPrompt open={promptVisible} onAllow={requestPermission} onDismiss={dismissPrompt} />

      <ReportSheet
        open={sheetOpen}
        point={pickPoint}
        areas={areas}
        hasLocation={locationState === 'granted' && Boolean(position)}
        onClose={cancelReport}
        onCreated={() => { cancelReport(); void refetch(); void loadMyReports() }}
        onUseMyLocation={() => { if (position) { setPickPoint(position); mapRef.current?.flyTo(position, 17) } }}
      />

      {selectedReport && (
        <ReportDetail
          report={selectedReport}
          userPosition={position}
          isMine={myReportIds.has(selectedReport.id)}
          onClose={() => setSelectedReportId(null)}
          onChanged={() => { void refetch(); void loadMyReports() }}
          onNeedsAccount={() => navigate('/entrar', { state: { from: '/' } })}
        />
      )}

      {selectedBusiness && (
        <BusinessDetail
          business={selectedBusiness}
          userPosition={position}
          onClose={() => setSelectedBusinessId(null)}
          onNeedsAccount={() => navigate('/entrar', { state: { from: '/' } })}
        />
      )}
    </div>
  )
}
