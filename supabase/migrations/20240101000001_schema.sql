-- =====================================================================
-- Estacionar — 01. Extensiones, tipos y tablas
-- =====================================================================
create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------- tipos
do $$ begin
  create type public.report_status as enum ('available','occupied','expired','removed','disputed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.account_status as enum ('active','limited','suspended');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.coin_kind as enum
    ('report_created','report_confirmed','daily_bonus','radar_activation','radar_refund','admin_adjustment');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.coin_status as enum ('pending','confirmed','reverted');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.radar_status as enum ('active','expired','cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.admin_role as enum ('admin','moderator');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.flag_status as enum ('open','accepted','rejected');
exception when duplicate_object then null; end $$;

-- ------------------------------------------------------------- profiles
create table if not exists public.profiles (
  id               uuid primary key references auth.users(id) on delete cascade,
  display_name     text not null default 'Vecino de Palermo',
  avatar_url       text,
  level            int  not null default 1 check (level between 1 and 10),
  coins_available  int  not null default 0 check (coins_available >= 0),
  coins_pending    int  not null default 0 check (coins_pending >= 0),
  reports_count    int  not null default 0 check (reports_count >= 0),
  reports_confirmed int not null default 0 check (reports_confirmed >= 0),
  reliability      numeric(5,2) not null default 0 check (reliability between 0 and 100),
  account_status   public.account_status not null default 'active',
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint display_name_len check (char_length(display_name) between 2 and 40)
);
comment on table public.profiles is 'Perfil público-interno del usuario. El saldo solo lo mueven funciones SECURITY DEFINER.';

-- --------------------------------------------------------- admin_users
create table if not exists public.admin_users (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  role       public.admin_role not null default 'moderator',
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------- service_areas
-- Límites configurables del área operativa (por ahora, Palermo).
create table if not exists public.service_areas (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique,
  -- GeoJSON-like: [[lng,lat],[lng,lat],...] (anillo exterior, sin repetir el primero)
  polygon    jsonb not null,
  center_lat double precision not null,
  center_lng double precision not null,
  default_zoom numeric(4,2) not null default 14,
  is_active  boolean not null default true,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------ parking_reports
-- IMPORTANTE: esta tabla NO guarda ninguna identidad. El autor vive en
-- report_authors y quien confirma en report_confirmations (ambas privadas).
create table if not exists public.parking_reports (
  id                  uuid primary key default gen_random_uuid(),
  lat                 double precision not null check (lat between -90 and 90),
  lng                 double precision not null check (lng between -180 and 180),
  street_address      text,
  status              public.report_status not null default 'available',
  author_trust        int not null default 0 check (author_trust between 0 and 100),
  confirmations_count int not null default 0 check (confirmations_count >= 0),
  flags_count         int not null default 0 check (flags_count >= 0),
  created_at          timestamptz not null default now(),
  expires_at          timestamptz not null,
  occupied_at         timestamptz,
  removed_at          timestamptz,
  constraint street_len check (street_address is null or char_length(street_address) <= 140)
);

create table if not exists public.report_authors (
  report_id  uuid primary key references public.parking_reports(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.report_confirmations (
  id         uuid primary key default gen_random_uuid(),
  report_id  uuid not null references public.parking_reports(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (report_id, user_id)
);

create table if not exists public.report_flags (
  id          uuid primary key default gen_random_uuid(),
  report_id   uuid not null references public.parking_reports(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  reason      text not null check (char_length(reason) between 3 and 300),
  status      public.flag_status not null default 'open',
  resolved_by uuid references auth.users(id),
  resolved_at timestamptz,
  created_at  timestamptz not null default now(),
  unique (report_id, user_id)
);

-- --------------------------------------------------- parking_businesses
create table if not exists public.parking_businesses (
  id               uuid primary key default gen_random_uuid(),
  name             text not null check (char_length(name) between 2 and 140),
  address          text,
  lat              double precision not null,
  lng              double precision not null,
  phone            text,
  opening_hours    text,
  price_hour       numeric(10,2) check (price_hour is null or price_hour >= 0),
  price_stay       numeric(10,2) check (price_stay is null or price_stay >= 0),
  prices_verified  boolean not null default false,
  services         text[] not null default '{}',
  source           text not null default 'osm',      -- 'osm' | 'admin'
  source_ref       text,                              -- p.ej. 'node/123456'
  verified         boolean not null default false,
  is_active        boolean not null default true,
  notes            text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (source, source_ref)
);
comment on column public.parking_businesses.prices_verified is
  'Los precios solo se muestran si un admin los verificó. Nunca se inventan.';

create table if not exists public.business_corrections (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.parking_businesses(id) on delete cascade,
  user_id     uuid references auth.users(id) on delete set null,
  field       text not null check (field in ('nombre','direccion','telefono','horarios','precio','otro')),
  message     text not null check (char_length(message) between 3 and 500),
  status      public.flag_status not null default 'open',
  resolved_by uuid references auth.users(id),
  resolved_at timestamptz,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------- coin_transactions
create table if not exists public.coin_transactions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  amount      int  not null check (amount <> 0),
  kind        public.coin_kind not null,
  status      public.coin_status not null default 'confirmed',
  report_id   uuid references public.parking_reports(id) on delete set null,
  radar_id    uuid,
  description text not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
comment on table public.coin_transactions is 'Libro contable de ParkCoins. Todo movimiento de saldo deja asiento.';

-- ------------------------------------------------------ radar_sessions
create table if not exists public.radar_sessions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  lat         double precision not null,
  lng         double precision not null,
  radius_m    int not null check (radius_m in (300,500,800)),
  coins_spent int not null default 50,
  status      public.radar_status not null default 'active',
  started_at  timestamptz not null default now(),
  expires_at  timestamptz not null,
  hits_count  int not null default 0
);

-- ------------------------------------------------------- notifications
create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  type       text not null,
  title      text not null,
  body       text,
  data       jsonb not null default '{}'::jsonb,
  read_at    timestamptz,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------- audit_logs
create table if not exists public.audit_logs (
  id         uuid primary key default gen_random_uuid(),
  actor_id   uuid references auth.users(id) on delete set null,
  action     text not null,
  entity     text not null,
  entity_id  uuid,
  metadata   jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
