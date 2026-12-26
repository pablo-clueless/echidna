import * as rootParams from "next/root-params";
import { hasLocale } from "next-intl";

import { type AppLocale, routing } from "./routing";

/** The locale of the page being rendered on the server. */
export const currentLocale = async (): Promise<AppLocale> => {
  const locale = await rootParams.locale();
  return hasLocale(routing.locales, locale) ? locale : routing.defaultLocale;
};
