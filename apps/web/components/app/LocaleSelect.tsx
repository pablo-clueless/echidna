"use client";

import { hasLocale, useLocale, useTranslations } from "next-intl";
import { useTransition } from "react";
import { Globe } from "lucide-react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { usePathname, useRouter } from "@/i18n/navigation";
import { localeNames, routing } from "@/i18n/routing";
import { cn } from "@/lib/utils";

type Props = {
  /** Shows only a globe on phones, where the language's name wouldn't fit. */
  compact?: boolean;
};

export const LocaleSelect = ({ compact = false }: Props) => {
  const t = useTranslations("Preferences");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();

  const change = (next: string) => {
    if (!hasLocale(routing.locales, next)) return;
    startTransition(() => router.replace(pathname, { locale: next }));
  };

  return (
    <Select value={locale} onValueChange={change} disabled={pending}>
      <SelectTrigger
        size="sm"
        aria-label={t("language")}
        className={cn(
          "h-7 min-w-37.5 gap-1 px-2 text-xs",
          compact &&
            "max-sm:min-w-0 max-sm:border-transparent max-sm:px-1.5 max-sm:[&>svg:last-child]:hidden",
        )}
      >
        {compact && <Globe aria-hidden className="size-4 sm:hidden" />}
        <span className={cn(compact && "max-sm:sr-only")}>
          <SelectValue />
        </span>
      </SelectTrigger>
      <SelectContent align="end" className="w-37.5">
        {routing.locales.map((l) => (
          <SelectItem key={l} value={l} lang={l} className="text-xs">
            {localeNames[l]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};
