import type { Db } from "./query";

/**
 * Counts one attempt and says whether it is within the limit. Counts live in the database, as serverless instances share
 * no memory.
 * @param db - Database.
 * @param key - What is being limited, such as `join:ip:…`.
 * @param max - Attempts allowed in each window.
 * @param seconds - Length of the window.
 * @returns True while the attempt is allowed.
 */
export const allow = async (
  db: Db,
  key: string,
  max: number,
  seconds: number,
): Promise<boolean> => {
  const { rows } = await db.query<{ count: number }>(
    `insert into rate_limit as r (key, count, resets_at)
     values ($1, 1, now() + make_interval(secs => $2::double precision))
     on conflict (key) do update set
       count = case when r.resets_at <= now() then 1 else r.count + 1 end,
       resets_at = case when r.resets_at <= now() then excluded.resets_at else r.resets_at end
     returning count`,
    [key, seconds],
  );
  return (rows[0]?.count ?? Infinity) <= max;
};

/** Drops counts whose window is over. */
export const forgetOldLimits = async (db: Db): Promise<void> => {
  await db.query("delete from rate_limit where resets_at < now()");
};
