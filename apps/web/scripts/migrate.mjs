// Applies the SQL files in db/migrations that DATABASE_URL's database hasn't had yet, in name order.
// `--create` first creates the database when it is missing, for local and test databases.
import { readdir, readFile } from "node:fs/promises";
import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("Set DATABASE_URL to the database to migrate.");

if (process.argv.includes("--create")) {
  const target = new URL(url);
  const name = decodeURIComponent(target.pathname.slice(1));
  target.pathname = "/postgres";
  const server = new pg.Client({ connectionString: target.toString() });
  await server.connect();
  const { rowCount } = await server.query("select 1 from pg_database where datname = $1", [name]);
  if (!rowCount) await server.query(`create database ${pg.escapeIdentifier(name)}`);
  await server.end();
}

const db = new pg.Client({ connectionString: url });
await db.connect();
try {
  // One migration run at a time, however many deployments start together.
  await db.query("select pg_advisory_lock(727274)");
  await db.query(
    "create table if not exists migrations (name text primary key, at timestamptz not null default now())",
  );
  const { rows } = await db.query("select name from migrations");
  const done = new Set(rows.map((r) => r.name));
  const dir = new URL("../db/migrations/", import.meta.url);
  for (const name of (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort()) {
    if (done.has(name)) continue;
    await db.query("begin");
    try {
      await db.query(await readFile(new URL(name, dir), "utf8"));
      await db.query("insert into migrations (name) values ($1)", [name]);
      await db.query("commit");
    } catch (error) {
      await db.query("rollback");
      throw error;
    }
    console.log(`Applied ${name}`);
  }
  console.log("Database is up to date.");
} finally {
  await db.end();
}
