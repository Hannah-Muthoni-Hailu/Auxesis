-- Market prices (set by staff) and price alerts (set by visitors who want a message when a price moves).

create table market_prices (
  crop           text primary key check (crop in (
                   'Local Cucumber','English Cucumber','Red Capsicum','Yellow Capsicum',
                   'Chillies','Butternuts','Broccoli','Cauliflower','Zucchini')),
  price_kes      integer not null check (price_kes between 1 and 100000),
  previous_price integer check (previous_price is null or previous_price between 1 and 100000),
  unit           text not null default 'kg' check (unit in ('kg', 'piece')),
  updated_at     text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_by     text references users (id) on delete set null
);

-- One alert = "tell me when <crop> goes <above|below> <target>". It fires once.
-- "token_hash" is a hash of the secret in the visitor's cancel link, never the secret itself.
create table price_alerts (
  id               text primary key default (lower(hex(randomblob(16)))),
  crop             text not null check (crop in (
                     'Local Cucumber','English Cucumber','Red Capsicum','Yellow Capsicum',
                     'Chillies','Butternuts','Broccoli','Cauliflower','Zucchini')),
  direction        text not null check (direction in ('above', 'below')),
  target_kes       integer not null check (target_kes between 1 and 100000),
  phone            text not null check (phone glob '254[17][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]'),
  token_hash       text not null unique,
  status           text not null default 'active' check (status in ('active', 'triggered')),
  price_at_trigger integer,
  triggered_at     text,
  notified_at      text,
  notified_via     text check (notified_via is null or notified_via in ('sms', 'manual')),
  created_at       text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index price_alerts_match_idx on price_alerts (crop, status);
create index price_alerts_phone_idx on price_alerts (phone, status);
