import "server-only";

import { SITE_URL } from "@/lib/site";

const MIN_SECRET = 32;

const required = (name: string): string => {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is not set. See apps/web/.env.example.`);
  return value;
};

/** Where links in emails lead: `APP_URL`, or the public site address. */
export const appUrl = (): string => (process.env.APP_URL?.trim() || SITE_URL).replace(/\/$/, "");

export const databaseUrl = (): string => required("DATABASE_URL");

/** The key that signs sessions and links and encrypts the admin's authenticator secret. */
export const authSecret = (): string => {
  const secret = required("BETTER_AUTH_SECRET");
  if (secret.length < MIN_SECRET) {
    throw new Error(`BETTER_AUTH_SECRET must be at least ${MIN_SECRET} characters.`);
  }
  return secret;
};

/** The one person who may use the back office, in lower case. Empty when nobody is set, which matches no one. */
export const adminEmail = (): string => process.env.ADMIN_EMAIL?.trim().toLowerCase() ?? "";

/**
 * Whether the studio skips the invitation check, for developing and testing it without a database. A hosted deployment
 * never does, whatever its settings say.
 */
export const studioOpen = (): boolean =>
  process.env.STUDIO_ACCESS === "open" && !process.env.VERCEL;
