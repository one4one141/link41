-- Link41 growth release: click analytics and subscription-ready plans.
-- Safe to run more than once. Existing short URLs and click totals are preserved.

alter table public.link41_clicks
  add column if not exists country text,
  add column if not exists device_type text;

create index if not exists link41_clicks_country_idx on public.link41_clicks(country);
create index if not exists link41_clicks_device_type_idx on public.link41_clicks(device_type);

create table if not exists public.link41_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan text not null default 'free' check (plan in ('free','pro')),
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  subscription_status text not null default 'free',
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.link41_profiles enable row level security;
revoke all on table public.link41_profiles from anon, authenticated;
grant select, insert, update, delete on table public.link41_profiles to service_role;

-- Click records remain private; only the Edge Function reads analytics.
revoke all on table public.link41_clicks from anon, authenticated;
grant select, insert, update, delete on table public.link41_clicks to service_role;
