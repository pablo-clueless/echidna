import type { NextRequest } from "next/server";

import { MAX_PROJECT, readProject, saveInput, saveProject } from "@/lib/project/saved";
import { readInput, refuse } from "@/lib/server/request";
import { viewer } from "@/lib/server/auth";
import { db } from "@/lib/server/db";

const answer = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** The signed-in person's saved project, or null. */
export const GET = async () => {
  try {
    const who = await viewer();
    return who ? answer(await readProject(db(), who.userId)) : refuse("invalid", 401);
  } catch (error) {
    console.error("Reading a project failed:", error);
    return refuse("failed", 500);
  }
};

/** Saves the signed-in person's project. When their account holds a newer one, answers 409 with that one instead. */
export const PUT = async (request: NextRequest) => {
  try {
    const who = await viewer();
    if (!who) return refuse("invalid", 401);
    const input = await readInput(request, saveInput, MAX_PROJECT);
    if (!input) return refuse("invalid", 400);
    if (await saveProject(db(), who.userId, input)) return answer({ ok: true });
    return answer(await readProject(db(), who.userId), 409);
  } catch (error) {
    console.error("Saving a project failed:", error);
    return refuse("failed", 500);
  }
};
