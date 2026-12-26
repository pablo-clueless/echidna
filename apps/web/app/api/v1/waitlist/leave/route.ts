import type { NextRequest } from "next/server";

import { readInput, refuse } from "@/lib/server/request";
import { leaveSignature } from "@/lib/waitlist/emails";
import { leaveInput } from "@/lib/waitlist/input";
import { sameText } from "@/lib/server/crypto";
import { remove } from "@/lib/waitlist/store";
import { db } from "@/lib/server/db";

/** Deletes everything held about someone, from the button the link in their emails leads to. */
export const POST = async (request: NextRequest) => {
  const input = await readInput(request, leaveInput);
  if (!input) return refuse("invalid", 400);
  try {
    if (!sameText(input.signature, leaveSignature(input.id))) return refuse("invalid", 400);
    await remove(db(), input.id, "owner");
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Deleting someone's data failed:", error);
    return refuse("failed", 500);
  }
};
