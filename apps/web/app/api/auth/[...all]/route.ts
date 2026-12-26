import type { NextRequest } from "next/server";

import { auth } from "@/lib/server/auth";

/** The only parts of Better Auth the browser needs. Its other endpoints stay unreachable. */
const OPEN = new Set(["GET /api/auth/magic-link/verify", "POST /api/auth/sign-out"]);

const handle = (request: NextRequest) =>
  OPEN.has(`${request.method} ${request.nextUrl.pathname}`)
    ? auth().handler(request)
    : new Response(null, { status: 404 });

export { handle as GET, handle as POST };
