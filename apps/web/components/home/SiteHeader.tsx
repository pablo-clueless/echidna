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
          className="bg-signal text-signal-foreground! flex items-center gap-2 px-3 text-sm font-semibold tracking-tight no-underline sm:px-5"
        >
          <LogoMark className="size-4" />
          Echidna
        </Link>

        <div className="ml-auto flex items-center gap-1">
          <LocaleSelect compact />
          <ThemeToggle />
          <ArrowLink
            href="/studio"
            size="sm"
            // The smallest phones have no room for the arrow once a fallback font runs wide.
            className="justify-between whitespace-nowrap max-[359px]:pr-2 max-sm:gap-2 max-sm:pl-2 max-sm:text-xs sm:ml-2 sm:min-w-40 max-[359px]:[&>span]:hidden"
          >
            {t("openStudio")}
          </ArrowLink>
        </div>
      </div>
    </header>
  );
};
