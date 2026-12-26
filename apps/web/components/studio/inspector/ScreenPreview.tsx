"use client";

import { useLocale, useTranslations } from "next-intl";
import type { ComponentSpec } from "@echidna/core";
import { useEffect, useRef } from "react";

import {
  type ScreenKind,
  screenLines,
  modulePower,
  SCREENS,
  screenTemperature,
} from "@/lib/simulation/screens";
import { drawScreen, SCREEN_CANVAS } from "@/lib/screenCanvas";
import { useProjectStore } from "@/stores/project";
import { useStudioStore } from "@/stores/studio";
import { formatQuantity } from "@/lib/units";
import { useNow } from "@/lib/useNow";

/** The screen's face, drawn as the 3D view draws it. */
const Face = ({ kind, lines, lit }: { kind: ScreenKind; lines: string[]; lit: boolean }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const text = lines.join("\n");
  useEffect(() => {
    const context = ref.current?.getContext("2d");
    if (context) drawScreen(context, kind, text.split("\n"), lit);
  }, [kind, text, lit]);
  return (
    <canvas
      ref={ref}
      {...SCREEN_CANVAS[kind]}
      className={`h-auto rounded-md ${kind === "matrix" ? "w-32" : "w-full max-w-72"}`}
    />
  );
};

const Screen = ({ componentId, spec, kind }: Props & { kind: ScreenKind }) => {
  const t = useTranslations("Studio.inspector.screen");
  const locale = useLocale();
  const simulation = useStudioStore((s) => s.simulation);
  const simulating = useStudioStore((s) => s.simulating);
  const celsius = useProjectStore((s) => screenTemperature(s, componentId));
  const power =
    simulating && simulation?.solution
      ? modulePower(simulation.build, simulation.solution, spec, componentId)
      : undefined;
  const lit = power?.on === true;
  const now = useNow(lit);
  const lines = screenLines(kind, now, celsius);
  const volts = (value: number) => formatQuantity(value, "V", locale);
  const status = !simulating
    ? t("paused")
    : !power || power.on
      ? null
      : power.reason === "unpowered"
        ? t("unpowered")
        : power.reason === "low"
          ? t("low", {
              voltage: volts(power.voltage),
              min: volts(spec.supply?.minVoltage.value ?? 0),
            })
          : t("high", {
              voltage: volts(power.voltage),
              max: volts(spec.supply?.maxVoltage.value ?? 0),
            });

  return (
    <section aria-labelledby="screen-heading" className="grid gap-1.5">
      <h3 id="screen-heading" className="text-muted-foreground text-xs font-medium">
        {t("title")}
      </h3>
      <div role="img" aria-label={lit ? lines.map((l) => l.trim()).join(" · ") : t("off")}>
        <Face kind={kind} lines={lines} lit={lit} />
      </div>
      {status && <p className="text-xs">{status}</p>}
      <p className="text-muted-foreground text-xs">{t("caption")}</p>
    </section>
  );
};

type Props = { componentId: string; spec: ComponentSpec };

/**
 * A display part's screen as it would look in the circuit: lit only while the simulation gives it a supply it runs
 * from, and showing the time now, with the project's ambient temperature when a temperature sensor shares its board.
 */
export const ScreenPreview = ({ componentId, spec }: Props) => {
  const kind = SCREENS[spec.id];
  return kind ? <Screen componentId={componentId} spec={spec} kind={kind} /> : null;
};
