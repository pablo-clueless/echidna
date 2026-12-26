import { hasLocale } from "next-intl";
import * as z from "zod";

import { type AppLocale, routing } from "@/i18n/routing";
import { MAX_NOTE } from "./limits";

const locale = z
  .string()
  .optional()
  .transform((l): AppLocale => (hasLocale(routing.locales, l) ? l : routing.defaultLocale));

const email = z.string().trim().toLowerCase().max(254).pipe(z.email());

/** What the waitlist form sends. `website` is a field people don't see, so only a bot fills it in. */
export const joinInput = z.object({
  email,
  locale,
  note: z
    .string()
    .trim()
    .max(MAX_NOTE)
    .optional()
    .transform((n) => n || null),
  website: z.string().optional(),
});

export const signInInput = z.object({ email, locale });

/** What the back office's form for adding someone sends. */
export const addInput = z.object({ email, locale });

export const tokenInput = z.object({ token: z.string().min(1).max(200) });

export const leaveInput = z.object({ id: z.uuid(), signature: z.string().min(1).max(200) });
