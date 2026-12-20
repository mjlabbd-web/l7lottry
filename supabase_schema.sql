-- =====================================================================
-- LOTTERY7 (L7) Supabase Schema — Real-Time Admin & User Panel Sync
-- Paste this into your Supabase SQL Editor and click RUN.
-- =====================================================================

-- 1. Key-value platform state (site settings, banners, WinGo overrides, admin claim hash)
create table if not exists public.l7_platform_state (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 2. Registered Users
create table if not exists public.l7_users (
  id text primary key,
  username text not null,
  phone text unique not null,
  password_hash text not null,
  vip_level integer not null default 1,
  exp integer not null default 0,
  invite_code text unique not null,
  referred_by text,
  balance numeric(14,2) not null default 0,
  total_deposit numeric(14,2) not null default 0,
  total_withdraw numeric(14,2) not null default 0,
  has_deposited boolean not null default false,
  is_banned boolean not null default false,
  ban_reason text,
  last_login_at timestamptz,
  created_at timestamptz not null default now()
);

-- 3. Transactions (Deposits, Withdrawals, Bets, Wins, Bonuses, Admin adjustments)
create table if not exists public.l7_transactions (
  id text primary key,
  user_id text not null references public.l7_users(id) on delete cascade,
  type text not null,
  method text not null,
  channel text,
  amount numeric(14,2) not null default 0,
  received_amount numeric(14,2),
  status text not null default 'Completed',
  note text,
  remark text,
  created_at timestamptz not null default now()
);

-- 4. WinGo Bets
create table if not exists public.l7_bets (
  id text primary key,
  user_id text not null references public.l7_users(id) on delete cascade,
  mode text not null,
  period text not null,
  selection text not null,
  multiplier integer not null default 1,
  amount numeric(14,2) not null default 0,
  status text not null default 'Pending',
  payout numeric(14,2) not null default 0,
  created_at timestamptz not null default now()
);

-- 5. WinGo Authoritative Results (every user sees the exact same result)
create table if not exists public.l7_wingo_results (
  period text not null,
  mode text not null,
  number integer not null check (number between 0 and 9),
  size text not null,
  colors jsonb not null,
  is_manipulated boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (mode, period)
);

-- Enable Row Level Security (server uses SERVICE_ROLE_KEY; public reads only safe state)
alter table public.l7_platform_state enable row level security;
alter table public.l7_users enable row level security;
alter table public.l7_transactions enable row level security;
alter table public.l7_bets enable row level security;
alter table public.l7_wingo_results enable row level security;

-- Public read access ONLY for safe non-sensitive broadcast keys & draw results
drop policy if exists "l7_public_site_read" on public.l7_platform_state;
create policy "l7_public_site_read" on public.l7_platform_state
  for select using (key in ('site_settings', 'admin_tick'));

drop policy if exists "l7_public_results_read" on public.l7_wingo_results;
create policy "l7_public_results_read" on public.l7_wingo_results
  for select using (true);

-- Enable Supabase Realtime publication for live sync
do $$
begin
  alter publication supabase_realtime add table public.l7_platform_state;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.l7_wingo_results;
exception when duplicate_object then null;
end $$;
