import type { Db } from "@/lib/server/query";

export const statuses = ["active", "blocked"] as const;

export type Status = (typeof statuses)[number];

/** Someone with an account, or invited to make one. */
export type Member = {
  id: string;
  email: string;
  locale: string;
  /** What they said they would build, if they came through the old waitlist. */
  note: string | null;
  createdAt: Date;
  blockedAt: Date | null;
};

/** A member with when they first signed in and last saved a project, if they have. */
export type ListedMember = Member & { signedInAt: Date | null; savedAt: Date | null };

export type LogEntry = {
  id: string;
  at: Date;
  actor: string;
  action: string;
  email: string | null;
};

export const PAGE_SIZE = 50;

const MEMBER = `id, email, locale, note, created_at as "createdAt", blocked_at as "blockedAt"`;

type Joining = { email: string; locale: string };

/** Records someone who made an account. Someone already invited keeps their entry. */
export const register = async (db: Db, { email, locale }: Joining): Promise<void> => {
  await db.query(
    "insert into member (email, locale) values ($1, $2) on conflict (email) do nothing",
    [email.toLowerCase(), locale],
  );
};

/**
 * Whether an address may sign up, sign in and use the studio: anyone may, unless the admin blocked them.
 * @param admin - The admin's address, which always may; empty for none.
 */
export const hasAccess = async (db: Db, email: string, admin: string): Promise<boolean> => {
  const address = email.toLowerCase();
  if (!address) return false;
  if (address === admin) return true;
  const { rows } = await db.query(
    "select 1 from member where email = $1 and blocked_at is not null",
    [address],
  );
  return rows.length === 0;
};

/** The entry behind an address, for the link that deletes it. */
export const findId = async (db: Db, email: string): Promise<string | null> => {
  const { rows } = await db.query<{ id: string }>("select id from member where email = $1", [
    email.toLowerCase(),
  ]);
  return rows[0]?.id ?? null;
};

/**
 * Blocks someone, signing them out everywhere, or lets them back in. Their project is kept.
 * @returns The member when this changed them; null when they are gone or already so.
 */
export const setBlocked = async (
  db: Db,
  id: string,
  blocked: boolean,
  actor: string,
): Promise<Member | null> => {
  const { rows } = await db.query<Member>(
    `with changed as (
       update member set blocked_at = case when $2::boolean then now() end
       where id = $1 and (blocked_at is not null) <> $2::boolean returning *
     ), signed_out as (
       delete from "session" using "user" u, changed
       where $2::boolean and "session"."userId" = u.id and u.email = changed.email
     ), logged as (
       insert into admin_log (actor, action, entry_id, email)
       select $3, case when $2::boolean then 'blocked' else 'unblocked' end, id, email from changed
     )
     select ${MEMBER} from changed`,
    [id, blocked, actor],
  );
  return rows[0] ?? null;
};

/**
 * Adds someone by hand, before they sign up themselves. Someone blocked is let back in, keeping their language.
 * @returns The member, or null when they were already there.
 */
export const add = async (
  db: Db,
  { email, locale }: Joining,
  actor: string,
): Promise<Member | null> => {
  const { rows } = await db.query<Member>(
    `with added as (
       insert into member as m (email, locale) values ($1, $2)
       on conflict (email) do update set blocked_at = null where m.blocked_at is not null
       returning *
     ), logged as (
       insert into admin_log (actor, action, entry_id, email) select $3, 'added', id, email from added
     )
     select ${MEMBER} from added`,
    [email, locale, actor],
  );
  return rows[0] ?? null;
};

/**
 * Deletes everything held about someone: their entry, their account, sessions and project, and their address in the
 * log.
 * @param actor - Who asked: the admin's address, or `owner` for the person themselves.
 * @returns True when there was something to delete.
 */
export const remove = async (db: Db, id: string, actor: string): Promise<boolean> => {
  const { rows } = await db.query(
    `with gone as (
       delete from member where id = $1 returning id, email
     ), account as (
       delete from "user" using gone where "user".email = gone.email
     ), cleared as (
       update admin_log set email = null from gone where entry_id = gone.id
     ), logged as (
       insert into admin_log (actor, action) select $2, 'deleted' from gone
     )
     select id from gone`,
    [id, actor],
  );
  return rows.length > 0;
};

const likePattern = (text: string) => `%${text.replace(/[\\%_]/g, "\\$&")}%`;

/**
 * One page of members, newest first.
 * @param filter - Status to show, text the address must contain, and the page from 1. Without a page, every match.
 */
export const list = async (
  db: Db,
  { status, search = "", page }: { status?: Status | undefined; search?: string; page?: number },
): Promise<{ entries: ListedMember[]; total: number }> => {
  const { rows } = await db.query<ListedMember & { total: string }>(
    `select m.id, m.email, m.locale, m.note, m.created_at as "createdAt", m.blocked_at as "blockedAt",
       u."createdAt" as "signedInAt", p.saved_at as "savedAt", count(*) over () as total
     from member m
     left join "user" u on u.email = m.email
     left join project p on p.user_id = u.id
     where ($1::text is null or (m.blocked_at is not null) = ($1 = 'blocked')) and m.email ilike $2
     order by m.created_at desc, m.id
     limit $3::int offset $4::int`,
    [
      status ?? null,
      likePattern(search.trim()),
      page ? PAGE_SIZE : null,
      page ? (page - 1) * PAGE_SIZE : 0,
    ],
  );
  return { entries: rows, total: Number(rows[0]?.total ?? 0) };
};

/** How many members there are of each status. */
export const counts = async (db: Db): Promise<Record<Status, number>> => {
  const { rows } = await db.query<{ active: string; blocked: string }>(
    "select count(*) - count(blocked_at) as active, count(blocked_at) as blocked from member",
  );
  return { active: Number(rows[0]?.active ?? 0), blocked: Number(rows[0]?.blocked ?? 0) };
};

/**
 * Adds a line to the back office's log.
 * @param entry - Who it was about, if anyone.
 */
export const log = async (
  db: Db,
  actor: string,
  action: string,
  entry?: Pick<Member, "id" | "email">,
): Promise<void> => {
  await db.query("insert into admin_log (actor, action, entry_id, email) values ($1, $2, $3, $4)", [
    actor,
    action,
    entry?.id ?? null,
    entry?.email ?? null,
  ]);
};

/** One page, from 1, of what was done in the back office, newest first. */
export const listLog = async (
  db: Db,
  page = 1,
): Promise<{ entries: LogEntry[]; total: number }> => {
  const { rows } = await db.query<LogEntry & { total: string }>(
    `select id, at, actor, action, email, count(*) over () as total
     from admin_log order by id desc limit $1::int offset $2::int`,
    [PAGE_SIZE, (page - 1) * PAGE_SIZE],
  );
  return { entries: rows, total: Number(rows[0]?.total ?? 0) };
};
