-- Better Auth's tables, as its own generator writes them.
create table "user" ("id" text not null primary key, "name" text not null, "email" text not null unique, "emailVerified" boolean not null, "image" text, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz default CURRENT_TIMESTAMP not null);
create table "session" ("id" text not null primary key, "expiresAt" timestamptz not null, "token" text not null unique, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz not null, "ipAddress" text, "userAgent" text, "userId" text not null references "user" ("id") on delete cascade);
create table "account" ("id" text not null primary key, "accountId" text not null, "providerId" text not null, "userId" text not null references "user" ("id") on delete cascade, "accessToken" text, "refreshToken" text, "idToken" text, "accessTokenExpiresAt" timestamptz, "refreshTokenExpiresAt" timestamptz, "scope" text, "password" text, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz not null);
create table "verification" ("id" text not null primary key, "identifier" text not null, "value" text not null, "expiresAt" timestamptz not null, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz default CURRENT_TIMESTAMP not null);
create index "session_userId_idx" on "session" ("userId");
create index "account_userId_idx" on "account" ("userId");
create index "verification_identifier_idx" on "verification" ("identifier");

-- Everyone who asked for access. Emails are stored in lower case.
create table waitlist (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  locale text not null,
  note text,
  status text not null default 'unconfirmed' check (status in ('unconfirmed', 'waiting', 'approved', 'declined')),
  confirm_hash text unique,
  confirm_expires_at timestamptz,
  created_at timestamptz not null default now(),
  confirmed_at timestamptz,
  decided_at timestamptz
);
create index waitlist_status_idx on waitlist (status, created_at);

-- What was done in the back office. The email goes when its owner's data is deleted.
create table admin_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor text not null,
  action text not null,
  entry_id uuid,
  email text
);

-- The admin's authenticator app, and the sessions that have entered a code from it.
create table admin_totp (
  email text primary key,
  secret text not null,
  confirmed boolean not null default false,
  last_step bigint not null default 0
);
create table admin_unlock (
  session_id text primary key references "session" ("id") on delete cascade,
  expires_at timestamptz not null
);

create table rate_limit (
  key text primary key,
  count integer not null,
  resets_at timestamptz not null
);
