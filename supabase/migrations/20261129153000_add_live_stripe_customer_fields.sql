alter table public.link41_profiles
  add column if not exists stripe_live_customer_id text unique,
  add column if not exists stripe_live_subscription_id text unique;
