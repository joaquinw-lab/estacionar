-- =====================================================================
-- Estacionar — 03. Funciones seguras (toda escritura sensible pasa acá)
-- =====================================================================

-- --------------------------------------------------------- utilitarias
create or replace function public.is_admin(p_uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admin_users where user_id = p_uid);
$$;

create or replace function public.distance_m(
  lat1 double precision, lng1 double precision,
  lat2 double precision, lng2 double precision
) returns double precision language sql immutable parallel safe as $$
  select 6371000 * 2 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2) +
    cos(radians(lat1)) * cos(radians(lat2)) *
    power(sin(radians(lng2 - lng1) / 2), 2)
  ));
$$;

-- Punto dentro del polígono activo (ray casting). Si no hay área, permite todo.
create or replace function public.is_in_service_area(
  p_lat double precision, p_lng double precision
) returns boolean language plpgsql stable security definer set search_path = public as $$
declare
  poly jsonb; n int; i int; j int;
  xi double precision; yi double precision;
  xj double precision; yj double precision;
  inside boolean := false;
begin
  select polygon into poly from public.service_areas where is_active order by created_at limit 1;
  if poly is null then return true; end if;
  n := jsonb_array_length(poly);
  if n < 3 then return true; end if;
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
  return inside;
end $$;

-- Limpieza básica de texto libre (anti XSS / control chars / largo).
create or replace function public.sanitize_text(p_text text, p_max int default 300)
returns text language sql immutable as $$
  select nullif(
    left(
      btrim(regexp_replace(regexp_replace(coalesce(p_text,''), '[\u0000-\u001F\u007F]', ' ', 'g'), '[<>]', '', 'g')),
      p_max
    ),
  '');
$$;

create or replace function public.log_action(
  p_action text, p_entity text, p_entity_id uuid, p_metadata jsonb default '{}'::jsonb
) returns void language sql security definer set search_path = public as $$
  insert into public.audit_logs (actor_id, action, entity, entity_id, metadata)
  values (auth.uid(), p_action, p_entity, p_entity_id, coalesce(p_metadata, '{}'::jsonb));
$$;

create or replace function public.recalc_level(p_confirmed int)
returns int language sql immutable as $$
  select least(10, 1 + (p_confirmed / 5));
$$;

-- ------------------------------------------------ avisos de Radar
create or replace function public.notify_radar_sessions(
  p_report_id uuid, p_lat double precision, p_lng double precision, p_author uuid
) returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications (user_id, type, title, body, data)
  select rs.user_id,
         'radar_new_spot',
         'Nuevo lugar en tu Radar',
         coalesce((select street_address from public.parking_reports where id = p_report_id), 'Palermo'),
         jsonb_build_object('report_id', p_report_id, 'lat', p_lat, 'lng', p_lng, 'radar_id', rs.id)
  from public.radar_sessions rs
  where rs.status = 'active'
    and rs.expires_at > now()
    and rs.user_id <> p_author
    and public.distance_m(rs.lat, rs.lng, p_lat, p_lng) <= rs.radius_m;

  update public.radar_sessions rs
     set hits_count = hits_count + 1
   where rs.status = 'active'
     and rs.expires_at > now()
     and rs.user_id <> p_author
     and public.distance_m(rs.lat, rs.lng, p_lat, p_lng) <= rs.radius_m;
end $$;

-- =====================================================================
-- REPORTES
-- =====================================================================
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
    raise exception 'Por ahora, Estacionar funciona únicamente en Palermo.' using errcode = 'P0001';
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

-- --------------------------------------------------- marcar como ocupado
create or replace function public.confirm_report_occupied(p_report_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_author uuid;
  v_status public.report_status;
  v_expires timestamptz;
  v_acct public.account_status;
  v_bonus int := 0;
  v_prev_today int;
  v_confirmed int;
  v_total int;
begin
  if v_uid is null then
    raise exception 'Necesitás iniciar sesión para confirmar.' using errcode = '42501';
  end if;

  select account_status into v_acct from public.profiles where id = v_uid;
  if v_acct = 'suspended' then
    raise exception 'Tu cuenta está suspendida.' using errcode = '42501';
  end if;

  select status, expires_at into v_status, v_expires
    from public.parking_reports where id = p_report_id for update;
  if not found then
    raise exception 'Ese lugar ya no existe.' using errcode = 'P0002';
  end if;
  if v_status <> 'available' or v_expires <= now() then
    raise exception 'Ese lugar ya no está disponible.' using errcode = 'P0001';
  end if;

  select user_id into v_author from public.report_authors where report_id = p_report_id;
  if v_author = v_uid then
    raise exception 'No podés confirmar tu propio reporte.' using errcode = '42501';
  end if;

  begin
    insert into public.report_confirmations (report_id, user_id) values (p_report_id, v_uid);
  exception when unique_violation then
    raise exception 'Ya confirmaste este lugar.' using errcode = 'P0001';
  end;

  update public.parking_reports
     set status = 'occupied', occupied_at = now(), confirmations_count = confirmations_count + 1
   where id = p_report_id;

  -- Contabilidad del autor (atómica dentro de esta transacción)
  update public.coin_transactions
     set status = 'confirmed', description = 'Reporte confirmado por la comunidad'
   where report_id = p_report_id and kind = 'report_created' and status = 'pending';

  insert into public.coin_transactions (user_id, amount, kind, status, report_id, description)
  values (v_author, 8, 'report_confirmed', 'confirmed', p_report_id, 'Tu lugar fue ocupado por otra persona');

  select count(*) into v_prev_today
    from public.parking_reports pr
    join public.report_authors ra on ra.report_id = pr.id
   where ra.user_id = v_author
     and pr.status = 'occupied'
     and pr.id <> p_report_id
     and (pr.occupied_at at time zone 'America/Argentina/Buenos_Aires')::date
       = (now() at time zone 'America/Argentina/Buenos_Aires')::date;

  if v_prev_today = 0 then
    v_bonus := 5;
    insert into public.coin_transactions (user_id, amount, kind, status, report_id, description)
    values (v_author, 5, 'daily_bonus', 'confirmed', p_report_id, 'Primer reporte confirmado del día');
  end if;

  update public.profiles
     set coins_available   = coins_available + 2 + 8 + v_bonus,
         coins_pending     = greatest(0, coins_pending - 2),
         reports_confirmed = reports_confirmed + 1
   where id = v_author
  returning reports_confirmed into v_confirmed;

  update public.profiles
     set level = public.recalc_level(reports_confirmed),
         reliability = case when reports_count = 0 then 0
                            else round((reports_confirmed::numeric / reports_count) * 100, 2) end
   where id = v_author;

  perform public.log_action('report.confirm_occupied', 'parking_reports', p_report_id, jsonb_build_object('bonus', v_bonus));

  v_total := 10 + v_bonus;
  return jsonb_build_object('ok', true, 'author_reward', v_total);
end $$;

-- ------------------------------------------------- retirar propio reporte
create or replace function public.remove_own_report(p_report_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_author uuid; v_status public.report_status;
begin
  if v_uid is null then raise exception 'Necesitás iniciar sesión.' using errcode = '42501'; end if;
  select user_id into v_author from public.report_authors where report_id = p_report_id;
  if v_author is null or v_author <> v_uid then
    raise exception 'Solo podés retirar tus propios reportes.' using errcode = '42501';
  end if;
  select status into v_status from public.parking_reports where id = p_report_id for update;
  if v_status <> 'available' then
    raise exception 'Ese reporte ya no está activo.' using errcode = 'P0001';
  end if;

  update public.parking_reports set status = 'removed', removed_at = now() where id = p_report_id;

  update public.coin_transactions
     set status = 'reverted', description = 'Reporte retirado por su autor'
   where report_id = p_report_id and status = 'pending';

  update public.profiles set coins_pending = greatest(0, coins_pending - 2) where id = v_uid;

  perform public.log_action('report.remove', 'parking_reports', p_report_id, '{}'::jsonb);
end $$;

-- ---------------------------------------------------------- denunciar
create or replace function public.flag_report(p_report_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_reason text := public.sanitize_text(p_reason, 300);
begin
  if v_uid is null then raise exception 'Necesitás iniciar sesión para denunciar.' using errcode = '42501'; end if;
  if v_reason is null or char_length(v_reason) < 3 then
    raise exception 'Contanos brevemente qué está mal.' using errcode = '22023';
  end if;
  if exists (select 1 from public.report_authors where report_id = p_report_id and user_id = v_uid) then
    raise exception 'No podés denunciar tu propio reporte. Retiralo desde Actividad.' using errcode = '42501';
  end if;

  begin
    insert into public.report_flags (report_id, user_id, reason) values (p_report_id, v_uid, v_reason);
  exception when unique_violation then
    raise exception 'Ya enviaste una denuncia sobre este lugar.' using errcode = 'P0001';
  end;

  update public.parking_reports set flags_count = flags_count + 1 where id = p_report_id;
  update public.parking_reports set status = 'disputed'
   where id = p_report_id and flags_count >= 3 and status = 'available';

  perform public.log_action('report.flag', 'parking_reports', p_report_id, '{}'::jsonb);
end $$;

-- ----------------------------------------------------- vencimientos
create or replace function public.expire_stale_reports()
returns int language plpgsql security definer set search_path = public as $$
declare v_ids uuid[];
begin
  select array_agg(id) into v_ids
    from public.parking_reports
   where status in ('available','disputed') and expires_at <= now();

  if v_ids is null then return 0; end if;

  update public.parking_reports set status = 'expired' where id = any(v_ids);

  -- Las monedas pendientes de un reporte que nadie confirmó se anulan.
  with reverted as (
    update public.coin_transactions
       set status = 'reverted', description = 'El reporte venció sin confirmación'
     where report_id = any(v_ids) and status = 'pending'
     returning user_id, amount
  ), agg as (
    select user_id, sum(amount)::int as total from reverted group by user_id
  )
  update public.profiles p
     set coins_pending = greatest(0, p.coins_pending - agg.total)
    from agg
   where p.id = agg.user_id;

  return coalesce(array_length(v_ids, 1), 0);
end $$;

create or replace function public.expire_radar_sessions()
returns int language plpgsql security definer set search_path = public as $$
declare v_count int;
begin
  with done as (
    update public.radar_sessions set status = 'expired'
     where status = 'active' and expires_at <= now()
     returning id
  )
  select count(*) into v_count from done;
  return coalesce(v_count, 0);
end $$;

create or replace function public.run_maintenance()
returns jsonb language plpgsql security definer set search_path = public as $$
declare a int; b int;
begin
  a := public.expire_stale_reports();
  b := public.expire_radar_sessions();
  return jsonb_build_object('reports_expired', a, 'radars_expired', b, 'ran_at', now());
end $$;

-- =====================================================================
-- RADAR
-- =====================================================================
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
    raise exception 'Por ahora, Estacionar funciona únicamente en Palermo.' using errcode = 'P0001';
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

create or replace function public.cancel_radar(p_radar_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  update public.radar_sessions set status = 'cancelled'
   where id = p_radar_id and user_id = v_uid and status = 'active';
  if not found then raise exception 'No encontramos ese Radar activo.' using errcode = 'P0002'; end if;
  perform public.log_action('radar.cancel', 'radar_sessions', p_radar_id, '{}'::jsonb);
end $$;

-- =====================================================================
-- ESTACIONAMIENTOS: corrección de datos
-- =====================================================================
create or replace function public.report_business_issue(
  p_business_id uuid, p_field text, p_message text
) returns void language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_msg text := public.sanitize_text(p_message, 500);
begin
  if v_uid is null then raise exception 'Necesitás iniciar sesión.' using errcode = '42501'; end if;
  if v_msg is null then raise exception 'Contanos qué dato está mal.' using errcode = '22023'; end if;
  insert into public.business_corrections (business_id, user_id, field, message)
  values (p_business_id, v_uid, p_field, v_msg);
  perform public.log_action('business.correction', 'parking_businesses', p_business_id, '{}'::jsonb);
end $$;

-- =====================================================================
-- ADMINISTRACIÓN
-- =====================================================================
create or replace function public.admin_set_account_status(p_user_id uuid, p_status public.account_status, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'No tenés permisos.' using errcode = '42501'; end if;
  update public.profiles set account_status = p_status where id = p_user_id;
  perform public.log_action('admin.account_status', 'profiles', p_user_id,
    jsonb_build_object('status', p_status, 'reason', public.sanitize_text(p_reason, 300)));
end $$;

create or replace function public.admin_resolve_flag(p_flag_id uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_report uuid;
begin
  if not public.is_admin() then raise exception 'No tenés permisos.' using errcode = '42501'; end if;
  update public.report_flags
     set status = case when p_accept then 'accepted' else 'rejected' end::public.flag_status,
         resolved_by = auth.uid(), resolved_at = now()
   where id = p_flag_id returning report_id into v_report;

  if p_accept then
    update public.parking_reports set status = 'removed', removed_at = now()
     where id = v_report and status in ('available','disputed');
    with reverted as (
      update public.coin_transactions
         set status = 'reverted', description = 'Reporte dado de baja por moderación'
       where report_id = v_report and status = 'pending'
       returning user_id, amount
    ), agg as (
      select user_id, sum(amount)::int as total from reverted group by user_id
    )
    update public.profiles p
       set coins_pending = greatest(0, p.coins_pending - agg.total)
      from agg where p.id = agg.user_id;
  else
    update public.parking_reports set status = 'available'
     where id = v_report and status = 'disputed' and expires_at > now();
  end if;

  perform public.log_action('admin.resolve_flag', 'report_flags', p_flag_id, jsonb_build_object('accepted', p_accept));
end $$;

create or replace function public.admin_adjust_coins(p_user_id uuid, p_amount int, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'No tenés permisos.' using errcode = '42501'; end if;
  if p_amount = 0 then raise exception 'El ajuste no puede ser cero.' using errcode = '22023'; end if;
  update public.profiles set coins_available = greatest(0, coins_available + p_amount) where id = p_user_id;
  insert into public.coin_transactions (user_id, amount, kind, status, description)
  values (p_user_id, p_amount, 'admin_adjustment', 'confirmed', public.sanitize_text(p_reason, 200));
  perform public.log_action('admin.adjust_coins', 'profiles', p_user_id, jsonb_build_object('amount', p_amount));
end $$;

create or replace function public.admin_upsert_business(
  p_id uuid, p_name text, p_address text, p_lat double precision, p_lng double precision,
  p_phone text, p_opening_hours text, p_price_hour numeric, p_price_stay numeric,
  p_prices_verified boolean, p_services text[], p_verified boolean, p_is_active boolean
) returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not public.is_admin() then raise exception 'No tenés permisos.' using errcode = '42501'; end if;
  if p_id is null then
    insert into public.parking_businesses
      (name, address, lat, lng, phone, opening_hours, price_hour, price_stay,
       prices_verified, services, source, verified, is_active)
    values (public.sanitize_text(p_name,140), public.sanitize_text(p_address,200), p_lat, p_lng,
            public.sanitize_text(p_phone,40), public.sanitize_text(p_opening_hours,200),
            p_price_hour, p_price_stay, coalesce(p_prices_verified,false), coalesce(p_services,'{}'),
            'admin', coalesce(p_verified,false), coalesce(p_is_active,true))
    returning id into v_id;
  else
    update public.parking_businesses set
      name = public.sanitize_text(p_name,140), address = public.sanitize_text(p_address,200),
      lat = p_lat, lng = p_lng, phone = public.sanitize_text(p_phone,40),
      opening_hours = public.sanitize_text(p_opening_hours,200),
      price_hour = p_price_hour, price_stay = p_price_stay,
      prices_verified = coalesce(p_prices_verified,false), services = coalesce(p_services,'{}'),
      verified = coalesce(p_verified,false), is_active = coalesce(p_is_active,true)
    where id = p_id returning id into v_id;
  end if;
  perform public.log_action('admin.upsert_business', 'parking_businesses', v_id, '{}'::jsonb);
  return v_id;
end $$;

create or replace function public.admin_stats()
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'No tenés permisos.' using errcode = '42501'; end if;
  return jsonb_build_object(
    'users_total',        (select count(*) from public.profiles),
    'users_suspended',    (select count(*) from public.profiles where account_status <> 'active'),
    'reports_active',     (select count(*) from public.parking_reports where status='available' and expires_at > now()),
    'reports_today',      (select count(*) from public.parking_reports
                            where (created_at at time zone 'America/Argentina/Buenos_Aires')::date
                                = (now() at time zone 'America/Argentina/Buenos_Aires')::date),
    'reports_confirmed',  (select count(*) from public.parking_reports where status='occupied'),
    'flags_open',         (select count(*) from public.report_flags where status='open'),
    'corrections_open',   (select count(*) from public.business_corrections where status='open'),
    'businesses_total',   (select count(*) from public.parking_businesses where is_active),
    'businesses_pending', (select count(*) from public.parking_businesses where is_active and not verified),
    'radars_active',      (select count(*) from public.radar_sessions where status='active' and expires_at > now()),
    'coins_circulating',  (select coalesce(sum(coins_available),0) from public.profiles)
  );
end $$;
