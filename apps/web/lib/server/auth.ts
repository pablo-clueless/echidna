import "server-only";
import { magicLink } from "better-auth/plugins";
import { betterAuth } from "better-auth";
import { headers } from "next/headers";
import { hasLocale } from "next-intl";

import { hasAccess, register } from "@/lib/members/store";
import { adminEmail, appUrl, authSecret } from "./env";
import { sendSignIn } from "@/lib/members/emails";
import { routing } from "@/i18n/routing";
import { db } from "./db";

const DAY = 24 * 60 * 60;
const SIGN_IN_MINUTES = 15;

/** The language of the page a sign-in link leads to, which is the one the person signed up in. */
const localeOf = (callback: unknown) => {
  const locale = typeof callback === "string" ? callback.split("/")[1] : undefined;
  return hasLocale(routing.locales, locale) ? locale : routing.defaultLocale;
};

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
        // Its default of 5 would stop a class signing in from one network. Tokens are far too long to guess.
        rateLimit: { window: 60, max: 100 },
        sendMagicLink: ({ email, token, metadata }) => sendSignIn(email, token, metadata?.locale),
      }),
    ],
    databaseHooks: {
      user: {
        create: {
          // Someone can be blocked between the link being sent and followed.
          before: async (user) => {
            if (!(await hasAccess(db(), user.email, adminEmail()))) return false;
          },
          after: async (user, context) => {
            if (user.email.toLowerCase() === adminEmail()) return;
            const locale = localeOf(context?.query?.callbackURL);
            await register(db(), { email: user.email, locale });
          },
        },
      },
    },
  });

let instance: ReturnType<typeof create> | null = null;

/** Accounts and sessions, set up on first use so the app builds without a database. */
export const auth = () => (instance ??= create());

export type Viewer = { userId: string; email: string; sessionId: string; admin: boolean };

/**
 * Who is signed in, if they still have access. Checked against the database on every request, so blocking someone
 * works at once.
 * @returns The person, or null.
 */
export const viewer = async (): Promise<Viewer | null> => {
  // First, so a build without the app's settings leaves these pages for request time instead of failing.
  const request = await headers();
  const session = await auth().api.getSession({ headers: request });
  if (!session?.user.emailVerified) return null;
  const email = session.user.email.toLowerCase();
  if (!(await hasAccess(db(), email, adminEmail()))) return null;
  return {
    userId: session.user.id,
    email,
    sessionId: session.session.id,
    admin: email === adminEmail(),
  };
};
