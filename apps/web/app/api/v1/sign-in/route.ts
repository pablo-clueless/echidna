import { after, type NextRequest } from "next/server";

import { readInput, refuse, visitorKey } from "@/lib/server/request";
import { signInInput } from "@/lib/waitlist/input";
import { hasAccess } from "@/lib/waitlist/store";
import { allow } from "@/lib/server/rateLimit";
import { adminEmail } from "@/lib/server/env";
import { auth } from "@/lib/server/auth";
import { db } from "@/lib/server/db";

const QUARTER_HOUR = 15 * 60;

/**
 * Emails a sign-in link to someone who has been invited. The answer never says whether the address has been, and the
 * work happens after it, so how long it takes doesn't either.
 */
export const POST = async (request: NextRequest) => {
  const input = await readInput(request, signInInput);
  if (!input) return refuse("email", 400);
  const { email, locale } = input;
  try {
    if (!(await allow(db(), `sign-in:ip:${visitorKey(request)}`, 10, QUARTER_HOUR))) {
      return refuse("limited", 429);
    }
    const { headers } = request;
    after(async () => {
      try {
        if (!(await hasAccess(db(), email, adminEmail()))) return;
        if (!(await allow(db(), `sign-in:to:${email}`, 3, QUARTER_HOUR))) return;
        await auth().api.signInMagicLink({ body: { email, metadata: { locale } }, headers });
      } catch (error) {
        console.error("Sign-in email failed:", error);
      }
    });
    return Response.json({ ok: true }, { status: 202 });
  } catch (error) {
    console.error("Signing in failed:", error);
    return refuse("failed", 500);
  }
};
