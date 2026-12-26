import { getTranslations } from "next-intl/server";
import * as rootParams from "next/root-params";
import { hasLocale } from "next-intl";
import type { Metadata } from "next";

import { StudioShell } from "@/components/studio/StudioShell";
import { shareMetadata, SITE_NAME } from "@/lib/site";
import { currentLocale } from "@/i18n/locale";
import { studioOpen } from "@/lib/server/env";
import { redirect } from "@/i18n/navigation";
import { viewer } from "@/lib/server/auth";
import { routing } from "@/i18n/routing";

export const generateMetadata = async (): Promise<Metadata> => {
  const locale = await rootParams.locale();
  if (!hasLocale(routing.locales, locale)) return {};
  const [t, tMeta] = await Promise.all([getTranslations("Studio"), getTranslations("Metadata")]);
  return {
    title: t("title"),
    ...shareMetadata({
      locale,
      path: "/studio",
      title: `${t("title")} · ${SITE_NAME}`,
      description: tMeta("description"),
      imageAlt: tMeta("imageAlt"),
    }),
  };
};

/** The studio, for people who have been invited; everyone else is shown the waitlist. */
const StudioPage = async () => {
  if (studioOpen()) return <StudioShell />;
  if (await viewer()) return <StudioShell signedIn />;
  return redirect({ href: "/waitlist", locale: await currentLocale() });
};

export default StudioPage;
