-- Link41 Pro link scheduling. Safe to run more than once.
alter table public.link41_links
  add column if not exists active_from timestamptz,
  add column if not exists expires_at timestamptz;

create index if not exists link41_links_active_from_idx on public.link41_links(active_from);
create index if not exists link41_links_expires_at_idx on public.link41_links(expires_at);
