import { hashToken, newToken } from "@/lib/server/crypto";
import type { Db } from "@/lib/server/query";

export const statuses = ["waiting", "approved", "declined", "unconfirmed"] as const;

export type Status = (typeof statuses)[number];

/** What the admin can decide about someone who confirmed their email. */
export type Decision = "approved" | "declined";

export type Entry = {
  id: string;
  email: string;
  locale: string;
  note: string | null;
  status: Status;
  createdAt: Date;
  decidedAt: Date | null;
};

/** An entry with when its owner first signed in, if they have. */
export type ListedEntry = Entry & { signedInAt: Date | null };

export type LogEntry = {
  id: string;
  at: Date;
  actor: string;
  action: string;
  email: string | null;
};

/** How long a confirmation link works. */
const CONFIRM_HOURS = 48;
/** Addresses nobody confirmed are deleted after this long. */
const UNCONFIRMED_DAYS = 7;

export const PAGE_SIZE = 50;

const ENTRY = `id, email, locale, note, status, created_at as "createdAt", decided_at as "decidedAt"`;

export type Joining = { email: string; locale: string; note: string | null };

/**
 * Puts an address on the list, unconfirmed. Asking again before confirming replaces the link.
 * @returns The entry's ID and the token for its confirmation link, or null when the address is already on the list.
 */
export const join = async (
  db: Db,
  { email, locale, note }: Joining,
): Promise<{ id: string; token: string } | null> => {
  await db.query(
    `delete from waitlist
     where status = 'unconfirmed' and confirm_expires_at < now() - make_interval(days => $1::int)`,
    [UNCONFIRMED_DAYS],
  );
  const token = newToken();
  const { rows } = await db.query<{ id: string }>(
    `insert into waitlist as w (email, locale, note, confirm_hash, confirm_expires_at)
     values ($1, $2, $3, $4, now() + make_interval(hours => $5::int))
     on conflict (email) do update set
       locale = excluded.locale, note = excluded.note,
       confirm_hash = excluded.confirm_hash, confirm_expires_at = excluded.confirm_expires_at
     where w.status = 'unconfirmed'
     returning id`,
    [email, locale, note, hashToken(token), CONFIRM_HOURS],
  );
  return rows[0] ? { id: rows[0].id, token } : null;
};

/**
 * Confirms an address from the token in its link. A token works once.
 * @returns True when the address took its place on the list.
 */
export const confirm = async (db: Db, token: string): Promise<boolean> => {
  const { rows } = await db.query(
    `update waitlist
     set status = 'waiting', confirmed_at = now(), confirm_hash = null, confirm_expires_at = null
     where confirm_hash = $1 and confirm_expires_at > now() and status = 'unconfirmed'
     returning id`,
    [hashToken(token)],
  );
  return rows.length > 0;
};

/**
 * Whether an address may use the studio.
 * @param admin - The admin's address, which always may; empty for none.
 */
export const hasAccess = async (db: Db, email: string, admin: string): Promise<boolean> => {
  const address = email.toLowerCase();
  if (admin && address === admin) return true;
  const { rows } = await db.query(
    "select 1 from waitlist where email = $1 and status = 'approved'",
    [address],
  );
  return rows.length > 0;
};

/** The entry behind an address, for the link that deletes it. */
export const findId = async (db: Db, email: string): Promise<string | null> => {
  const { rows } = await db.query<{ id: string }>("select id from waitlist where email = $1", [
    email.toLowerCase(),
  ]);
  return rows[0]?.id ?? null;
};

/**
 * Approves or declines someone. Declining also signs them out everywhere.
 * @returns The entry when this changed it; null when it is unconfirmed, gone or already so.
 */
export const decide = async (
  db: Db,
  id: string,
  decision: Decision,
  actor: string,
): Promise<Entry | null> => {
  const { rows } = await db.query<Entry>(
    `with changed as (
       update waitlist set status = $2, decided_at = now()
       where id = $1 and status not in ('unconfirmed', $2) returning *
     ), signed_out as (
       delete from "session" using "user" u, changed
       where $2 = 'declined' and "session"."userId" = u.id and u.email = changed.email
     ), logged as (
       insert into admin_log (actor, action, entry_id, email) select $3, $2, id, email from changed
     )
     select ${ENTRY} from changed`,
    [id, decision, actor],
  );
  return rows[0] ?? null;
};

/**
 * Lets someone in without the waitlist. Someone already on it is approved, keeping the language and note they chose.
 * @returns The entry, or null when they already had access.
 */
export const add = async (
  db: Db,
  { email, locale }: Pick<Joining, "email" | "locale">,
  actor: string,
): Promise<Entry | null> => {
  const { rows } = await db.query<Entry>(
    `with added as (
       insert into waitlist as w (email, locale, status, decided_at) values ($1, $2, 'approved', now())
       on conflict (email) do update set
         status = 'approved', decided_at = now(), confirm_hash = null, confirm_expires_at = null
       where w.status <> 'approved'
       returning *
     ), logged as (
       insert into admin_log (actor, action, entry_id, email) select $3, 'added', id, email from added
     )
     select ${ENTRY} from added`,
    [email, locale, actor],
  );
  return rows[0] ?? null;
};

/**
 * Deletes everything held about someone: their entry, their account and sessions, and their address in the log.
 * @param actor - Who asked: the admin's address, or `owner` for the person themselves.
 * @returns True when there was something to delete.
 */
export const remove = async (db: Db, id: string, actor: string): Promise<boolean> => {
  const { rows } = await db.query(
    `with gone as (
       delete from waitlist where id = $1 returning id, email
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
 * One page of entries, those who have waited longest first.
 * @param filter - Status to show, text the address must contain, and the page from 1. Without a page, every match.
 */
export const list = async (
  db: Db,
  { status, search = "", page }: { status?: Status | undefined; search?: string; page?: number },
): Promise<{ entries: ListedEntry[]; total: number }> => {
  const { rows } = await db.query<ListedEntry & { total: string }>(
    `select ${ENTRY}, count(*) over () as total,
       (select u."createdAt" from "user" u where u.email = waitlist.email) as "signedInAt"
     from waitlist
     where ($1::text is null or status = $1) and email ilike $2
     order by created_at, id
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

/** How many entries there are of each status. */
export const counts = async (db: Db): Promise<Record<Status, number>> => {
  const { rows } = await db.query<{ status: Status; n: string }>(
    "select status, count(*) as n from waitlist group by status",
  );
  const found = new Map(rows.map((r) => [r.status, Number(r.n)]));
  return Object.fromEntries(statuses.map((s) => [s, found.get(s) ?? 0])) as Record<Status, number>;
};

/**
 * Adds a line to the back office's log.
 * @param entry - Who it was about, if anyone.
 */
export const log = async (
  db: Db,
  actor: string,
  action: string,
  entry?: Pick<Entry, "id" | "email">,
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
