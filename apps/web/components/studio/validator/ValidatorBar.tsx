"use client";

import { ChevronUp, CircleAlert, CircleCheck, X } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { type ReactNode, useMemo, useState } from "react";
import type { Violation } from "@echidna/core";

import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { countIssues, toIssues, verdictKey } from "./model";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { useStudioStore } from "@/stores/studio";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatQuantity } from "@/lib/units";
import { ruleKey } from "@/lib/messageKeys";
import { cn } from "@/lib/utils";

const dotClass = {
  fail: "bg-status-fail",
  likelyFail: "bg-status-fail/50 ring-1 ring-status-fail",
  warn: "bg-status-warn ring-1 ring-status-warn-border",
} as const;

const textClass = {
  fail: "text-status-fail-text",
  likelyFail: "text-status-fail-text",
  warn: "text-status-warn-text",
} as const;

type IssueRowProps = { issue: Violation; onSelect?: () => void };

const IssueRow = ({ issue, onSelect }: IssueRowProps) => {
  const t = useTranslations("Studio.validator");
  const tRules = useTranslations("Studio.rules");
  const selectComponent = useStudioStore((s) => s.selectComponent);
  const verdict = verdictKey(issue);
  const locale = useLocale();

  return (
    <Item asChild size="xs" className="hover:bg-muted w-full text-left">
      <button
        type="button"
        onClick={() => {
          selectComponent(issue.componentId);
          onSelect?.();
        }}
      >
        <ItemMedia>
          <span aria-hidden className={cn("size-2", dotClass[verdict])} />
        </ItemMedia>
        <ItemContent className="min-w-0">
          <ItemTitle>
            <span className="font-mono">{issue.componentId}</span>
            <span className="text-muted-foreground truncate font-normal">
              {tRules(`${ruleKey(issue.ruleId)}.name`)}
            </span>
          </ItemTitle>
        </ItemContent>
        <ItemActions className="gap-3 max-sm:w-full max-sm:justify-between max-sm:pl-4">
          {issue.estimated && (
            <span className="text-muted-foreground text-xs italic">{t("estimated")}</span>
          )}
          <span className="font-mono text-sm tabular-nums">
            {formatQuantity(issue.actual, issue.unit, locale)} /{" "}
            {formatQuantity(issue.limit, issue.unit, locale)}
          </span>
          <span
            className={cn(
              "min-w-24 text-right text-xs font-medium whitespace-nowrap",
              textClass[verdict],
            )}
          >
            {t(verdict)}
          </span>
        </ItemActions>
      </button>
    </Item>
  );
};

type DetailsSheetProps = {
  /** Where the sheet opens: the 3D board's pane. */
  pane: HTMLElement | null;
  summary?: ReactNode;
  children: (close: () => void) => ReactNode;
};

/**
 * The button that opens the details in a sheet over the 3D board. The rest of the studio stays usable beside it, so a
 * part can be put right with its issue in view.
 */
const DetailsSheet = ({ pane, summary, children }: DetailsSheetProps) => {
  const t = useTranslations("Studio.validator");
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen} modal={false}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="xs">
          <ChevronUp data-icon="inline-start" />
          {t("expand")}
        </Button>
      </SheetTrigger>
      <SheetContent
        side="bottom"
        container={pane}
        overlay={false}
        aria-describedby={undefined}
        onInteractOutside={(e) => e.preventDefault()}
        className="absolute max-h-[70%]"
      >
        <SheetHeader className="flex-row items-center gap-2 border-b px-4 py-2">
          <SheetTitle>{t("label")}</SheetTitle>
          {summary}
          <SheetClose asChild>
            <Button variant="ghost" size="icon-sm" className="ml-auto" aria-label={t("close")}>
              <X />
            </Button>
          </SheetClose>
        </SheetHeader>
        <div className="min-h-0 overflow-y-auto p-2">{children(() => setOpen(false))}</div>
      </SheetContent>
    </Sheet>
  );
};

type Props = { pane: HTMLElement | null };

/** One line under the 3D board, always the same height: whether the circuit passes, or its worst issue. */
export const ValidatorBar = ({ pane }: Props) => {
  const t = useTranslations("Studio.validator");
  const tRules = useTranslations("Studio.rules");
  const format = useFormatter();
  const violations = useStudioStore((s) => s.violations);
  const simulation = useStudioStore((s) => s.simulation);
  const selectComponent = useStudioStore((s) => s.selectComponent);
  // A desktop build has verdicts without a circuit to solve.
  const checked = useStudioStore((s) => s.simulation !== null || s.violations.length > 0);
  const wide = useMediaQuery("(min-width: 48rem)", true);
  const issues = useMemo(() => toIssues(violations), [violations]);
  const { fails, warns } = countIssues(issues);
  const [worst] = issues;
  const bar = "flex h-9 shrink-0 items-center gap-2 border-t px-3 text-sm";

  if (simulation?.error) {
    const { error } = simulation;
    const message = t(`errors.${error.code}`, { id: "elementId" in error ? error.elementId : "" });
    return (
      <section aria-label={t("label")} className={bar}>
        <CircleAlert className="text-status-fail-text size-4 shrink-0" aria-hidden />
        <span role="status" className="min-w-0 flex-1 truncate">
          {message}
        </span>
        <DetailsSheet key="error" pane={pane}>
          {() => <p className="p-2">{message}</p>}
        </DetailsSheet>
      </section>
    );
  }

  const timing = simulation && (
    <span className="text-muted-foreground ml-auto shrink-0 font-mono text-xs whitespace-nowrap tabular-nums max-lg:hidden">
      {t("solvedIn", { ms: format.number(simulation.latencyMs, { maximumFractionDigits: 0 }) })}
    </span>
  );

  if (!worst) {
    return (
      <section aria-label={t("label")} className={bar}>
        <CircleCheck className="text-status-pass-text size-4 shrink-0" aria-hidden />
        <span className="text-muted-foreground truncate">
          {checked ? t("allPassed") : t("idle")}
        </span>
        {timing}
      </section>
    );
  }

  const summary = (
    <>
      {fails > 0 && (
        <Badge className="bg-status-fail text-status-fail-foreground">
          {t("fails", { count: fails })}
        </Badge>
      )}
      {warns > 0 && (
        <Badge className="border-status-warn-border bg-status-warn text-status-warn-foreground">
          {t("warns", { count: warns })}
        </Badge>
      )}
    </>
  );
  const verdict = verdictKey(worst);

  return (
    <section aria-label={t("label")} className={bar}>
      {summary}
      <button
        type="button"
        onClick={() => selectComponent(worst.componentId)}
        className="focus-visible:ring-ring/50 min-w-0 flex-1 truncate text-left outline-none hover:underline focus-visible:ring-3"
      >
        <span className="font-mono">{worst.componentId}</span>{" "}
        <span className="text-muted-foreground">{tRules(`${ruleKey(worst.ruleId)}.name`)}</span>{" "}
        <span className={cn("text-xs font-medium", textClass[verdict])}>{t(verdict)}</span>
      </button>
      {timing}
      <DetailsSheet key="issues" pane={pane} summary={summary}>
        {(close) => (
          <ItemGroup className="gap-0">
            {issues.map((issue) => (
              <IssueRow
                key={`${issue.componentId}:${issue.ruleId}`}
                issue={issue}
                // On a phone the sheet covers the board, which is where the chosen part shows.
                onSelect={() => !wide && close()}
              />
            ))}
          </ItemGroup>
        )}
      </DetailsSheet>
    </section>
  );
};
