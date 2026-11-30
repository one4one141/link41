-- Link41 Pages (Pro-only landing pages)
create table if not exists public.link41_pages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  slug text not null unique,
  title text not null,
  bio text not null default '',
  avatar_url text,
  theme text not null default 'midnight',
  blocks jsonb not null default '[]'::jsonb,
  published boolean not null default false,
  page_views bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint link41_pages_slug_format check (slug ~ '^[a-z0-9_-]{3,35}$'),
  constraint link41_pages_theme check (theme in ('midnight','light','ocean','sunset','forest','berry')),
  constraint link41_pages_blocks_array check (jsonb_typeof(blocks) = 'array')
);
create index if not exists link41_pages_user_updated_idx on public.link41_pages(user_id, updated_at desc);
create table if not exists public.link41_page_clicks (
  id bigint generated always as identity primary key,
  page_id uuid not null references public.link41_pages(id) on delete cascade,
  block_index integer not null,
  clicked_at timestamptz not null default now()
);
create index if not exists link41_page_clicks_page_time_idx on public.link41_page_clicks(page_id, clicked_at desc);
alter table public.link41_pages enable row level security;
alter table public.link41_page_clicks enable row level security;
revoke all on public.link41_pages from anon, authenticated;
revoke all on public.link41_page_clicks from anon, authenticated;
grant all on public.link41_pages to service_role;
grant all on public.link41_page_clicks to service_role;

revoke all on sequence public.link41_page_clicks_id_seq from anon, authenticated;
grant usage, select on sequence public.link41_page_clicks_id_seq to service_role;
