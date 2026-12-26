import { after, type NextRequest } from "next/server";

import { readInput, refuse, visitorKey } from "@/lib/server/request";
import { allow, forgetOldLimits } from "@/lib/server/rateLimit";
import { sendConfirm } from "@/lib/waitlist/emails";
import { joinInput } from "@/lib/waitlist/input";
import { join } from "@/lib/waitlist/store";
import { db } from "@/lib/server/db";

const HOUR = 60 * 60;

/**
 * Joins the waitlist. The answer is the same whether or not the address was already on it, so it can't be used to find
 * out who is.
 */
export const POST = async (request: NextRequest) => {
  const input = await readInput(request, joinInput);
  if (!input) return refuse("email", 400);
  const accepted = Response.json({ ok: true }, { status: 202 });
  if (input.website) return accepted;

  try {
    if (!(await allow(db(), `join:ip:${visitorKey(request)}`, 10, HOUR)))
      return refuse("limited", 429);
    // Quietly, as saying so would tell a stranger someone else has been trying this address.
    if (!(await allow(db(), `join:to:${input.email}`, 3, HOUR))) return accepted;
    const entry = await join(db(), input);
    after(async () => {
      try {
        if (entry) await sendConfirm(input.email, input.locale, entry.id, entry.token);
        await forgetOldLimits(db());
      } catch (error) {
        console.error("Waitlist confirmation email failed:", error);
      }
    });
    return accepted;
  } catch (error) {
    console.error("Joining the waitlist failed:", error);
    return refuse("failed", 500);
  }
};
