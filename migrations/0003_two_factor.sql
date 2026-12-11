-- Sign-in codes (two-factor): a code from an authenticator app, asked for after the password.

alter table users add column totp_secret text;                          -- null = sign-in codes are off
alter table users add column totp_pending text;                         -- a secret waiting for its first code
alter table users add column totp_last_step integer not null default 0; -- stops a code being used twice

-- One-time codes for when the phone is lost. Only a hash is stored.
create table recovery_codes (
  id        text primary key default (lower(hex(randomblob(16)))),
  user_id   text not null references users (id) on delete cascade,
  code_hash text not null,
  used_at   text
);
create index recovery_codes_user_idx on recovery_codes (user_id);

-- Between typing the right password and typing the code. Lasts 5 minutes; "id" is a hash of a secret.
create table login_challenges (
  id         text primary key,
  user_id    text not null references users (id) on delete cascade,
  expires_at text not null,
  attempts   integer not null default 0
);
