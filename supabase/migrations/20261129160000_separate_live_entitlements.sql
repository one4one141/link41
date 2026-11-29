alter table public.link41_profiles
  add column if not exists stripe_live_plan text not null default 'free'
    check (stripe_live_plan in ('free','pro')),
  add column if not exists stripe_live_subscription_status text not null default 'free',
  add column if not exists stripe_live_current_period_end timestamptz;
