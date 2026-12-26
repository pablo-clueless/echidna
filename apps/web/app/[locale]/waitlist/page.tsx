import { getTranslations } from "next-intl/server";
import type { Metadata } from "next";

import { AccountPage } from "@/components/account/AccountPage";
import { EmailForm } from "@/components/account/EmailForm";
import { shareMetadata, SITE_NAME } from "@/lib/site";
import { currentLocale } from "@/i18n/locale";
import { Link } from "@/i18n/navigation";

export const generateMetadata = async (): Promise<Metadata> => {
  const [t, tMeta, locale] = await Promise.all([
    getTranslations("Waitlist"),
    getTranslations("Metadata"),
    currentLocale(),
  ]);
  return {
    title: t("title"),
    description: t("body"),
    ...shareMetadata({
      locale,
      path: "/waitlist",
      title: `${t("title")} · ${SITE_NAME}`,
      description: t("body"),
      imageAlt: tMeta("imageAlt"),
    }),
  };
};

const WaitlistPage = async () => {
  const [t, tSignIn] = await Promise.all([getTranslations("Waitlist"), getTranslations("SignIn")]);
  return (
    <AccountPage title={t("title")} body={t("body")}>
      <EmailForm
        endpoint="/api/v1/waitlist"
        submit={t("submit")}
        sentTitle={t("sentTitle")}
        sentBody={t("sentBody")}
        note={t("note")}
      >
        <p className="text-muted-foreground text-xs">{t("privacy")}</p>
      </EmailForm>
      <p className="text-muted-foreground border-t pt-6 text-sm">
        {t("invited")} <Link href="/sign-in">{tSignIn("title")}</Link>
      </p>
    </AccountPage>
  );
};

export default WaitlistPage;
