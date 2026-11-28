-- Auxesis Fresh Produce: batch journey events and farm input records.
-- Run this once in the Supabase dashboard: SQL Editor > New query > paste > Run.
-- It is safe to run more than once. Run it AFTER 002 and 004, and BEFORE putting the new site online.
--
-- Who can write: Auxesis staff, and farmers for the batches on their own farm(s).
-- What the public sees: the journey events (step, date, place, note) and, for farm inputs, only
-- the type and date. Product names, safe-harvest dates and notes on inputs stay private.

-- ---------------------------------------------------------------
-- 1. Types
-- ---------------------------------------------------------------
do $$ begin
  create type public.journey_event_type as enum (
    'collected', 'weighed', 'graded', 'packed', 'loaded', 'delivered'
  );
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.farm_input_type as enum ('spray', 'fertiliser', 'irrigation', 'other');
exception when duplicate_object then null;
end $$;

-- ---------------------------------------------------------------
-- 2. Tables (private: no public access to the tables themselves)
-- ---------------------------------------------------------------
create table if not exists public.batch_journey_events (
  id          uuid primary key default gen_random_uuid(),
  batch_id    uuid not null references public.production_batches (id) on delete cascade,
  event_type  public.journey_event_type not null,
  occurred_on date not null,
  location    text check (location is null or char_length(location) <= 120),
  note        text check (note is null or char_length(note) <= 300),
  recorded_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now()
);
create index if not exists batch_journey_events_batch_idx
  on public.batch_journey_events (batch_id, occurred_on);

create table if not exists public.farm_inputs (
  id              uuid primary key default gen_random_uuid(),
  batch_id        uuid not null references public.production_batches (id) on delete cascade,
  input_type      public.farm_input_type not null,
  applied_on      date not null,
  product         text check (product is null or char_length(product) <= 120),
  safe_harvest_on date,
  note            text check (note is null or char_length(note) <= 300),
  recorded_by     uuid references auth.users (id) on delete set null default auth.uid(),
  created_at      timestamptz not null default now(),
  check (safe_harvest_on is null or safe_harvest_on >= applied_on)
);
create index if not exists farm_inputs_batch_idx on public.farm_inputs (batch_id, applied_on);

alter table public.batch_journey_events enable row level security;
alter table public.farm_inputs enable row level security;

-- ---------------------------------------------------------------
-- 3. Who may read and write them: staff, and farmers for their own farm(s).
-- ---------------------------------------------------------------
drop policy if exists "Staff and farm members manage journey events" on public.batch_journey_events;
create policy "Staff and farm members manage journey events"
  on public.batch_journey_events for all to authenticated
  using (exists (
    select 1 from public.production_batches b
    where b.id = batch_id and (public.is_staff() or b.farm_id in (select public.my_farm_ids()))
  ))
  with check (exists (
    select 1 from public.production_batches b
    where b.id = batch_id and (public.is_staff() or b.farm_id in (select public.my_farm_ids()))
  ));

drop policy if exists "Staff and farm members manage farm inputs" on public.farm_inputs;
create policy "Staff and farm members manage farm inputs"
  on public.farm_inputs for all to authenticated
  using (exists (
    select 1 from public.production_batches b
    where b.id = batch_id and (public.is_staff() or b.farm_id in (select public.my_farm_ids()))
  ))
  with check (exists (
    select 1 from public.production_batches b
    where b.id = batch_id and (public.is_staff() or b.farm_id in (select public.my_farm_ids()))
  ));

-- ---------------------------------------------------------------
-- 4. Public views: only the columns the public may see.
-- The views read the tables on behalf of anyone, so they expose nothing else.
-- ---------------------------------------------------------------
create or replace view public.public_journey_events as
  select b.batch_code, e.event_type, e.occurred_on, e.location, e.note
  from public.batch_journey_events e
  join public.production_batches b on b.id = e.batch_id;

create or replace view public.public_farm_inputs as
  select b.batch_code, i.input_type, i.applied_on
  from public.farm_inputs i
  join public.production_batches b on b.id = i.batch_id;

grant select on public.public_journey_events to anon, authenticated;
grant select on public.public_farm_inputs to anon, authenticated;
