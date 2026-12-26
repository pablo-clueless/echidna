"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";

import { MessagePage } from "@/components/app/MessagePage";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

type Props = { error: unknown; retry: () => void };

/** Shown when a page crashes, inside the localised layout. */
const ErrorPage = ({ error, retry }: Props) => {
  const t = useTranslations("Errors");
  useEffect(() => console.error(error), [error]);

  return (
    <MessagePage title={t("crashed.title")} body={t("crashed.body")}>
      <Button onClick={retry}>{t("crashed.retry")}</Button>
      <Button asChild variant="outline">
        <Link href="/">{t("notFound.home")}</Link>
      </Button>
    </MessagePage>
  );
};

export default ErrorPage;
