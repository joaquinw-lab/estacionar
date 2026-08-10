-- =====================================================================
-- Estacionar — 06. Realtime y tareas programadas
-- =====================================================================

-- ---------------------------------------------------------- Realtime
do $$ begin
  alter publication supabase_realtime add table public.parking_reports;
exception when duplicate_object then null; end $$;

do $$ begin
  alter publication supabase_realtime add table public.notifications;
exception when duplicate_object then null; end $$;

alter table public.parking_reports replica identity full;
alter table public.notifications  replica identity full;

-- ----------------------------------------------------------- pg_cron
-- Habilitá pg_cron desde Database > Extensions. Si tu plan no lo incluye,
-- usá la Edge Function `maintenance` (ver README > Tareas programadas).
-- El bloque no falla la migración si la extensión no está disponible.
do $$
begin
  create extension if not exists pg_cron;
exception when others then
  raise notice 'pg_cron no disponible: programá la Edge Function maintenance.';
end $$;

do $$
begin
  perform cron.unschedule('estacionar_maintenance');
exception when others then null;
end $$;

do $$
begin
  perform cron.schedule(
    'estacionar_maintenance',
    '* * * * *',                       -- cada minuto
    'select public.run_maintenance();'
  );
exception when others then
  raise notice 'No se pudo programar el cron. Usá la Edge Function maintenance.';
end $$;
