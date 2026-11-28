-- Auxesis Fresh Produce: homepage notices (batches staff feature on the homepage, and sold-out marks).
-- Run this once in the Supabase dashboard: SQL Editor > New query > paste > Run.
-- It is safe to run more than once. Run it BEFORE putting the new site version online.
-- It needs supabase/002_farmer_access.sql (for is_staff()) to have been run.

-- ---------------------------------------------------------------
-- 1. Two flags on each batch. Both start off.
--    featured:  staff chose to show this batch in the corner notice on the homepage.
--    sold_out:  staff marked it sold out, so it is removed from the notice.
-- ---------------------------------------------------------------
alter table public.production_batches
  add column if not exists featured boolean not null default false,
  add column if not exists sold_out boolean not null default false;

create index if not exists production_batches_featured_idx
  on public.production_batches (featured) where featured;

-- ---------------------------------------------------------------
-- 2. Only staff may set these flags. Farmers can edit their own batches, so a trigger
--    refuses any change to these two columns unless the person is staff.
-- ---------------------------------------------------------------
create or replace function public.guard_staff_flags()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (tg_op = 'INSERT' and (new.featured or new.sold_out))
     or (tg_op = 'UPDATE' and (new.featured is distinct from old.featured
                               or new.sold_out is distinct from old.sold_out)) then
    if not public.is_staff() then
      raise exception 'Only Auxesis staff can feature a batch or mark it sold out';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_staff_flags on public.production_batches;
create trigger guard_staff_flags
  before insert or update on public.production_batches
  for each row execute function public.guard_staff_flags();

-- The public can already read batches (schema.sql), so the homepage notice needs no new rule.
