import { after, type NextRequest } from "next/server";

import { readInput, refuse, visitorKey } from "@/lib/server/request";
import { allow, forgetOldLimits } from "@/lib/server/rateLimit";
import { signInInput } from "@/lib/members/input";
import { hasAccess } from "@/lib/members/store";
import { adminEmail } from "@/lib/server/env";
import { auth } from "@/lib/server/auth";
import { db } from "@/lib/server/db";

const QUARTER_HOUR = 15 * 60;
const DAY = 24 * 60 * 60;

/**
 * Emails a link that signs someone in, making their account the first time. The answer never says whether the address
 * has an account or is blocked, and the work happens after it, so how long it takes doesn't either.
 */
export const POST = async (request: NextRequest) => {
  const input = await readInput(request, signInInput);
  if (!input) return refuse("email", 400);
  const { email, locale } = input;
  const accepted = Response.json({ ok: true }, { status: 202 });
  if (input.website) return accepted;
  try {
    // Anyone can ask for an email to any address, so both the sender and the inbox are limited by the day too. The
    // sender's limit leaves room for a class on one network.
    const ip = visitorKey(request);
    if (
      !(await allow(db(), `sign-in:ip:${ip}`, 40, QUARTER_HOUR)) ||
      !(await allow(db(), `sign-in:ip-day:${ip}`, 150, DAY))
    ) {
      return refuse("limited", 429);
    }
    const { headers } = request;
    after(async () => {
      try {
        if (!(await hasAccess(db(), email, adminEmail()))) return;
        if (!(await allow(db(), `sign-in:to:${email}`, 3, QUARTER_HOUR))) return;
        if (!(await allow(db(), `sign-in:to-day:${email}`, 12, DAY))) return;
        await auth().api.signInMagicLink({ body: { email, metadata: { locale } }, headers });
        await forgetOldLimits(db());
      } catch (error) {
        console.error("Sign-in email failed:", error);
      }
    });
    return accepted;
  } catch (error) {
    console.error("Signing in failed:", error);
    return refuse("failed", 500);
  }
};
