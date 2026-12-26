import { getTranslations } from "next-intl/server";

import { MessagePage } from "@/components/app/MessagePage";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

const NotFound = async () => {
  const t = await getTranslations("Errors.notFound");
  return (
    <MessagePage title={t("title")} body={t("body")}>
      <Button asChild>
        <Link href="/">{t("home")}</Link>
      </Button>
    </MessagePage>
  );
};

export default NotFound;
