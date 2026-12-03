-- Auxesis Fresh Produce: database schema for Cloudflare D1 (SQLite).
-- Apply with:  npm run db:migrate:local   (your computer)   or   npm run db:migrate:remote   (live)
-- Access rules (who may read or change what) are enforced in worker/, not here.

-- ---------------------------------------------------------------
-- Accounts and sign-in
-- ---------------------------------------------------------------
create table users (
  id            text primary key default (lower(hex(randomblob(16)))),
  email         text not null unique collate nocase check (length(email) between 3 and 200),
  password_hash text not null,
  is_staff      integer not null default 0 check (is_staff in (0, 1)),
  created_at    text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- A sign-in. "id" is a hash of the secret held in the browser cookie, never the secret itself.
create table sessions (
  id         text primary key,
  user_id    text not null references users (id) on delete cascade,
  expires_at text not null
);
create index sessions_user_idx on sessions (user_id);

-- Counts recent sign-in failures and form submissions, to slow down guessing and spam.
create table rate_limits (
  key text    not null,
  at  integer not null
);
create index rate_limits_key_idx on rate_limits (key, at);

-- Running numbers (used for automatic batch codes).
create table counters (
  name  text primary key,
  value integer not null
);

-- ---------------------------------------------------------------
-- Farms and batches
-- ---------------------------------------------------------------
create table farms (
  id          text primary key default (lower(hex(randomblob(16)))),
  name        text not null check (length(name) between 1 and 120),
  county      text not null check (length(county) between 1 and 80),
  farmer      text check (farmer is null or length(farmer) <= 120),
  is_own_farm integer not null default 0 check (is_own_farm in (0, 1)),
  created_at  text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Which farmer account belongs to which farm.
create table farm_members (
  user_id    text not null references users (id) on delete cascade,
  farm_id    text not null references farms (id) on delete cascade,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  primary key (user_id, farm_id)
);
create index farm_members_farm_idx on farm_members (farm_id);

create table production_batches (
  id               text primary key default (lower(hex(randomblob(16)))),
  farm_id          text not null references farms (id) on delete restrict,
  batch_code       text not null unique,
  crop             text not null check (crop in (
                     'Local Cucumber','English Cucumber','Red Capsicum','Yellow Capsicum',
                     'Chillies','Butternuts','Broccoli','Cauliflower','Zucchini')),
  variety          text check (variety is null or length(variety) <= 80),
  stage            text not null default 'planted' check (stage in (
                     'planted','growing','harvesting','harvested',
                     'grading_packing','ready_for_market','dispatched')),
  planted_on       text not null,
  expected_harvest text,
  harvested_on     text,
  market_ready_on  text,
  quantity_kg      integer not null check (quantity_kg >= 0),
  grade            text check (grade is null or length(grade) <= 10),
  block            text check (block is null or length(block) <= 60),
  notes            text check (notes is null or length(notes) <= 500),
  featured         integer not null default 0 check (featured in (0, 1)),
  sold_out         integer not null default 0 check (sold_out in (0, 1)),
  created_at       text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index production_batches_farm_idx     on production_batches (farm_id);
create index production_batches_stage_idx    on production_batches (stage);
create index production_batches_featured_idx on production_batches (featured) where featured = 1;

-- The date each batch reached each stage. Filled in by the Worker whenever a batch changes stage.
create table batch_events (
  id          text primary key default (lower(hex(randomblob(16)))),
  batch_id    text not null references production_batches (id) on delete cascade,
  stage       text not null check (stage in (
                'planted','growing','harvesting','harvested',
                'grading_packing','ready_for_market','dispatched')),
  occurred_on text not null,
  created_at  text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  unique (batch_id, stage)
);

-- ---------------------------------------------------------------
-- Journey after harvest, and farm inputs (the public sees only some columns)
-- ---------------------------------------------------------------
create table batch_journey_events (
  id          text primary key default (lower(hex(randomblob(16)))),
  batch_id    text not null references production_batches (id) on delete cascade,
  event_type  text not null check (event_type in ('collected','weighed','graded','packed','loaded','delivered')),
  occurred_on text not null,
  location    text check (location is null or length(location) <= 120),
  note        text check (note is null or length(note) <= 300),
  recorded_by text references users (id) on delete set null,
  created_at  text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index batch_journey_events_batch_idx on batch_journey_events (batch_id, occurred_on);

create table farm_inputs (
  id              text primary key default (lower(hex(randomblob(16)))),
  batch_id        text not null references production_batches (id) on delete cascade,
  input_type      text not null check (input_type in ('spray','fertiliser','irrigation','other')),
  applied_on      text not null,
  product         text check (product is null or length(product) <= 120),
  safe_harvest_on text,
  note            text check (note is null or length(note) <= 300),
  recorded_by     text references users (id) on delete set null,
  created_at      text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  check (safe_harvest_on is null or safe_harvest_on >= applied_on)
);
create index farm_inputs_batch_idx on farm_inputs (batch_id, applied_on);

-- ---------------------------------------------------------------
-- Forms from the public site
-- ---------------------------------------------------------------
create table enquiries (
  id             text primary key default (lower(hex(randomblob(16)))),
  name           text not null check (length(name) between 1 and 120),
  phone          text not null check (length(phone) between 5 and 30),
  email          text check (email is null or length(email) <= 200),
  crop           text check (crop is null or length(crop) <= 120),
  quantity       text check (quantity is null or length(quantity) <= 120),
  delivery_point text check (delivery_point is null or length(delivery_point) <= 200),
  message        text check (message is null or length(message) <= 2000),
  created_at     text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

create table farmer_registrations (
  id         text primary key default (lower(hex(randomblob(16)))),
  name       text not null check (length(name) between 1 and 120),
  phone      text not null check (length(phone) between 5 and 30),
  county     text not null check (length(county) between 1 and 80),
  crops      text not null check (length(crops) between 1 and 200),
  volume     text check (volume is null or length(volume) <= 120),
  message    text check (message is null or length(message) <= 2000),
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
