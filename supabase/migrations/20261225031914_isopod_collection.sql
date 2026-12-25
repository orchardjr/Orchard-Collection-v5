create table public.isopod_colonies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  species text not null check (length(trim(species)) > 0),
  morph text not null default '',
  status text not null default 'Active' check (status in ('Active', 'Monitoring', 'Archived')),
  source text not null default '',
  acquired_on date,
  enclosure text not null default '',
  substrate text not null default '',
  starting_count integer check (starting_count >= 0),
  target_temp numeric,
  target_humidity numeric check (target_humidity between 0 and 100),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id)
);

create table public.isopod_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  colony_id uuid not null,
  kind text not null check (kind in ('Feeding', 'Moisture check', 'Maintenance', 'Population count', 'Breeding', 'Observation')),
  occurred_at timestamptz not null,
  temperature numeric,
  humidity numeric check (humidity between 0 and 100),
  count integer check (count >= 0),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (user_id, colony_id) references public.isopod_colonies(user_id, id) on delete cascade,
  check ((kind = 'Population count' and count is not null) or (kind <> 'Population count' and count is null)),
  check (length(trim(notes)) > 0 or count is not null or temperature is not null or humidity is not null)
);

create index isopod_colonies_owner_status on public.isopod_colonies(user_id, status);
create index isopod_events_colony_date on public.isopod_events(user_id, colony_id, occurred_at desc);

alter table public.isopod_colonies enable row level security;
alter table public.isopod_events enable row level security;
revoke all on public.isopod_colonies, public.isopod_events from public, anon, authenticated;
-- Colonies are archived instead of deleted so their care history is retained.
grant select, insert, update on public.isopod_colonies to authenticated;
grant select, insert, update, delete on public.isopod_events to authenticated;

create policy isopod_colonies_owner on public.isopod_colonies
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy isopod_events_owner on public.isopod_events
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create trigger set_updated_at before update on public.isopod_colonies
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.isopod_events
  for each row execute function public.set_updated_at();

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.isopod_colonies, public.isopod_events;
  end if;
end $$;
