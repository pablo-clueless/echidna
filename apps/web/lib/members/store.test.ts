import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";

import { add, counts, hasAccess, list, listLog, register, remove, setBlocked } from "./store";
import { readProject, saveProject } from "@/lib/project/saved";
import { allow } from "@/lib/server/rateLimit";
import type { Db } from "@/lib/server/query";
import { membersCsv } from "./csv";

const ADMIN = "ops@example.com";
const [R1, R2, R3] = [1, 2, 3].map((n) => `00000000-0000-4000-8000-00000000000${n}`) as [
  string,
  string,
  string,
];
let pg: PGlite;
let db: Db;
/** What the waitlist's people became. */
let carriedOver: { email: string; blocked: boolean; note: string | null }[];

const migration = (name: string) =>
  readFileSync(new URL(`../../db/migrations/${name}.sql`, import.meta.url), "utf8");

beforeAll(async () => {
  pg = new PGlite();
  await pg.exec(migration("001_waitlist_and_accounts"));
  await pg.exec(`insert into waitlist (email, locale, status, note) values
    ('approved@example.com', 'fr', 'approved', 'A robot'), ('waiting@example.com', 'en', 'waiting', null),
    ('declined@example.com', 'en', 'declined', null), ('unconfirmed@example.com', 'en', 'unconfirmed', null)`);
  await pg.exec(migration("002_open_sign_up"));
  carriedOver = (
    await pg.query<(typeof carriedOver)[number]>(
      "select email, blocked_at is not null as blocked, note from member order by email",
    )
  ).rows;
  db = pg as unknown as Db;
}, 30_000);

beforeEach(() => pg.exec(`truncate member, admin_log, rate_limit, "user" cascade`));

const idOf = async (email: string) =>
  (await list(db, { search: email })).entries.find((e) => e.email === email)!.id;

const signedUp = async (email: string) => {
  await register(db, { email, locale: "en" });
  await pg.query(
    `insert into "user" (id, name, email, "emailVerified") values ($1, '', $1, true)`,
    [email],
  );
  await pg.query(
    `insert into "session" (id, token, "userId", "expiresAt", "updatedAt") values ($1, $1, $1, now() + interval '1 day', now())`,
    [email],
  );
  return idOf(email);
};

const count = async (table: string) =>
  (await pg.query<{ n: number }>(`select count(*)::int as n from ${table}`)).rows[0]!.n;

it("keeps everyone from the waitlist, and shuts out only those declined", () => {
  expect(carriedOver).toEqual([
    { email: "approved@example.com", blocked: false, note: "A robot" },
    { email: "declined@example.com", blocked: true, note: null },
    { email: "waiting@example.com", blocked: false, note: null },
  ]);
});

describe("access", () => {
  it("is open to anyone but the blocked, who are signed out", async () => {
    expect(await hasAccess(db, "new@example.com", ADMIN)).toBe(true);
    const id = await signedUp("a@example.com");
    await signedUp("other@example.com");
    expect(await setBlocked(db, id, true, ADMIN)).toMatchObject({ email: "a@example.com" });
    expect(await setBlocked(db, id, true, ADMIN)).toBeNull();
    expect(await hasAccess(db, "A@Example.com", ADMIN)).toBe(false);
    expect(await count(`"session"`)).toBe(1);
    expect(await counts(db)).toEqual({ active: 1, blocked: 1 });
    await setBlocked(db, id, false, ADMIN);
    expect(await hasAccess(db, "a@example.com", ADMIN)).toBe(true);
    expect((await listLog(db)).entries.map((l) => l.action)).toEqual(["unblocked", "blocked"]);
  });

  it("is never taken from the admin, nor given to no address", async () => {
    await register(db, { email: ADMIN, locale: "en" });
    await setBlocked(db, await idOf(ADMIN), true, ADMIN);
    expect(await hasAccess(db, ADMIN, ADMIN)).toBe(true);
    expect(await hasAccess(db, "", "")).toBe(false);
  });
});

it("adding someone keeps an entry that is there, and lets the blocked back in", async () => {
  expect(await add(db, { email: "a@example.com", locale: "de" }, ADMIN)).toMatchObject({
    locale: "de",
  });
  expect(await add(db, { email: "a@example.com", locale: "fr" }, ADMIN)).toBeNull();
  await register(db, { email: "A@example.com", locale: "fr" });
  expect((await list(db, {})).entries).toMatchObject([{ locale: "de", signedInAt: null }]);
  await setBlocked(db, await idOf("a@example.com"), true, ADMIN);
  expect(await add(db, { email: "a@example.com", locale: "fr" }, ADMIN)).toMatchObject({
    locale: "de",
    blockedAt: null,
  });
});

it("saves a project only over the revision it was made from", async () => {
  await signedUp("a@example.com");
  await signedUp("b@example.com");
  const data = (name: string) => ({
    format: "echidna-project" as const,
    version: 1,
    project: { name },
  });
  const save = (revision: string, base: string | null, name: string) =>
    saveProject(db, "a@example.com", { data: data(name), revision, base });
  expect(await readProject(db, "a@example.com")).toBeNull();
  expect(await save(R1, null, "one")).toBe(true);
  expect(await save(R2, null, "other device")).toBe(false);
  expect(await save(R2, R1, "two")).toBe(true);
  expect(await save(R3, R1, "stale")).toBe(false);
  expect(await readProject(db, "a@example.com")).toMatchObject({ data: data("two"), revision: R2 });
  expect(await readProject(db, "b@example.com")).toBeNull();
  expect((await list(db, { search: "a@" })).entries[0]?.savedAt).toBeInstanceOf(Date);
});

it("deleting leaves nothing that names the person", async () => {
  const id = await signedUp("a@example.com");
  await add(db, { email: "b@example.com", locale: "en" }, ADMIN);
  await setBlocked(db, id, true, ADMIN);
  await saveProject(db, "a@example.com", {
    data: { format: "echidna-project", version: 1, project: {} },
    revision: R1,
    base: null,
  });
  expect(await remove(db, id, "owner")).toBe(true);
  expect(await remove(db, id, "owner")).toBe(false);
  for (const table of [`"user"`, `"session"`, "project"]) expect(await count(table)).toBe(0);
  const { entries: log } = await listLog(db);
  expect(log.map((l) => l.action)).toEqual(["deleted", "blocked", "added"]);
  expect(JSON.stringify(log)).not.toContain("a@example.com");
});

it("searches literally and filters by status", async () => {
  for (const email of ["a_b@example.com", "axb@example.com"])
    await add(db, { email, locale: "en" }, ADMIN);
  await setBlocked(db, await idOf("axb@example.com"), true, ADMIN);
  expect((await list(db, { search: "a_b", page: 1 })).total).toBe(1);
  expect((await list(db, { status: "blocked", page: 1 })).total).toBe(1);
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
  await add(db, { email: "a@example.com", locale: "en" }, ADMIN);
  await pg.query("update member set note = $1", ['=HYPERLINK("http://x")']);
  expect(membersCsv((await list(db, {})).entries)).toContain(`"'=HYPERLINK(""http://x"")"`);
});
