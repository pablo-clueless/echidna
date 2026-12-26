import {
  AlarmClock,
  ArrowDownRight,
  CircuitBoard,
  Cpu,
  Monitor,
  Thermometer,
  Volume2,
} from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import type { CSSProperties, ReactNode } from "react";
import { parts, partsById } from "@echidna/library";
import * as rootParams from "next/root-params";
import { hasLocale } from "next-intl";
import type { Metadata } from "next";

import { AssemblyHero } from "@/components/home/assembly/AssemblyHero";
import { LogoMark, SiteHeader } from "@/components/home/SiteHeader";
import { VerdictTicker } from "@/components/home/VerdictTicker";
import { SmoothScroll } from "@/components/home/SmoothScroll";
import { AUTHOR, shareMetadata, SITE_NAME } from "@/lib/site";
import { TypeHeading } from "@/components/home/TypeHeading";
import { SectionNav } from "@/components/home/SectionNav";
import { PixelField } from "@/components/home/PixelField";
import { ArrowLink } from "@/components/home/ArrowLink";
import { LineIcon } from "@/components/home/LineIcon";
import { SwapDemo } from "@/components/home/SwapDemo";
import { localeNames, routing } from "@/i18n/routing";
import { CountUp } from "@/components/home/CountUp";
import { Reveal } from "@/components/home/Reveal";
import { InView } from "@/components/home/InView";
import { Badge } from "@/components/ui/badge";
import { partOffered } from "@/lib/features";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

const checks = ["connects", "powered", "cool"] as const;

const builds = [
  { key: "projects", icon: AlarmClock },
  { key: "boards", icon: Cpu },
  { key: "sensors", icon: Thermometer },
  { key: "displays", icon: Monitor },
  { key: "buzzers", icon: Volume2 },
  { key: "circuits", icon: CircuitBoard },
] as const;

const stats = [
  { key: "parts", value: parts.filter((p) => partOffered(p)).length },
  { key: "checks", value: checks.length },
  { key: "sources", value: 2 },
  { key: "languages", value: routing.locales.length },
] as const;

/** Supply currents shown as examples of provenance, read from the library so they match the studio. */
const specRows = (
  [
    { key: "display", specId: "oled-ssd1306" },
    { key: "sensor", specId: "bme280" },
    { key: "buzzer", specId: "buzzer-module-passive" },
  ] as const
).flatMap(({ key, specId }) => {
  const current = partsById.get(specId)?.supply?.current;
  return current && current.source !== "teardown"
    ? [{ key, milliamps: current.value * 1000, source: current.source }]
    : [];
});

const sourceBadge = {
  datasheet: "border-foreground/30",
  estimated: "border-dashed border-foreground/45 italic",
} as const;

/** Content width shared by every band; rules and fills run full-bleed outside it. */
const shell = "mx-auto w-full max-w-[88rem] px-4 sm:px-6 lg:px-8";
const eyebrow = "font-mono text-[11px] tracking-[0.18em] text-muted-foreground uppercase";

const rise = (delay: number): CSSProperties => ({ animationDelay: `${delay}ms` });

const plain = (chunks: ReactNode) => chunks;

const Caret = ({ className }: { className?: string }) => (
  <span
    aria-hidden
    className={cn(
      "bg-signal motion-safe:animate-caret ml-[0.08em] inline-block h-[0.8em] w-[0.1em] translate-y-[0.06em]",
      className,
    )}
  />
);

type SectionHeadProps = { index: number; label: string; heading: string; lead: string };

/** Big typed heading on the left, lead pinned to the right edge: the rhythm every band opens with. */
const SectionHead = ({ index, label, heading, lead }: SectionHeadProps) => (
  <div className="grid gap-6 pt-24 pb-12 lg:grid-cols-[1.4fr_1fr] lg:items-end lg:gap-16 lg:pt-36 lg:pb-16">
    <div>
      <p className={eyebrow}>
        <span aria-hidden className="text-foreground">{`// 0${index}`}</span> · {label}
      </p>
      <TypeHeading
        text={heading}
        className="mt-5 text-3xl leading-[1.05] font-semibold tracking-[-0.035em] text-balance sm:text-4xl lg:text-5xl"
      />
    </div>
    <Reveal delay={200} className="lg:max-w-md lg:justify-self-end">
      <p className="text-muted-foreground text-base leading-relaxed">{lead}</p>
    </Reveal>
  </div>
);

export const generateMetadata = async (): Promise<Metadata> => {
  const locale = await rootParams.locale();
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations("Metadata");
  return {
    title: { absolute: SITE_NAME },
    description: t("description"),
    ...shareMetadata({ locale, description: t("description"), imageAlt: t("imageAlt") }),
  };
};

const HomePage = async () => {
  const t = await getTranslations("Home");
  const format = await getFormatter();
  const languages = routing.locales.map((l) => ({ code: l, name: localeNames[l] }));

  return (
    <div className="home band-paper flex min-h-full flex-col">
      <SmoothScroll />
      <SiteHeader />
      <main className="flex-1">
        <section className="band-paper">
          <div className={cn(shell, "py-8 lg:py-12")}>
            <div className="grid grid-cols-2 border-t border-l *:border-r *:border-b lg:grid-cols-6">
              <div className="col-span-2 flex min-h-80 flex-col justify-between gap-10 p-6 sm:p-8 lg:col-span-3 lg:col-start-1 lg:row-span-2 lg:row-start-1">
                <p className={cn(eyebrow, "motion-safe:animate-rise")} style={rise(0)}>
                  {t("hero.tagline")}
                </p>
                <h1 className="text-4xl leading-none font-semibold tracking-[-0.04em] text-balance sm:text-5xl xl:text-6xl">
                  <span className="motion-safe:animate-rise block" style={rise(80)}>
                    {t.rich("hero.titleTop", { mark: plain })}
                  </span>
                  <span
                    className="text-muted-foreground motion-safe:animate-rise block"
                    style={rise(160)}
                  >
                    {t.rich("hero.titleBottom", { mark: plain })}
                    <Caret />
                  </span>
                </h1>
              </div>
              <div
                className="motion-safe:animate-rise col-span-2 lg:col-span-3 lg:col-start-4 lg:row-span-3 lg:row-start-1"
                style={rise(240)}
              >
                <AssemblyHero bare />
              </div>
              <div
                className="motion-safe:animate-rise col-span-2 flex items-end p-6 sm:p-8 lg:col-span-2 lg:col-start-2 lg:row-start-3"
                style={rise(300)}
              >
                <p className="text-muted-foreground max-w-md text-sm leading-relaxed">
                  {t("hero.lead")}
                </p>
              </div>
              <div className="min-h-36 lg:col-start-1 lg:row-start-3">
                <PixelField seed={3} />
              </div>
              <a
                href="#checks"
                className="group/down hover:bg-muted flex min-h-36 flex-col justify-between p-5 no-underline transition-colors lg:col-start-3 lg:row-start-4"
              >
                <ArrowDownRight className="size-6 transition-transform duration-500 ease-[cubic-bezier(0.2,0.7,0.2,1)] group-hover/down:translate-x-1.5 group-hover/down:translate-y-1.5" />
                <span className="text-sm font-medium">{t("hero.secondary")}</span>
              </a>
              <Link
                href="/studio"
                className="group/go bg-signal text-signal-foreground! relative col-span-2 flex min-h-44 flex-col justify-between overflow-hidden p-5 no-underline lg:col-span-2 lg:col-start-1 lg:row-start-4"
              >
                <span className="max-w-56 text-base leading-tight font-semibold tracking-tight">
                  {t("hero.slogan")}
                </span>
                <span className="flex items-center gap-2 text-sm font-medium">
                  {t("openStudio")}
                  <span
                    aria-hidden
                    className="transition-transform duration-300 group-hover/go:translate-x-1"
                  >
                    →
                  </span>
                </span>
                <span
                  aria-hidden
                  className="bg-signal-foreground absolute right-5 bottom-5 size-3 transition-all duration-500 ease-[cubic-bezier(0.6,0,0.2,1)] group-hover/go:size-9 group-hover/go:rotate-90"
                />
              </Link>
              <div className="min-h-36 lg:col-start-4 lg:row-start-4">
                <VerdictTicker />
              </div>
              <div className="grid min-h-36 place-items-center lg:col-start-5 lg:row-start-4">
                <svg
                  aria-hidden
                  viewBox="0 0 16 16"
                  className="w-2/5 overflow-visible"
                  fill="none"
                  strokeLinecap="round"
                >
                  <path
                    d="M2 11 L5 5 L8 11 L11 5 L14 11"
                    pathLength={1}
                    strokeDasharray="1"
                    strokeWidth={1.6}
                    className="stroke-foreground motion-safe:animate-draw"
                    style={{ animationDelay: "500ms", animationDuration: "1.6s" }}
                  />
                </svg>
              </div>

              <div className="hidden min-h-36 lg:col-start-6 lg:row-start-4 lg:block">
                <PixelField seed={11} cols={5} />
              </div>
            </div>
          </div>
        </section>
        <SectionNav />
        <section className="band-ink">
          <div className={cn(shell, "grid sm:grid-cols-2 lg:grid-cols-4")}>
            {stats.map(({ key, value }) => (
              <InView
                key={key}
                className={cn(
                  "relative flex min-h-64 flex-col justify-between gap-12 border-b py-8 pl-5 sm:min-h-80 lg:min-h-104 lg:border-b-0",
                  "before:bg-signal border-l before:absolute before:inset-y-0 before:-left-px before:w-px before:origin-top before:transition-transform before:duration-[1.6s] before:ease-[cubic-bezier(0.6,0,0.2,1)]",
                  "data-[phase=hidden]:before:scale-y-0",
                )}
              >
                <div>
                  <CountUp
                    value={value}
                    className="block text-5xl font-semibold tracking-tighter tabular-nums lg:text-7xl"
                  />
                  <p className={cn(eyebrow, "mt-3")}>{t(`stats.${key}.label`)}</p>
                </div>
                <p className="text-muted-foreground max-w-[16rem] text-sm leading-relaxed">
                  {t(`stats.${key}.body`)}
                </p>
              </InView>
            ))}
          </div>
        </section>
        <section id="swap" className="band-paper scroll-mt-12">
          <div className={shell}>
            <SectionHead
              index={1}
              label={t("sections.swap")}
              heading={t("swap.heading")}
              lead={t("swap.lead")}
            />
          </div>
          <div className="border-y">
            <div className={cn(shell, "grid lg:grid-cols-[1fr_minmax(0,36rem)_1fr]")}>
              <div aria-hidden className="hatch-v hidden border-r lg:block" />
              <Reveal className="py-10 lg:px-10 lg:py-16">
                <SwapDemo />
              </Reveal>
              <div aria-hidden className="hatch-h hidden border-l lg:block" />
            </div>
          </div>
        </section>
        <section id="checks" className="band-ink scroll-mt-12">
          <div className={shell}>
            <SectionHead
              index={2}
              label={t("sections.checks")}
              heading={t("checks.heading")}
              lead={t("checks.lead")}
            />
          </div>
          <div className="border-t">
            <div className={cn(shell, "grid sm:grid-cols-3")}>
              {checks.map((key, i) => (
                <Reveal key={key} delay={i * 120} className="sm:first:*:pl-0 sm:last:*:border-r-0">
                  <div className="group/check flex h-full min-h-96 flex-col justify-between gap-8 border-b py-8 transition-colors duration-500 sm:border-r sm:border-b-0 sm:px-6 lg:min-h-120 lg:px-8">
                    <div className="flex items-baseline justify-between gap-4">
                      <h3 className="text-lg font-medium tracking-tight lg:text-xl">
                        {t(`checks.${key}.title`)}
                      </h3>
                      <span className="text-muted-foreground font-mono text-xs">{`0${i + 1}`}</span>
                    </div>
                    <LineIcon
                      kind={key}
                      className="text-signal mx-auto size-28 transition-transform duration-700 ease-[cubic-bezier(0.2,0.7,0.2,1)] group-hover/check:scale-110 lg:size-36"
                    />
                    <p className="text-muted-foreground max-w-xs text-sm leading-relaxed">
                      {t(`checks.${key}.body`)}
                    </p>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
        <section id="build" className="band-paper scroll-mt-12">
          <div className={shell}>
            <SectionHead
              index={3}
              label={t("sections.build")}
              heading={t("build.heading")}
              lead={t("build.lead")}
            />
            <ul className="mb-24 border-t lg:mb-36">
              {builds.map(({ key, icon: Icon }, i) => (
                <li key={key} className="border-b">
                  <Reveal delay={i * 60}>
                    <div className="group/row before:bg-muted relative grid grid-cols-[3.5rem_1fr] items-center gap-x-5 gap-y-1 before:absolute before:inset-0 before:origin-left before:scale-x-0 before:transition-transform before:duration-500 before:ease-[cubic-bezier(0.6,0,0.2,1)] hover:before:scale-x-100 sm:grid-cols-[4.5rem_1.1fr_1fr_auto] sm:gap-x-8">
                      <span className="bg-background group-hover/row:bg-signal group-hover/row:text-signal-foreground relative row-span-2 grid aspect-square place-items-center border transition-colors duration-300 group-hover/row:border-transparent sm:row-span-1">
                        <Icon className="size-6 transition-transform duration-500 group-hover/row:scale-110 group-hover/row:-rotate-6" />
                      </span>
                      <h3 className="relative text-xl font-semibold tracking-[-0.03em] transition-transform duration-500 ease-[cubic-bezier(0.2,0.7,0.2,1)] group-hover/row:translate-x-2 sm:text-3xl lg:text-4xl">
                        {t(`build.${key}.name`)}
                      </h3>
                      <p className="text-muted-foreground relative text-sm sm:text-base">
                        {t(`build.${key}.examples`)}
                      </p>
                      <span className="text-muted-foreground relative hidden pr-2 font-mono text-xs sm:block">{`0${i + 1}`}</span>
                    </div>
                  </Reveal>
                </li>
              ))}
            </ul>
          </div>
        </section>
        <section id="provenance" className="band-ink scroll-mt-12">
          <div className={shell}>
            <SectionHead
              index={4}
              label={t("sections.provenance")}
              heading={t("provenance.heading")}
              lead={t("provenance.lead")}
            />
            <ul className="mb-24 border-t lg:mb-36">
              {specRows.map(({ key, milliamps, source }, i) => (
                <li key={key} className="border-b">
                  <Reveal delay={i * 90}>
                    <div className="group/spec grid grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-2 py-5 sm:grid-cols-[auto_1fr_auto_8rem] sm:gap-x-8 sm:py-7">
                      <span
                        aria-hidden
                        className="bg-signal h-5 w-0.75 transition-[height] duration-300 group-hover/spec:h-9"
                      />
                      <span className="text-base sm:text-lg">{t(`provenance.rows.${key}`)}</span>
                      <span className="font-mono text-xl tabular-nums sm:text-3xl">
                        {`${format.number(milliamps, { maximumFractionDigits: 1 })} mA`}
                      </span>
                      <Badge
                        variant="outline"
                        className={cn(
                          "col-start-2 w-24 justify-center sm:col-start-auto sm:justify-self-end",
                          sourceBadge[source],
                        )}
                      >
                        {t(`provenance.${source}`)}
                      </Badge>
                    </div>
                  </Reveal>
                </li>
              ))}
            </ul>
          </div>
        </section>
        <section className="band-paper overflow-hidden py-24 lg:py-32">
          <div className={cn(shell, "flex flex-col items-center text-center")}>
            <TypeHeading
              text={t("languages.heading")}
              className="text-3xl font-semibold tracking-[-0.035em] text-balance sm:text-4xl lg:text-5xl"
            />
            <Reveal delay={200}>
              <p className="text-muted-foreground mt-4 max-w-md text-base">{t("languages.lead")}</p>
            </Reveal>
          </div>
          <div className="group/marquee mt-14 mask-[linear-gradient(90deg,transparent,black_12%,black_88%,transparent)]">
            <ul
              aria-hidden
              className="motion-safe:animate-marquee group-hover/marquee:paused flex w-max gap-3"
            >
              {[0, 1, 2, 3].flatMap((round) =>
                languages.map(({ code, name }) => (
                  <li
                    key={`${round}-${code}`}
                    lang={code}
                    className="bg-card hover:bg-signal hover:text-signal-foreground flex h-20 min-w-48 items-center justify-center gap-3 border px-8 text-base font-medium transition-colors duration-300"
                  >
                    <span className="font-mono text-[10px] tracking-[0.18em] uppercase opacity-60">
                      {code}
                    </span>
                    {name}
                  </li>
                )),
              )}
            </ul>
          </div>
        </section>
        <section className="grid lg:grid-cols-2">
          <div className="bg-signal text-signal-foreground flex min-h-80 flex-col justify-between gap-12 px-4 py-14 sm:px-6 lg:py-20 lg:pr-12 lg:pl-[max(2rem,calc((100vw-88rem)/2+2rem))]">
            <p className="font-mono text-[11px] tracking-[0.18em] uppercase">{`// ${t("cta.eyebrow")}`}</p>
            <TypeHeading
              text={t("cta.heading")}
              block="var(--home-signal-foreground)"
              className="max-w-xl text-4xl leading-none font-semibold tracking-[-0.04em] text-balance lg:text-6xl"
            />
          </div>
          <div className="band-ink flex flex-col items-start justify-end gap-8 px-4 py-14 sm:px-6 lg:px-12 lg:py-20">
            <p className="text-muted-foreground max-w-md text-base leading-relaxed">
              {t("cta.body")}
            </p>
            <ArrowLink href="/studio">{t("openStudio")}</ArrowLink>
          </div>
        </section>
      </main>
      <footer className="band-ink border-t">
        <div className={cn(shell, "flex flex-col gap-16 py-14 lg:py-20")}>
          <p className="max-w-4xl text-3xl leading-none font-semibold tracking-[-0.04em] text-balance sm:text-5xl lg:text-6xl">
            {t.rich("hero.titleTop", { mark: plain })}{" "}
            <span className="text-muted-foreground">
              {t.rich("hero.titleBottom", { mark: plain })}
            </span>
            <Caret />
          </p>
          <div className="text-muted-foreground flex flex-wrap items-end justify-between gap-6 border-t pt-6 text-xs">
            <span className="text-foreground flex items-center gap-2 text-sm font-semibold">
              <span className="bg-signal text-signal-foreground grid size-6 place-items-center">
                <LogoMark className="size-3.5" />
              </span>
              Echidna
            </span>
            <span>{t("footer")}</span>
            <span>
              {t.rich("builtBy", {
                author: () => (
                  <a
                    href={AUTHOR.url}
                    target="_blank"
                    rel="noreferrer author"
                    className="text-foreground font-semibold"
                  >
                    {AUTHOR.name}
                  </a>
                ),
              })}
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default HomePage;
