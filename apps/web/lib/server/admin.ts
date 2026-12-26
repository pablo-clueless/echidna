import "server-only";

import { matchTotp, newTotpKey } from "./totp";
import { type Viewer, viewer } from "./auth";
import { decrypt, encrypt } from "./crypto";
import { log } from "@/lib/waitlist/store";
import { allow } from "./rateLimit";
import { authSecret } from "./env";
import { db } from "./db";

/** How long a code from the authenticator app opens the back office for. */
const UNLOCK_HOURS = 12;
const MAX_CODES = 5;
const CODE_WINDOW = 15 * 60;

/**
 * Where the visitor stands with the back office: not the admin, still to enter a code (with the key to add to an app the
 * first time), or in.
 */
export type AdminState =
  | { step: "none" }
  | { step: "code"; email: string; newKey: string | null }
  | { step: "in"; email: string };

type Totp = { secret: string; confirmed: boolean; last_step: string };

const readTotp = async (email: string): Promise<Totp | undefined> =>
  (await db().query<Totp>("select * from admin_totp where email = $1", [email])).rows[0];

const unlocked = async ({ sessionId }: Viewer): Promise<boolean> =>
  (
    await db().query("select 1 from admin_unlock where session_id = $1 and expires_at > now()", [
      sessionId,
    ])
  ).rows.length > 0;

/**
 * The visitor's state. Makes the authenticator key the first time the admin comes.
 * @returns The state.
 */
export const adminState = async (): Promise<AdminState> => {
  const who = await viewer();
  if (!who?.admin) return { step: "none" };
  if (await unlocked(who)) return { step: "in", email: who.email };
  await db().query(
    "insert into admin_totp (email, secret) values ($1, $2) on conflict (email) do nothing",
    [who.email, encrypt(authSecret(), newTotpKey())],
  );
  const totp = await readTotp(who.email);
  const newKey = totp && !totp.confirmed ? decrypt(authSecret(), totp.secret) : null;
  return { step: "code", email: who.email, newKey };
};

/**
 * The admin's address, for anything the back office reads or does.
 * @returns The address.
 * @throws When the visitor isn't the admin with an entered code.
 */
export const requireAdmin = async (): Promise<string> => {
  const who = await viewer();
  if (!who?.admin || !(await unlocked(who))) throw new Error("Not allowed");
  return who.email;
};

/**
 * Opens the back office for this session with a code from the authenticator app.
 * @param code - What was typed.
 * @returns How it went.
 */
export const unlockAdmin = async (code: string): Promise<"in" | "wrong" | "limited"> => {
  const who = await viewer();
  if (!who?.admin) throw new Error("Not allowed");
  if (!(await allow(db(), `totp:${who.email}`, MAX_CODES, CODE_WINDOW))) return "limited";
  const totp = await readTotp(who.email);
  if (!totp) return "wrong";
  const last = Number(totp.last_step);
  const step = matchTotp(decrypt(authSecret(), totp.secret), code, Date.now(), last);
  if (step === null) return "wrong";
  // Matching the old step too means two requests with one code can't both get in.
  const { rows } = await db().query(
    `update admin_totp set confirmed = true, last_step = $2
     where email = $1 and last_step = $3 returning email`,
    [who.email, step, last],
  );
  if (!rows.length) return "wrong";
  await db().query(
    `insert into admin_unlock (session_id, expires_at)
     values ($1, now() + make_interval(hours => $2::int))
     on conflict (session_id) do update set expires_at = excluded.expires_at`,
    [who.sessionId, UNLOCK_HOURS],
  );
  await log(db(), who.email, "opened the back office");
  return "in";
};
