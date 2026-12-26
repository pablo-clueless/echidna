import type { NextRequest } from "next/server";

import { readInput, refuse } from "@/lib/server/request";
import { tokenInput } from "@/lib/waitlist/input";
import { confirm } from "@/lib/waitlist/store";
import { db } from "@/lib/server/db";

/** Confirms an address on the waitlist, from the button its emailed link leads to. */
export const POST = async (request: NextRequest) => {
  const input = await readInput(request, tokenInput);
  if (!input) return refuse("invalid", 400);
  try {
    return (await confirm(db(), input.token))
      ? Response.json({ ok: true })
      : refuse("invalid", 410);
  } catch (error) {
    console.error("Confirming an address failed:", error);
    return refuse("failed", 500);
  }
};
