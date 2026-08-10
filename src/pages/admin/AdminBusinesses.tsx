import { useEffect, useState } from 'react'
import { Building2, Download, Plus, BadgeCheck, EyeOff, Eye } from 'lucide-react'
import { Spinner, SkeletonRow } from '@/components/ui/Spinner'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorNotice } from '@/components/ui/ErrorNotice'
import { supabase, readableError } from '@/lib/supabase'
import { useToast } from '@/context/ToastContext'
import { formatDateTime } from '@/lib/format'
import type { AdminBusiness } from '@/lib/types'

const EMPTY_FORM = {
  id: null as string | null,
  name: '', address: '', lat: '', lng: '', phone: '', opening_hours: '',
  price_hour: '', price_stay: '', prices_verified: false, services: '',
  verified: false, is_active: true,
}

export function AdminBusinesses() {
  const { toast } = useToast()
  const [items, setItems] = useState<AdminBusiness[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)
  const [form, setForm] = useState(EMPTY_FORM)
  const [formOpen, setFormOpen] = useState(false)
  const [saving, setSaving] = useState(false)

  const load = async () => {
    setLoading(true)
    const { data, error: err } = await supabase
      .from('parking_businesses')
      .select('*')
      .order('verified')
      .order('name')
      .limit(500)
    if (err) setError(readableError(err))
    else { setError(null); setItems((data ?? []) as AdminBusiness[]) }
    setLoading(false)
  }

  useEffect(() => { void load() }, [])

  const importOsm = async () => {
    setImporting(true)
    const { data: sessionData } = await supabase.auth.getSession()
    const token = sessionData.session?.access_token
    try {
      const res = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/import-osm-parkings`,
        { method: 'POST', headers: { Authorization: `Bearer ${token}` } },
      )
      const payload = await res.json()
      if (!res.ok) throw new Error(payload.error ?? 'No pudimos importar.')
      toast(payload.message, 'success')
      void load()
    } catch (e) {
      toast((e as Error).message, 'error')
    } finally {
      setImporting(false)
    }
  }

  const edit = (b: AdminBusiness) => {
    setForm({
      id: b.id, name: b.name, address: b.address ?? '', lat: String(b.lat), lng: String(b.lng),
      phone: b.phone ?? '', opening_hours: b.opening_hours ?? '',
      price_hour: b.price_hour != null ? String(b.price_hour) : '',
      price_stay: b.price_stay != null ? String(b.price_stay) : '',
      prices_verified: b.prices_verified, services: b.services.join(', '),
      verified: b.verified, is_active: b.is_active,
    })
    setFormOpen(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const save = async () => {
    setSaving(true)
    const { error: err } = await supabase.rpc('admin_upsert_business', {
      p_id: form.id,
      p_name: form.name,
      p_address: form.address || null,
      p_lat: Number(form.lat),
      p_lng: Number(form.lng),
      p_phone: form.phone || null,
      p_opening_hours: form.opening_hours || null,
      p_price_hour: form.price_hour ? Number(form.price_hour) : null,
      p_price_stay: form.price_stay ? Number(form.price_stay) : null,
      p_prices_verified: form.prices_verified,
      p_services: form.services ? form.services.split(',').map((s) => s.trim()).filter(Boolean) : [],
      p_verified: form.verified,
      p_is_active: form.is_active,
    })
    setSaving(false)
    if (err) { toast(readableError(err), 'error'); return }
    toast('Estacionamiento guardado.', 'success')
    setForm(EMPTY_FORM)
    setFormOpen(false)
    void load()
  }

  const quickToggle = async (b: AdminBusiness, field: 'verified' | 'is_active') => {
    const { error: err } = await supabase
      .from('parking_businesses')
      .update({ [field]: !b[field] })
      .eq('id', b.id)
    if (err) { toast(readableError(err), 'error'); return }
    void load()
  }

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <button className="btn-blue flex-1" onClick={importOsm} disabled={importing}>
          {importing ? <Spinner size={16} /> : <><Download size={16} /> Importar desde OpenStreetMap</>}
        </button>
        <button className="btn-secondary" onClick={() => { setForm(EMPTY_FORM); setFormOpen((v) => !v) }}>
          <Plus size={16} /> Nuevo
        </button>
      </div>
      <p className="hint px-1">
        La importación trae los estacionamientos con nombre de Palermo. Entran sin verificar y sin precios: los precios
        solo se muestran cuando los cargás y marcás como verificados.
      </p>

      {formOpen && (
        <div className="card p-4 space-y-3">
          <h2 className="font-semibold text-ink">{form.id ? 'Editar estacionamiento' : 'Nuevo estacionamiento'}</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Nombre" value={form.name} onChange={(v) => setForm({ ...form, name: v })} />
            <Field label="Dirección" value={form.address} onChange={(v) => setForm({ ...form, address: v })} />
            <Field label="Latitud" value={form.lat} onChange={(v) => setForm({ ...form, lat: v })} />
            <Field label="Longitud" value={form.lng} onChange={(v) => setForm({ ...form, lng: v })} />
            <Field label="Teléfono" value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} />
            <Field label="Horarios" value={form.opening_hours} onChange={(v) => setForm({ ...form, opening_hours: v })} />
            <Field label="Precio por hora (ARS)" value={form.price_hour} onChange={(v) => setForm({ ...form, price_hour: v })} />
            <Field label="Precio por estadía (ARS)" value={form.price_stay} onChange={(v) => setForm({ ...form, price_stay: v })} />
            <Field label="Servicios (separados por coma)" value={form.services} onChange={(v) => setForm({ ...form, services: v })} />
          </div>
          <div className="flex flex-wrap gap-4">
            <Check label="Precios verificados" checked={form.prices_verified} onChange={(v) => setForm({ ...form, prices_verified: v })} />
            <Check label="Datos verificados" checked={form.verified} onChange={(v) => setForm({ ...form, verified: v })} />
            <Check label="Visible en el mapa" checked={form.is_active} onChange={(v) => setForm({ ...form, is_active: v })} />
          </div>
          <div className="flex gap-2">
            <button className="btn-secondary flex-1" onClick={() => setFormOpen(false)}>Cancelar</button>
            <button
              className="btn-primary flex-1"
              onClick={save}
              disabled={saving || !form.name || !form.lat || !form.lng}
            >
              {saving ? <Spinner size={16} /> : 'Guardar'}
            </button>
          </div>
        </div>
      )}

      {loading && <><SkeletonRow /><SkeletonRow /></>}
      {error && <ErrorNotice message={error} onRetry={() => void load()} />}
      {!loading && items.length === 0 && (
        <div className="card">
          <EmptyState
            icon={Building2}
            title="Todavía no hay estacionamientos"
            description="Importalos desde OpenStreetMap o cargá uno a mano."
          />
        </div>
      )}

      {items.map((b) => (
        <div key={b.id} className="card p-4">
          <div className="flex items-start gap-2">
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-ink flex items-center gap-1.5">
                {b.name}
                {b.verified && <BadgeCheck size={15} className="text-garage" />}
              </p>
              <p className="text-xs text-muted">{b.address ?? 'Sin dirección'} · {b.source === 'osm' ? 'OSM' : 'manual'}</p>
              <p className="text-xs text-muted mt-0.5">Actualizado {formatDateTime(b.updated_at)}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 mt-3">
            <button className="chip h-8 text-xs" onClick={() => edit(b)}>Editar</button>
            <button className="chip h-8 text-xs" onClick={() => quickToggle(b, 'verified')}>
              <BadgeCheck size={14} /> {b.verified ? 'Quitar verificación' : 'Verificar'}
            </button>
            <button className="chip h-8 text-xs" onClick={() => quickToggle(b, 'is_active')}>
              {b.is_active ? <><EyeOff size={14} /> Ocultar</> : <><Eye size={14} /> Mostrar</>}
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const id = `f-${label.replace(/\s/g, '-').toLowerCase()}`
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <input id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm text-ink cursor-pointer">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 rounded border-hairline accent-[#19A974]"
      />
      {label}
    </label>
  )
}
