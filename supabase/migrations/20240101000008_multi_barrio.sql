-- =====================================================================
-- Estacionar — 08. Varios barrios
--
-- Hasta ahora is_in_service_area() miraba una sola área (limit 1).
-- Ahora recorre TODAS las áreas activas: alcanza con estar dentro de
-- cualquiera de ellas.
--
-- Los polígonos están trazados sobre las avenidas límite de cada barrio
-- y se superponen a propósito en los bordes: un hueco entre dos barrios
-- crearía media cuadra donde la app deja de funcionar, mientras que una
-- superposición no causa ningún problema.
--
-- Se puede ejecutar varias veces sin problema.
-- =====================================================================

-- ----------------------------------------------------------- 1. función
create or replace function public.is_in_service_area(
  p_lat double precision, p_lng double precision
) returns boolean language plpgsql stable security definer set search_path = public as $$
declare
  rec record; poly jsonb; n int; i int; j int;
  xi double precision; yi double precision;
  xj double precision; yj double precision;
  inside boolean;
  hay_areas boolean := false;
begin
  for rec in select polygon from public.service_areas where is_active loop
    hay_areas := true;
    poly := rec.polygon;
    n := jsonb_array_length(poly);
    if n < 3 then continue; end if;

    inside := false;
    j := n - 1;
    for i in 0..n-1 loop
      xi := (poly -> i ->> 0)::double precision;  -- lng
      yi := (poly -> i ->> 1)::double precision;  -- lat
      xj := (poly -> j ->> 0)::double precision;
      yj := (poly -> j ->> 1)::double precision;
      if ((yi > p_lat) <> (yj > p_lat))
         and (p_lng < (xj - xi) * (p_lat - yi) / nullif(yj - yi, 0) + xi) then
        inside := not inside;
      end if;
      j := i;
    end loop;

    -- Con estar dentro de una sola alcanza.
    if inside then return true; end if;
  end loop;

  -- Sin áreas cargadas no se bloquea nada (mismo criterio que antes).
  if not hay_areas then return true; end if;
  return false;
end $$;

-- --------------------------------------------------- 2. mensaje de zona
-- Antes decía "únicamente en Palermo". Ahora nombra los barrios activos,
-- así el mensaje se actualiza solo cuando se prende o apaga uno.
create or replace function public.service_area_message()
returns text language sql stable security definer set search_path = public as $$
  select case
    when count(*) = 0 then 'Por ahora, Estacionar no tiene barrios habilitados.'
    when count(*) = 1 then 'Por ahora, Estacionar funciona únicamente en ' || min(name) || '.'
    else 'Por ahora, Estacionar funciona únicamente en ' ||
         array_to_string(array_agg(name order by name), ', ', '') || '.'
  end
  from public.service_areas where is_active;
$$;

grant execute on function public.service_area_message() to anon, authenticated;

-- ------------------------------------------- 3. usar el mensaje dinámico
-- Estas dos funciones son EXACTAMENTE las originales de la migración 03;
-- lo único que cambia es la línea del mensaje de fuera de zona, que ahora
-- nombra los barrios activos en lugar de decir "Palermo" fijo.

create or replace function public.create_parking_report(
  p_lat double precision,
  p_lng double precision,
  p_street text default null
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_status public.account_status;
  v_trust numeric;
  v_last timestamptz;
  v_hourly int;
  v_id uuid;
  v_street text := public.sanitize_text(p_street, 140);
begin
  if v_uid is null then
    raise exception 'Necesitás iniciar sesión para publicar un lugar.' using errcode = '42501';
  end if;

  select account_status, reliability into v_status, v_trust
    from public.profiles where id = v_uid for update;

  if not found then
    raise exception 'No encontramos tu perfil. Cerrá sesión y volvé a entrar.' using errcode = 'P0002';
  end if;
  if v_status <> 'active' then
    raise exception 'Tu cuenta está limitada y no puede publicar lugares.' using errcode = '42501';
  end if;
  if p_lat is null or p_lng is null then
    raise exception 'Elegí un punto en el mapa.' using errcode = '22023';
  end if;
  if not public.is_in_service_area(p_lat, p_lng) then
    raise exception '%', public.service_area_message() using errcode = 'P0001';
  end if;

  -- Rate limit: 1 reporte por minuto, 5 por hora.
  select max(pr.created_at) into v_last
    from public.parking_reports pr
    join public.report_authors ra on ra.report_id = pr.id
   where ra.user_id = v_uid;
  if v_last is not null and v_last > now() - interval '60 seconds' then
    raise exception 'Esperá un minuto antes de publicar otro lugar.' using errcode = 'P0001';
  end if;

  select count(*) into v_hourly
    from public.report_authors ra
   where ra.user_id = v_uid and ra.created_at > now() - interval '1 hour';
  if v_hourly >= 5 then
    raise exception 'Alcanzaste el límite de 5 reportes por hora.' using errcode = 'P0001';
  end if;

  -- Antiduplicado geográfico: 25 m.
  if exists (
    select 1 from public.parking_reports r
     where r.status = 'available' and r.expires_at > now()
       and r.lat between p_lat - 0.001 and p_lat + 0.001
       and r.lng between p_lng - 0.001 and p_lng + 0.001
       and public.distance_m(r.lat, r.lng, p_lat, p_lng) < 25
  ) then
    raise exception 'Ya hay un lugar libre reportado a menos de 25 metros.' using errcode = 'P0001';
  end if;

  insert into public.parking_reports (lat, lng, street_address, status, author_trust, expires_at)
  values (p_lat, p_lng, v_street, 'available', round(coalesce(v_trust, 0))::int, now() + interval '15 minutes')
  returning id into v_id;

  insert into public.report_authors (report_id, user_id) values (v_id, v_uid);

  insert into public.coin_transactions (user_id, amount, kind, status, report_id, description)
  values (v_uid, 2, 'report_created', 'pending', v_id, 'Reporte publicado (pendiente de confirmación)');

  update public.profiles
     set coins_pending = coins_pending + 2,
         reports_count = reports_count + 1
   where id = v_uid;

  perform public.log_action('report.create', 'parking_reports', v_id, jsonb_build_object('lat', p_lat, 'lng', p_lng));
  perform public.notify_radar_sessions(v_id, p_lat, p_lng, v_uid);

  return v_id;
end $$;

create or replace function public.activate_radar(
  p_lat double precision, p_lng double precision, p_radius int
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_coins int; v_acct public.account_status; v_id uuid;
  v_cost constant int := 50;
begin
  if v_uid is null then raise exception 'Necesitás iniciar sesión.' using errcode = '42501'; end if;
  if p_radius not in (300,500,800) then
    raise exception 'Elegí un radio de 300, 500 u 800 metros.' using errcode = '22023';
  end if;
  if not public.is_in_service_area(p_lat, p_lng) then
    raise exception '%', public.service_area_message() using errcode = 'P0001';
  end if;

  select coins_available, account_status into v_coins, v_acct
    from public.profiles where id = v_uid for update;
  if v_acct = 'suspended' then
    raise exception 'Tu cuenta está suspendida.' using errcode = '42501';
  end if;

  perform public.expire_radar_sessions();
  if exists (select 1 from public.radar_sessions
              where user_id = v_uid and status = 'active' and expires_at > now()) then
    raise exception 'Ya tenés un Radar activo.' using errcode = 'P0001';
  end if;
  if v_coins < v_cost then
    raise exception 'Te faltan ParkCoins para activar el Radar.' using errcode = 'P0001';
  end if;

  -- Débito y alta en la misma transacción: si algo falla, se revierte todo.
  update public.profiles set coins_available = coins_available - v_cost where id = v_uid;

  insert into public.radar_sessions (user_id, lat, lng, radius_m, coins_spent, expires_at)
  values (v_uid, p_lat, p_lng, p_radius, v_cost, now() + interval '30 minutes')
  returning id into v_id;

  insert into public.coin_transactions (user_id, amount, kind, status, radar_id, description)
  values (v_uid, -v_cost, 'radar_activation', 'confirmed', v_id, 'Radar activado por 30 minutos');

  perform public.log_action('radar.activate', 'radar_sessions', v_id, jsonb_build_object('radius', p_radius));
  return jsonb_build_object('id', v_id, 'expires_at', now() + interval '30 minutes');
end $$;

-- ------------------------------------------------ 4. los cinco barrios
insert into public.service_areas (name, polygon, center_lat, center_lng, default_zoom, is_active)
values
  ('Palermo',
   '[[-58.4440,-34.5995],[-58.4130,-34.6015],[-58.3960,-34.5870],[-58.3855,-34.5700],
     [-58.3940,-34.5520],[-58.4180,-34.5545],[-58.4335,-34.5720],[-58.4455,-34.5860]]'::jsonb,
   -34.5810, -58.4210, 14.0, true),

  ('Belgrano',
   '[[-58.4180,-34.5545],[-58.3940,-34.5520],[-58.4210,-34.5330],[-58.4480,-34.5390],
     [-58.4700,-34.5545],[-58.4620,-34.5680],[-58.4400,-34.5640]]'::jsonb,
   -34.5610, -58.4530, 14.0, true),

  ('Colegiales',
   '[[-58.4335,-34.5720],[-58.4180,-34.5545],[-58.4400,-34.5640],[-58.4620,-34.5680],
     [-58.4650,-34.5810],[-58.4470,-34.5800]]'::jsonb,
   -34.5745, -58.4480, 14.5, true),

  ('Villa Crespo',
   '[[-58.4440,-34.5995],[-58.4455,-34.5860],[-58.4470,-34.5800],[-58.4650,-34.5810],
     [-58.4700,-34.5940],[-58.4560,-34.6055]]'::jsonb,
   -34.5960, -58.4560, 14.5, true),

  ('Recoleta',
   '[[-58.4130,-34.6015],[-58.3960,-34.5870],[-58.3700,-34.5890],[-58.3690,-34.5985],
     [-58.3900,-34.6045],[-58.4090,-34.6060]]'::jsonb,
   -34.5930, -58.3900, 14.5, true)

on conflict (name) do update
  set polygon      = excluded.polygon,
      center_lat   = excluded.center_lat,
      center_lng   = excluded.center_lng,
      default_zoom = excluded.default_zoom,
      is_active    = true;

-- ------------------------------------------------------ 5. verificación
-- Debería devolver 5 barrios y todos los "dentro" en true, los "fuera" en false.
select
  (select count(*) from public.service_areas where is_active)         as barrios_activos,
  public.is_in_service_area(-34.5810, -58.4210)                       as plaza_italia,
  public.is_in_service_area(-34.5605, -58.4530)                       as barrancas_belgrano,
  public.is_in_service_area(-34.5745, -58.4530)                       as colegiales,
  public.is_in_service_area(-34.5960, -58.4360)                       as villa_crespo,
  public.is_in_service_area(-34.5875, -58.3930)                       as recoleta,
  public.is_in_service_area(-34.6037, -58.3816)                       as obelisco_fuera,
  public.is_in_service_area(-34.6345, -58.3630)                       as la_boca_fuera;
