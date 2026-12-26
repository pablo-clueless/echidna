-- Anyone can sign up now, so the waitlist becomes the list of people with an account or an invitation. Everyone
-- approved or waiting is kept and may sign in; everyone declined stays shut out. Addresses nobody confirmed go, as
-- they were due to.
delete from waitlist where status = 'unconfirmed';
alter table waitlist rename to member;
alter table member add column blocked_at timestamptz;
update member set blocked_at = coalesce(decided_at, now()) where status = 'declined';
drop index waitlist_status_idx;
alter table member
  drop column status,
  drop column confirm_hash,
  drop column confirm_expires_at,
  drop column confirmed_at,
  drop column decided_at;
create index member_created_at_idx on member (created_at, id);

-- The project each person is working on. The browser picks a new revision for every save and says which one it
-- replaces, so a device with an old copy can't overwrite a newer one.
create table project (
  user_id text primary key references "user" ("id") on delete cascade,
  data jsonb not null,
  revision uuid not null,
  saved_at timestamptz not null default now()
);
