import "server-only";
import { Pool } from "pg";

import { databaseUrl } from "./env";
import type { Db } from "./query";

// Kept across hot reloads in development, which would otherwise open a new pool each time.
const store = globalThis as typeof globalThis & { echidnaPool?: Pool };

/**
 * The app's connections to Postgres, opened on first use.
 * @returns The shared pool.
 */
export const db = (): Pool & Db => {
  if (!store.echidnaPool) {
    store.echidnaPool = new Pool({ connectionString: databaseUrl(), max: 5 });
    // An idle connection the server closes is replaced on the next query; unhandled, it would end the process.
    store.echidnaPool.on("error", (e) => console.error("Database connection lost:", e.message));
  }
  return store.echidnaPool as Pool & Db;
};
