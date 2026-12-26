import { getTranslations } from "next-intl/server";
import type { Metadata } from "next";

import { LinkAction } from "@/components/account/LinkAction";
import { MessagePage } from "@/components/app/MessagePage";

export const metadata: Metadata = { robots: { index: false }, referrer: "no-referrer" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const text = (value: string | string[] | undefined) => (typeof value === "string" ? value : "");

const DeleteDataPage = async ({ searchParams }: Props) => {
  const [query, t, tForms] = await Promise.all([
    searchParams,
    getTranslations("DeleteData"),
    getTranslations("Forms"),
  ]);
  return (
    <MessagePage title={t("title")} body={t("body")}>
      <LinkAction
        endpoint="/api/v1/account/delete"
        data={{ id: text(query.id), signature: text(query.signature) }}
        button={t("button")}
        done={t("done")}
        invalid={t("invalid")}
        failed={tForms("failed")}
        destructive
      />
    </MessagePage>
  );
};

export default DeleteDataPage;
