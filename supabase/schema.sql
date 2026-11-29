-- Link41 database schema. Run this in Supabase SQL Editor.
create extension if not exists pgcrypto;
create table if not exists public.link41_links (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  destination_url text not null,
  created_at timestamptz not null default now(),
  is_active boolean not null default true,
  click_count bigint not null default 0
);
create table if not exists public.link41_clicks (
  id bigint generated always as identity primary key,
  link_id uuid not null references public.link41_links(id) on delete cascade,
  clicked_at timestamptz not null default now(),
  referrer text,
  user_agent text
);
create index if not exists link41_clicks_link_id_idx on public.link41_clicks(link_id);
create index if not exists link41_clicks_clicked_at_idx on public.link41_clicks(clicked_at desc);
alter table public.link41_links enable row level security;
alter table public.link41_clicks enable row level security;
-- Intentionally no public table policies: all reads/writes go through the Edge Function.
create or replace function public.link41_increment_click(target_link_id uuid)
returns void language sql security definer set search_path = public as $$
  update public.link41_links set click_count = click_count + 1 where id = target_link_id;
$$;
revoke all on function public.link41_increment_click(uuid) from public, anon, authenticated;
grant execute on function public.link41_increment_click(uuid) to service_role;
