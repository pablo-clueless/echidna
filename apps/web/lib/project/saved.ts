import * as z from "zod";

import { PROJECT_FORMAT } from "@/lib/export/projectFile";
import type { Db } from "@/lib/server/query";

/** Largest project an account can hold, in characters of JSON. */
export const MAX_PROJECT = 512 * 1024;

/** What a browser sends to save: the project file, its new revision, and the revision it replaces, if any. */
export const saveInput = z.object({
  data: z.looseObject({
    format: z.literal(PROJECT_FORMAT),
    version: z.number(),
    project: z.looseObject({}),
  }),
  revision: z.uuid(),
  base: z.uuid().nullable(),
});

export type SavedProject = { data: unknown; revision: string; savedAt: Date | string };

/** The project saved in an account, or null. */
export const readProject = async (db: Db, userId: string): Promise<SavedProject | null> => {
  const { rows } = await db.query<SavedProject>(
    `select data, revision, saved_at as "savedAt" from project where user_id = $1`,
    [userId],
  );
  return rows[0] ?? null;
};

/**
 * Saves a project, unless the account holds another revision than the one it was made from.
 * @returns True when it was saved.
 */
export const saveProject = async (
  db: Db,
  userId: string,
  { data, revision, base }: z.output<typeof saveInput>,
): Promise<boolean> => {
  const { rows } = await db.query(
    base
      ? `update project set data = $2, revision = $3, saved_at = now()
         where user_id = $1 and revision = $4 returning user_id`
      : `insert into project (user_id, data, revision) values ($1, $2, $3)
         on conflict (user_id) do nothing returning user_id`,
    [userId, JSON.stringify(data), revision, ...(base ? [base] : [])],
  );
  return rows.length > 0;
};
