import { getTranslations } from "next-intl/server";
import * as rootParams from "next/root-params";
import { connection } from "next/server";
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

/** The studio, for people who are signed in; everyone else is asked to sign in or up. */
const StudioPage = async () => {
  // Never cached: who may see it depends on the request.
  await connection();
  if (studioOpen()) return <StudioShell />;
  const who = await viewer();
  if (who) return <StudioShell userId={who.userId} />;
  return redirect({ href: "/sign-in", locale: await currentLocale() });
};

export default StudioPage;
