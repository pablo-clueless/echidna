import { getTranslations } from "next-intl/server";
import { cn } from "cn";

import { LocaleSelect } from "@/components/app/LocaleSelect";
import { ThemeToggle } from "@/components/app/ThemeToggle";
import { Link } from "@/i18n/navigation";
import { ArrowLink } from "./ArrowLink";

const shell = "mx-auto w-full max-w-[88rem] px-4 sm:px-6 lg:px-8";

export const LogoMark = ({ className }: { className?: string }) => (
  <svg
    viewBox="0 0 16 16"
    className={className}
    fill="none"
    stroke="currentColor"
    strokeWidth={1.8}
    strokeLinecap="round"
  >
    <path d="M2 11 L5 5 L8 11 L11 5 L14 11" />
  </svg>
);

export const SiteHeader = async () => {
  const t = await getTranslations("Home");

  return (
    <header className="band-paper border-b">
      <div className={cn(shell, "flex h-14 items-stretch")}>
        <Link
          href="/"
          className="bg-signal text-signal-foreground! flex items-center gap-2 px-4 text-sm font-semibold tracking-tight no-underline sm:px-5"
        >
          <LogoMark className="size-4" />
          Echidna
        </Link>

        <div className="ml-auto flex items-center gap-1">
          <LocaleSelect />
          <ThemeToggle />
          <Link
            href="/sign-in"
            className="hover:text-muted-foreground! text-foreground! ml-2 text-sm font-medium no-underline transition-colors"
          >
            {t("signIn")}
          </Link>
          <ArrowLink
            href="/waitlist"
            size="sm"
            className="ml-2 hidden min-w-40 justify-between sm:inline-flex"
          >
            {t("joinWaitlist")}
          </ArrowLink>
        </div>
      </div>
    </header>
  );
};
