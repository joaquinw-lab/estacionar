-- =====================================================================
-- Estacionar — 07. Área operativa: Palermo (CABA)
-- Polígono editable: cambialo desde el panel /admin o con un UPDATE.
-- Formato: [[lng, lat], ...] anillo exterior.
-- =====================================================================
insert into public.service_areas (name, polygon, center_lat, center_lng, default_zoom, is_active)
values (
  'Palermo',
  '[
     [-58.4440, -34.5995],
     [-58.4130, -34.6015],
     [-58.3960, -34.5870],
     [-58.3855, -34.5700],
     [-58.3940, -34.5520],
     [-58.4180, -34.5545],
     [-58.4335, -34.5720],
     [-58.4455, -34.5860]
   ]'::jsonb,
  -34.5810, -58.4210, 14.0, true
)
on conflict (name) do update
  set polygon = excluded.polygon,
      center_lat = excluded.center_lat,
      center_lng = excluded.center_lng,
      is_active = true;
