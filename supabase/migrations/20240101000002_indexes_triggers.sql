-- =====================================================================
-- Estacionar — 02. Índices y triggers
-- =====================================================================

-- Índices geográficos "pobres" pero suficientes sin PostGIS: filtramos por
-- bounding box con btree y refinamos con distance_m() en la función.
create index if not exists idx_reports_status_expires on public.parking_reports (status, expires_at desc);
create index if not exists idx_reports_latlng         on public.parking_reports (lat, lng);
create index if not exists idx_reports_created        on public.parking_reports (created_at desc);
create index if not exists idx_reports_active_partial on public.parking_reports (expires_at)
  where status = 'available';

create index if not exists idx_report_authors_user    on public.report_authors (user_id, created_at desc);
create index if not exists idx_report_confirm_user    on public.report_confirmations (user_id, created_at desc);
create index if not exists idx_report_flags_status    on public.report_flags (status, created_at desc);

create index if not exists idx_business_active        on public.parking_businesses (is_active, verified);
create index if not exists idx_business_latlng        on public.parking_businesses (lat, lng);

create index if not exists idx_coins_user             on public.coin_transactions (user_id, created_at desc);
create index if not exists idx_coins_report           on public.coin_transactions (report_id);

create index if not exists idx_radar_user_status      on public.radar_sessions (user_id, status);
create index if not exists idx_radar_active           on public.radar_sessions (expires_at) where status = 'active';

create index if not exists idx_notifications_user     on public.notifications (user_id, created_at desc);
create index if not exists idx_audit_created          on public.audit_logs (created_at desc);
create index if not exists idx_audit_actor            on public.audit_logs (actor_id, created_at desc);

-- --------------------------------------------------------- updated_at
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists trg_profiles_touch on public.profiles;
create trigger trg_profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

drop trigger if exists trg_business_touch on public.parking_businesses;
create trigger trg_business_touch before update on public.parking_businesses
  for each row execute function public.touch_updated_at();

drop trigger if exists trg_coins_touch on public.coin_transactions;
create trigger trg_coins_touch before update on public.coin_transactions
  for each row execute function public.touch_updated_at();

-- ------------------------------------------- alta automática de perfil
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data->>'display_name'), ''),
      split_part(new.email, '@', 1)
    )
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------------ candado: el cliente no puede tocar saldo ni estado
create or replace function public.guard_profile_update()
returns trigger language plpgsql as $$
begin
  if current_user in ('postgres','supabase_admin','service_role') then
    return new;
  end if;
  if new.coins_available  is distinct from old.coins_available
  or new.coins_pending    is distinct from old.coins_pending
  or new.reports_count    is distinct from old.reports_count
  or new.reports_confirmed is distinct from old.reports_confirmed
  or new.reliability      is distinct from old.reliability
  or new.level            is distinct from old.level
  or new.account_status   is distinct from old.account_status
  or new.id               is distinct from old.id
  or new.created_at       is distinct from old.created_at then
    raise exception 'Estos campos del perfil solo los modifica el servidor.'
      using errcode = '42501';
  end if;
  return new;
end $$;

drop trigger if exists trg_profiles_guard on public.profiles;
create trigger trg_profiles_guard before update on public.profiles
  for each row execute function public.guard_profile_update();
