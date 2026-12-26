import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";

import { add, confirm, counts, decide, hasAccess, join, list, listLog, remove } from "./store";
import { allow } from "@/lib/server/rateLimit";
import type { Db } from "@/lib/server/query";
import { waitlistCsv } from "./csv";

const ADMIN = "ops@example.com";
let pg: PGlite;
let db: Db;

beforeAll(async () => {
  pg = new PGlite();
  await pg.exec(
    readFileSync(
      new URL("../../db/migrations/001_waitlist_and_accounts.sql", import.meta.url),
      "utf8",
    ),
  );
  db = pg as unknown as Db;
}, 30_000);

beforeEach(() => pg.exec(`truncate waitlist, admin_log, rate_limit, "user" cascade`));

const joined = async (email: string, note: string | null = null) => {
  const entry = await join(db, { email, locale: "en", note });
  if (!entry) throw new Error("not joined");
  return entry;
};

const waiting = async (email: string) => {
  const entry = await joined(email);
  await confirm(db, entry.token);
  return entry.id;
};

const signedIn = async (email: string) => {
  await pg.query(
    `insert into "user" (id, name, email, "emailVerified") values ($1, '', $1, true)`,
    [email],
  );
  await pg.query(
    `insert into "session" (id, token, "userId", "expiresAt", "updatedAt") values ($1, $1, $1, now() + interval '1 day', now())`,
    [email],
  );
};

const count = async (table: string) =>
  (await pg.query<{ n: number }>(`select count(*)::int as n from ${table}`)).rows[0]!.n;

describe("joining", () => {
  it("takes a confirmed address, and its link works once", async () => {
    const { token } = await joined("a@example.com");
    expect((await counts(db)).unconfirmed).toBe(1);
    expect(await confirm(db, "wrong")).toBe(false);
    expect(await confirm(db, token)).toBe(true);
    expect(await confirm(db, token)).toBe(false);
    expect((await counts(db)).waiting).toBe(1);
  });

  it("replaces the link when asked again, and leaves confirmed entries alone", async () => {
    const first = await joined("a@example.com");
    const second = await joined("a@example.com");
    expect(await confirm(db, first.token)).toBe(false);
    expect(await confirm(db, second.token)).toBe(true);
    expect(await join(db, { email: "a@example.com", locale: "fr", note: "x" })).toBeNull();
    expect((await list(db, {})).entries[0]).toMatchObject({ locale: "en", note: null });
  });

  it("refuses an expired link and forgets addresses nobody confirmed", async () => {
    const { token } = await joined("a@example.com");
    await pg.exec("update waitlist set confirm_expires_at = now() - interval '1 minute'");
    expect(await confirm(db, token)).toBe(false);
    await pg.exec("update waitlist set confirm_expires_at = now() - interval '8 days'");
    await joined("b@example.com");
    expect((await list(db, {})).entries.map((e) => e.email)).toEqual(["b@example.com"]);
  });
});

describe("access", () => {
  it("needs approval, and declining takes it away and signs the person out", async () => {
    const id = await waiting("a@example.com");
    expect(await hasAccess(db, "a@example.com", ADMIN)).toBe(false);
    expect(await decide(db, id, "approved", ADMIN)).toMatchObject({ email: "a@example.com" });
    expect(await decide(db, id, "approved", ADMIN)).toBeNull();
    expect(await hasAccess(db, "A@Example.com", ADMIN)).toBe(true);
    await signedIn("a@example.com");
    await signedIn("other@example.com");
    await decide(db, id, "declined", ADMIN);
    expect(await hasAccess(db, "a@example.com", ADMIN)).toBe(false);
    expect(await count(`"session"`)).toBe(1);
  });

  it("is refused to unconfirmed addresses and never given for an unset admin", async () => {
    const { id } = await joined("a@example.com");
    expect(await decide(db, id, "approved", ADMIN)).toBeNull();
    expect(await hasAccess(db, ADMIN, ADMIN)).toBe(true);
    expect(await hasAccess(db, "", "")).toBe(false);
  });
});

describe("adding someone", () => {
  it("lets them in at once, and says so when they already were", async () => {
    const entry = await add(db, { email: "a@example.com", locale: "de" }, ADMIN);
    expect(entry).toMatchObject({ email: "a@example.com", locale: "de", status: "approved" });
    expect(await hasAccess(db, "a@example.com", ADMIN)).toBe(true);
    expect(await add(db, { email: "a@example.com", locale: "de" }, ADMIN)).toBeNull();
    expect((await listLog(db)).entries.map((l) => l.action)).toEqual(["added"]);
  });

  it("approves someone already on the list, keeping what they chose", async () => {
    const { token } = await joined("a@example.com", "A robot");
    expect(await add(db, { email: "a@example.com", locale: "fr" }, ADMIN)).toMatchObject({
      locale: "en",
      note: "A robot",
      status: "approved",
    });
    expect(await confirm(db, token)).toBe(false);
    expect(await hasAccess(db, "a@example.com", ADMIN)).toBe(true);
  });

  it("shows whether they have signed in", async () => {
    await add(db, { email: "a@example.com", locale: "en" }, ADMIN);
    expect((await list(db, {})).entries[0]?.signedInAt).toBeNull();
    await signedIn("a@example.com");
    expect((await list(db, {})).entries[0]?.signedInAt).toBeInstanceOf(Date);
  });
});

it("deleting leaves nothing that names the person", async () => {
  const id = await waiting("a@example.com");
  await decide(db, id, "approved", ADMIN);
  await signedIn("a@example.com");
  expect(await remove(db, id, "owner")).toBe(true);
  expect(await remove(db, id, "owner")).toBe(false);
  expect([await count("waitlist"), await count(`"user"`), await count(`"session"`)]).toEqual([
    0, 0, 0,
  ]);
  const { entries: log } = await listLog(db);
  expect(log.map((l) => l.action)).toEqual(["deleted", "approved"]);
  expect(JSON.stringify(log)).not.toContain("a@example.com");
});

it("searches literally and filters by status", async () => {
  await waiting("a_b@example.com");
  await waiting("axb@example.com");
  await joined("c@example.com");
  expect((await list(db, { search: "a_b", page: 1 })).total).toBe(1);
  expect((await list(db, { status: "waiting", page: 1 })).total).toBe(2);
  expect((await list(db, { search: "' or 1=1 --", page: 1 })).total).toBe(0);
});

it("limits attempts until the window is over", async () => {
  const tries = [];
  for (let i = 0; i < 3; i++) tries.push(await allow(db, "k", 2, 60));
  expect(tries).toEqual([true, true, false]);
  expect(await allow(db, "other", 2, 60)).toBe(true);
  await pg.exec("update rate_limit set resets_at = now() - interval '1 second'");
  expect(await allow(db, "k", 2, 60)).toBe(true);
});

it("exports notes a spreadsheet won't run", async () => {
  await joined("a@example.com", '=HYPERLINK("http://x")');
  const csv = waitlistCsv((await list(db, {})).entries);
  expect(csv).toContain(`"'=HYPERLINK(""http://x"")"`);
});
