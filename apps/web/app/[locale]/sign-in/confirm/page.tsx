import { getTranslations } from "next-intl/server";
import type { Metadata } from "next";

import { MessagePage } from "@/components/app/MessagePage";
import { Button } from "@/components/ui/button";
import { currentLocale } from "@/i18n/locale";

export const metadata: Metadata = { robots: { index: false }, referrer: "no-referrer" };

type Props = { searchParams: Promise<{ token?: string | string[] }> };

/** Where a sign-in email leads. The button uses the link up, so a mail scanner opening the page doesn't. */
const ConfirmSignInPage = async ({ searchParams }: Props) => {
  const [{ token }, t, locale] = await Promise.all([
    searchParams,
    getTranslations("SignIn"),
    currentLocale(),
  ]);
  return (
    <MessagePage title={t("confirmTitle")}>
      <form action="/api/auth/magic-link/verify">
        <input type="hidden" name="token" value={typeof token === "string" ? token : ""} />
        <input type="hidden" name="callbackURL" value={`/${locale}/studio`} />
        <input type="hidden" name="errorCallbackURL" value={`/${locale}/sign-in`} />
        <Button type="submit" size="lg">
          {t("confirmButton")}
        </Button>
      </form>
    </MessagePage>
  );
};

export default ConfirmSignInPage;
