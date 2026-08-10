-- =====================================================================
-- Estacionar — 05. Row Level Security
-- Regla general: el cliente LEE; solo las funciones SECURITY DEFINER
-- ESCRIBEN sobre reportes, monedas, radar y moderación.
-- =====================================================================
alter table public.profiles             enable row level security;
alter table public.admin_users          enable row level security;
alter table public.service_areas        enable row level security;
alter table public.parking_reports      enable row level security;
alter table public.report_authors       enable row level security;
alter table public.report_confirmations enable row level security;
alter table public.report_flags         enable row level security;
alter table public.parking_businesses   enable row level security;
alter table public.business_corrections enable row level security;
alter table public.coin_transactions    enable row level security;
alter table public.radar_sessions       enable row level security;
alter table public.notifications        enable row level security;
alter table public.audit_logs           enable row level security;

-- ------------------------------------------------------------ profiles
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin());

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
-- (el trigger guard_profile_update bloquea saldo, nivel y estado)

-- --------------------------------------------------------- admin_users
drop policy if exists admins_select on public.admin_users;
create policy admins_select on public.admin_users
  for select to authenticated using (user_id = auth.uid() or public.is_admin());

-- ------------------------------------------------------- service_areas
drop policy if exists areas_select_all on public.service_areas;
create policy areas_select_all on public.service_areas
  for select to anon, authenticated using (true);

drop policy if exists areas_admin_write on public.service_areas;
create policy areas_admin_write on public.service_areas
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ----------------------------------------------------- parking_reports
-- Lectura pública: la tabla no contiene identidad y Realtime necesita
-- poder evaluar la política para entregar los eventos a anónimos.
drop policy if exists reports_select_public on public.parking_reports;
create policy reports_select_public on public.parking_reports
  for select to anon, authenticated using (true);
-- Sin políticas de insert/update/delete: solo las RPC pueden escribir.

-- ------------------------------------------------------ report_authors
drop policy if exists authors_select_own on public.report_authors;
create policy authors_select_own on public.report_authors
  for select to authenticated using (user_id = auth.uid() or public.is_admin());

-- ------------------------------------------------ report_confirmations
drop policy if exists confirmations_select_own on public.report_confirmations;
create policy confirmations_select_own on public.report_confirmations
  for select to authenticated using (user_id = auth.uid() or public.is_admin());

-- -------------------------------------------------------- report_flags
drop policy if exists flags_select_own on public.report_flags;
create policy flags_select_own on public.report_flags
  for select to authenticated using (user_id = auth.uid() or public.is_admin());

-- -------------------------------------------------- parking_businesses
drop policy if exists businesses_select_active on public.parking_businesses;
create policy businesses_select_active on public.parking_businesses
  for select to anon, authenticated using (is_active or public.is_admin());

drop policy if exists businesses_admin_write on public.parking_businesses;
create policy businesses_admin_write on public.parking_businesses
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ------------------------------------------------- business_corrections
drop policy if exists corrections_select on public.business_corrections;
create policy corrections_select on public.business_corrections
  for select to authenticated using (user_id = auth.uid() or public.is_admin());

drop policy if exists corrections_admin_update on public.business_corrections;
create policy corrections_admin_update on public.business_corrections
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- --------------------------------------------------- coin_transactions
drop policy if exists coins_select_own on public.coin_transactions;
create policy coins_select_own on public.coin_transactions
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
-- Nadie escribe desde el cliente. Nunca.

-- ------------------------------------------------------ radar_sessions
drop policy if exists radar_select_own on public.radar_sessions;
create policy radar_select_own on public.radar_sessions
  for select to authenticated using (user_id = auth.uid() or public.is_admin());

-- ------------------------------------------------------- notifications
drop policy if exists notifications_select_own on public.notifications;
create policy notifications_select_own on public.notifications
  for select to authenticated using (user_id = auth.uid());

drop policy if exists notifications_update_own on public.notifications;
create policy notifications_update_own on public.notifications
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------- audit_logs
drop policy if exists audit_admin_select on public.audit_logs;
create policy audit_admin_select on public.audit_logs
  for select to authenticated using (public.is_admin());

-- ============================================================ GRANTS
revoke all on public.parking_reports      from anon, authenticated;
revoke all on public.report_authors       from anon, authenticated;
revoke all on public.report_confirmations from anon, authenticated;
revoke all on public.coin_transactions    from anon, authenticated;
revoke all on public.profiles             from anon, authenticated;
revoke all on public.radar_sessions       from anon, authenticated;

grant select on public.parking_reports      to anon, authenticated;
grant select on public.service_areas        to anon, authenticated;
grant select on public.parking_businesses   to anon, authenticated;
grant select on public.report_authors       to authenticated;
grant select on public.report_confirmations to authenticated;
grant select on public.report_flags         to authenticated;
grant select on public.coin_transactions    to authenticated;
grant select on public.radar_sessions       to authenticated;
grant select on public.business_corrections to authenticated;
grant select on public.admin_users          to authenticated;
grant select on public.audit_logs           to authenticated;
grant select, update on public.notifications to authenticated;
grant select, update on public.profiles     to authenticated;
grant update on public.parking_businesses, public.business_corrections to authenticated;
grant insert, delete on public.parking_businesses to authenticated;

-- Ejecución de RPC
revoke execute on function public.expire_stale_reports()  from anon, authenticated;
revoke execute on function public.expire_radar_sessions() from anon, authenticated;
revoke execute on function public.run_maintenance()       from anon, authenticated;
revoke execute on function public.notify_radar_sessions(uuid, double precision, double precision, uuid) from anon, authenticated;
revoke execute on function public.log_action(text, text, uuid, jsonb) from anon, authenticated;

grant execute on function public.create_parking_report(double precision, double precision, text) to authenticated;
grant execute on function public.confirm_report_occupied(uuid) to authenticated;
grant execute on function public.remove_own_report(uuid) to authenticated;
grant execute on function public.flag_report(uuid, text) to authenticated;
grant execute on function public.activate_radar(double precision, double precision, int) to authenticated;
grant execute on function public.cancel_radar(uuid) to authenticated;
grant execute on function public.report_business_issue(uuid, text, text) to authenticated;
grant execute on function public.is_admin(uuid) to authenticated;
grant execute on function public.is_in_service_area(double precision, double precision) to anon, authenticated;
grant execute on function public.distance_m(double precision, double precision, double precision, double precision) to anon, authenticated;
grant execute on function public.admin_set_account_status(uuid, public.account_status, text) to authenticated;
grant execute on function public.admin_resolve_flag(uuid, boolean) to authenticated;
grant execute on function public.admin_adjust_coins(uuid, int, text) to authenticated;
grant execute on function public.admin_upsert_business(uuid, text, text, double precision, double precision, text, text, numeric, numeric, boolean, text[], boolean, boolean) to authenticated;
grant execute on function public.admin_stats() to authenticated;
