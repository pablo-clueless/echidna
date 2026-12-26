import { getTranslations } from "next-intl/server";
import type { Metadata } from "next";

import { AccountPage } from "@/components/account/AccountPage";
import { EmailForm } from "@/components/account/EmailForm";
import { Link, redirect } from "@/i18n/navigation";
import { currentLocale } from "@/i18n/locale";
import { viewer } from "@/lib/server/auth";

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getTranslations("SignIn"))("title"),
  robots: { index: false },
});

type Props = { searchParams: Promise<{ error?: string }> };

const SignInPage = async ({ searchParams }: Props) => {
  if (await viewer()) return redirect({ href: "/studio", locale: await currentLocale() });
  const [{ error }, t, tWaitlist] = await Promise.all([
    searchParams,
    getTranslations("SignIn"),
    getTranslations("Waitlist"),
  ]);
  return (
    <AccountPage title={t("title")} body={t("body")}>
      {error && (
        <p role="alert" className="text-status-fail-text text-sm">
          {t("expired")}
        </p>
      )}
      <EmailForm
        endpoint="/api/v1/sign-in"
        submit={t("submit")}
        sentTitle={t("sentTitle")}
        sentBody={t("sentBody")}
      />
      <p className="text-muted-foreground border-t pt-6 text-sm">
        {t("notInvited")} <Link href="/waitlist">{tWaitlist("title")}</Link>
      </p>
    </AccountPage>
  );
};

export default SignInPage;
