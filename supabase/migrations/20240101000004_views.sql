-- =====================================================================
-- Estacionar — 04. Vistas seguras
-- =====================================================================

-- Mapa público: nunca devuelve vencidos aunque el cron no haya corrido.
-- No expone ninguna identidad (la tabla base ya no la tiene).
create or replace view public.public_parking_reports as
select
  r.id,
  r.lat,
  r.lng,
  r.street_address,
  r.created_at,
  r.expires_at,
  r.author_trust,
  r.confirmations_count,
  greatest(0, floor(extract(epoch from (r.expires_at - now()))))::int as seconds_left,
  greatest(0, floor(extract(epoch from (now() - r.created_at))))::int as age_seconds
from public.parking_reports r
where r.status = 'available'
  and r.expires_at > now();

comment on view public.public_parking_reports is
  'Lugares libres vigentes. Sin autor, sin correo, sin identidad.';

-- Mis reportes (Actividad). La vista pertenece al owner, así que puede
-- leer report_authors; el filtro por auth.uid() es el control de acceso.
create or replace view public.my_parking_reports as
select
  r.id, r.lat, r.lng, r.street_address, r.status,
  r.created_at, r.expires_at, r.occupied_at, r.removed_at,
  r.confirmations_count,
  coalesce((
    select sum(ct.amount)::int from public.coin_transactions ct
     where ct.report_id = r.id and ct.status = 'confirmed'
  ), 0) as coins_earned,
  coalesce((
    select sum(ct.amount)::int from public.coin_transactions ct
     where ct.report_id = r.id and ct.status = 'pending'
  ), 0) as coins_pending
from public.parking_reports r
join public.report_authors ra on ra.report_id = r.id
where ra.user_id = auth.uid();

-- Estacionamientos visibles al público (sin notas internas).
create or replace view public.public_parking_businesses as
select
  b.id, b.name, b.address, b.lat, b.lng, b.phone, b.opening_hours,
  case when b.prices_verified then b.price_hour end as price_hour,
  case when b.prices_verified then b.price_stay end as price_stay,
  b.prices_verified, b.services, b.source, b.verified, b.updated_at
from public.parking_businesses b
where b.is_active;

-- Cola de moderación (solo admins; la función is_admin corta el acceso).
create or replace view public.admin_flag_queue as
select
  f.id, f.report_id, f.reason, f.status, f.created_at,
  r.street_address, r.status as report_status, r.lat, r.lng,
  f.user_id as reporter_id,
  ra.user_id as author_id
from public.report_flags f
join public.parking_reports r on r.id = f.report_id
left join public.report_authors ra on ra.report_id = f.report_id
where public.is_admin();

grant select on public.public_parking_reports    to anon, authenticated;
grant select on public.public_parking_businesses to anon, authenticated;
grant select on public.my_parking_reports        to authenticated;
grant select on public.admin_flag_queue          to authenticated;
