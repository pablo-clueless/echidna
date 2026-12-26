import { readdir, readFile } from "node:fs/promises";
// Applies the SQL files in db/migrations that a database hasn't had yet, in name order: DATABASE_URL's database, or
// with `--live` one whose address it asks for, after showing what would change.
// `--create` first creates the database when it is missing, for local and test databases.
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import pg from "pg";

const live = process.argv.includes("--live");

/** Asks questions in the terminal, hiding what is typed when it is secret. */
const terminal = () => {
  let hidden = false;
  const output = new Writable({
    write(chunk, encoding, done) {
      if (!hidden) process.stdout.write(chunk, encoding);
      done();
    },
  });
  const lines = createInterface({ input: process.stdin, output, terminal: process.stdin.isTTY });
  const typed = lines[Symbol.asyncIterator]();
  return {
    ask: async (question, secret = false) => {
      process.stdout.write(question);
      hidden = secret;
      const { value = "" } = await typed.next();
      hidden = false;
      if (secret) process.stdout.write("\n");
      return value.trim();
    },
    close: () => lines.close(),
  };
};

const prompt = live ? terminal() : undefined;

const address = async () => {
  if (!prompt) {
    if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL to the database to migrate.");
    return process.env.DATABASE_URL;
  }
  const typed = await prompt.ask("Database address (hidden as you paste it): ", true);
  if (!URL.canParse(typed) || !/^postgres(ql)?:$/.test(new URL(typed).protocol))
    throw new Error("That isn't a database address: it should start with postgresql://");
  // Neon's pooler can hand each statement to a different connection, which the lock below can't work across.
  const url = new URL(typed);
  url.hostname = url.hostname.replace(/-pooler(?=\.)/, "");
  return url.toString();
};

const migrate = async () => {
  const url = await address();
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
    const dir = new URL("../db/migrations/", import.meta.url);
    const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();
    const pending = async () => {
      const { rows: tables } = await db.query("select to_regclass('migrations') as found");
      const { rows } = tables[0].found
        ? await db.query("select name from migrations")
        : { rows: [] };
      const done = new Set(rows.map((r) => r.name));
      return files.filter((f) => !done.has(f));
    };

    if (prompt) {
      const { hostname, pathname } = new URL(url);
      const waiting = await pending();
      console.log(`\nDatabase: ${decodeURIComponent(pathname.slice(1))} on ${hostname}`);
      if (waiting.length) {
        console.log(`To apply:\n${waiting.map((f) => `  ${f}`).join("\n")}\n`);
        const answer = await prompt.ask("Apply these now? Type yes to go ahead: ");
        if (answer.toLowerCase() !== "yes") return console.log("Nothing was changed.");
      }
    }

    // One migration run at a time, however many deployments start together.
    await db.query("select pg_advisory_lock(727274)");
    await db.query(
      "create table if not exists migrations (name text primary key, at timestamptz not null default now())",
    );
    for (const name of await pending()) {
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
};

try {
  await migrate();
} catch (error) {
  if (!live) throw error;
  // Only the message: the rest of a connection error can hold the address.
  console.error(`\nNot finished: ${error instanceof Error ? error.message : "unknown error"}`);
  process.exitCode = 1;
} finally {
  prompt?.close();
}
