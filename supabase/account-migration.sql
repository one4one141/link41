-- Link41 Version 2: account ownership migration
-- Run this in Supabase SQL Editor BEFORE deploying the updated Edge Function.
-- Existing short links remain live. Their user_id stays NULL until assigned by an admin.

alter table public.link41_links
  add column if not exists user_id uuid references auth.users(id) on delete set null;

create index if not exists link41_links_user_id_created_at_idx
  on public.link41_links(user_id, created_at desc);

-- Keep direct table access private. Link41's Edge Function uses service_role
-- after verifying the signed-in user's access token.
alter table public.link41_links enable row level security;
alter table public.link41_clicks enable row level security;

-- Remove any accidental broad policies from earlier experiments.
drop policy if exists "Public can read links" on public.link41_links;
drop policy if exists "Anyone can create links" on public.link41_links;
drop policy if exists "Users can manage their own links" on public.link41_links;

create policy "Users can manage their own links"
  on public.link41_links
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- No client-side click-log access. Clicks are written by the Edge Function.
revoke all on table public.link41_links from anon;
revoke all on table public.link41_clicks from anon, authenticated;
grant select, insert, update, delete on table public.link41_links to service_role;
grant select, insert, update, delete on table public.link41_clicks to service_role;
grant usage, select on sequence public.link41_clicks_id_seq to service_role;
