import { hasLocale } from "next-intl";
import * as z from "zod";

import { type AppLocale, routing } from "@/i18n/routing";

const locale = z
  .string()
  .optional()
  .transform((l): AppLocale => (hasLocale(routing.locales, l) ? l : routing.defaultLocale));

const email = z.string().trim().toLowerCase().max(254).pipe(z.email());

/** What the sign-in form sends. `website` is a field people don't see, so only a bot fills it in. */
export const signInInput = z.object({ email, locale, website: z.string().optional() });

/** What the back office's form for adding someone sends. */
export const addInput = z.object({ email, locale });

export const deleteInput = z.object({ id: z.uuid(), signature: z.string().min(1).max(200) });
