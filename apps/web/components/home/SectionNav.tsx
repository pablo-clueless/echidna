"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";

const sections = ["swap", "checks", "build", "provenance"] as const;

type Section = (typeof sections)[number];

/**
 * Which section crosses the line a third of the way down the screen.
 * @returns The section being read, or null between and outside them.
 */
const useCurrentSection = (): Section | null => {
  const [current, setCurrent] = useState<Section | null>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          const id = target.id as Section;
          setCurrent((was) => (isIntersecting ? id : was === id ? null : was));
        }
      },
      { rootMargin: "-33% 0px -66% 0px" },
    );
    for (const id of sections) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, []);

  return current;
};

/** The home page's section links. Follows the hero, then sticks to the top once the site header has scrolled away. */
export const SectionNav = () => {
  const t = useTranslations("Home");
  const current = useCurrentSection();

  return (
    <div className="band-paper bg-background/95! sticky top-0 z-40 border-y backdrop-blur-md">
      <div className="mx-auto flex h-12 w-full max-w-352 items-stretch gap-4 px-4 sm:px-6 lg:px-8">
        <nav
          aria-label={t("sections.label")}
          className="flex min-w-full items-stretch overflow-x-auto border-x text-sm"
        >
          {sections.map((key) => (
            <a
              key={key}
              href={`#${key}`}
              aria-current={current === key ? "location" : undefined}
              className={cn(
                "text-muted-foreground hover:text-foreground! after:bg-signal relative flex flex-1 shrink-0 items-center justify-center border-r uppercase no-underline transition-colors after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:origin-left after:scale-x-0 after:transition-transform after:duration-300 last:border-r-0",
                current === key && "text-foreground! after:scale-x-100",
              )}
            >
              {t(`sections.${key}`)}
            </a>
          ))}
        </nav>
      </div>
    </div>
  );
};
