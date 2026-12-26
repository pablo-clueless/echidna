import "server-only";
import { magicLink } from "better-auth/plugins";
import { betterAuth } from "better-auth";
import { headers } from "next/headers";

import { adminEmail, appUrl, authSecret } from "./env";
import { sendSignIn } from "@/lib/waitlist/emails";
import { hasAccess } from "@/lib/waitlist/store";
import { db } from "./db";

const DAY = 24 * 60 * 60;
const SIGN_IN_MINUTES = 15;

const create = () =>
  betterAuth({
    appName: "Echidna",
    baseURL: appUrl(),
    basePath: "/api/auth",
    secret: authSecret(),
    database: db(),
    trustedOrigins: [appUrl()],
    telemetry: { enabled: false },
    session: { expiresIn: 30 * DAY, updateAge: DAY },
    plugins: [
      magicLink({
        expiresIn: SIGN_IN_MINUTES * 60,
        storeToken: "hashed",
        sendMagicLink: ({ email, token, metadata }) => sendSignIn(email, token, metadata?.locale),
      }),
    ],
    databaseHooks: {
      user: {
        create: {
          // An invitation can be taken back between the link being sent and followed.
          before: async (user) => {
            if (!(await hasAccess(db(), user.email, adminEmail()))) return false;
          },
        },
      },
    },
  });

let instance: ReturnType<typeof create> | null = null;

/** Accounts and sessions, set up on first use so the app builds without a database. */
export const auth = () => (instance ??= create());

export type Viewer = { email: string; sessionId: string; admin: boolean };

/**
 * Who is signed in, if they still have access. Checked against the database on every request, so taking an invitation
 * back works at once.
 * @returns The person, or null.
 */
export const viewer = async (): Promise<Viewer | null> => {
  // First, so a build without the app's settings leaves these pages for request time instead of failing.
  const request = await headers();
  const session = await auth().api.getSession({ headers: request });
  if (!session?.user.emailVerified) return null;
  const email = session.user.email.toLowerCase();
  if (!(await hasAccess(db(), email, adminEmail()))) return null;
  return { email, sessionId: session.session.id, admin: email === adminEmail() };
};
