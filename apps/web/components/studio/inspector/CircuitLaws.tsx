"use client";

import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { type CurrentLaw, currentLaw, ohmsLaw, powerLaw, voltageLaw } from "@/lib/simulation/laws";
import { usePreferencesStore } from "@/stores/preferences";
import { useStudioStore } from "@/stores/studio";
import { formatQuantity } from "@/lib/units";

/** A law by name, its formula in symbols, then the same formula with the circuit's own numbers. */
const Law = ({
  name,
  formula,
  values,
  explain,
  children,
}: {
  name: string;
  formula: string;
  values?: string | undefined;
  explain: string;
  children?: ReactNode;
}) => {
  const learnMode = usePreferencesStore((s) => s.learnMode);
  return (
    <div className="grid gap-1 rounded-md border px-2.5 py-2 text-xs">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-medium">{name}</span>
        <span className="text-muted-foreground font-mono">{formula}</span>
      </div>
      {values && <p className="font-mono tabular-nums">{values}</p>}
      {children}
      {learnMode && <p className="text-muted-foreground">{explain}</p>}
    </div>
  );
};

const Row = ({ label, value }: { label: string; value: string }) => (
  <div className="flex items-baseline justify-between gap-3">
    <dt className="text-muted-foreground">{label}</dt>
    <dd className="font-mono tabular-nums">{value}</dd>
  </div>
);

const useJunction = () => {
  const t = useTranslations("Studio.inspector.laws.kcl");
  const locale = useLocale();
  return (law: CurrentLaw, key: string) => {
    const amps = (value: number) => formatQuantity(value, "A", locale);
    const side = (list: CurrentLaw["into"]) =>
      list.map((c) => amps(c.current)).join(" + ") || amps(0);
    const idle = law.into.length + law.out.length === 0;
    return (
      <Law
        key={key}
        name={t("name")}
        formula="ΣI in = ΣI out"
        values={idle ? undefined : `${side(law.into)} = ${side(law.out)}`}
        explain={t("explain")}
      >
        {idle ? (
          <p className="text-muted-foreground">{t("idle")}</p>
        ) : (
          <dl>
            {law.into.map((c) => (
              <Row
                key={`in:${c.elementId}`}
                label={t("into", { part: c.elementId })}
                value={amps(c.current)}
              />
            ))}
            {law.out.map((c) => (
              <Row
                key={`out:${c.elementId}`}
                label={t("out", { part: c.elementId })}
                value={amps(c.current)}
              />
            ))}
          </dl>
        )}
      </Law>
    );
  };
};

/** Kirchhoff's current law at the junction a selected wire belongs to, with the solved currents. */
export const JunctionLaw = ({ node }: { node: string }) => {
  const t = useTranslations("Studio.inspector.laws");
  const simulation = useStudioStore((s) => s.simulation);
  const junction = useJunction();
  const law = simulation?.solution && currentLaw(simulation.build, simulation.solution, node);
  if (!law) return null;
  return (
    <section aria-labelledby="laws-heading" className="grid gap-2">
      <h3 id="laws-heading" className="text-muted-foreground text-xs font-medium">
        {t("title")}
      </h3>
      {junction(law, node)}
    </section>
  );
};

/**
 * The circuit laws as they apply to the selected part, with its solved values: Ohm's law for a resistor, the power
 * law for a two-lead part, Kirchhoff's current law at each junction it touches and his voltage law round the
 * shortest loop through it.
 */
export const CircuitLaws = ({ componentId }: { componentId: string }) => {
  const t = useTranslations("Studio.inspector.laws");
  const locale = useLocale();
  const simulation = useStudioStore((s) => s.simulation);
  const junction = useJunction();
  const solution = simulation?.solution;
  const element = simulation?.build.circuit.elements.find((e) => e.id === componentId);
  if (!simulation || !solution || !element) return null;
  const { build } = simulation;

  const q = (value: number, unit: string) => formatQuantity(value, unit, locale);
  const signed = (value: number) =>
    `${value < 0 ? "−" : "+"} ${formatQuantity(Math.abs(value), "V", locale)}`;

  const ohm = ohmsLaw(build, solution, componentId);
  const power = powerLaw(build, solution, componentId);
  const loop = voltageLaw(build, solution, componentId);
  const junctions = [...new Set(element.nodes)].flatMap((node) => {
    const law = currentLaw(build, solution, node);
    return law ? [law] : [];
  });

  return (
    <section aria-labelledby="laws-heading" className="grid gap-2">
      <h3 id="laws-heading" className="text-muted-foreground text-xs font-medium">
        {t("title")}
      </h3>
      {ohm && (
        <Law
          name={t("ohm.name")}
          formula="V = I × R"
          values={`${q(ohm.voltage, "V")} = ${q(ohm.current, "A")} × ${q(ohm.resistance, "Ω")}`}
          explain={t("ohm.explain")}
        />
      )}
      {power && (
        <Law
          name={t("power.name")}
          formula="P = V × I"
          values={`${q(power.power, "W")} = ${q(power.voltage, "V")} × ${q(power.current, "A")}`}
          explain={t("power.explain")}
        />
      )}
      {junctions.map((law) => junction(law, law.node))}
      <Law
        name={t("kvl.name")}
        formula="ΣV = 0"
        values={
          loop
            ? `${loop.steps
                .map((s) => signed(s.change))
                .join(" ")
                .replace(/^\+ /, "")} = ${q(loop.sum, "V")}`
            : undefined
        }
        explain={t("kvl.explain")}
      >
        {loop ? (
          <dl>
            {loop.steps.map((s) => (
              <Row key={s.elementId} label={s.elementId} value={signed(s.change)} />
            ))}
          </dl>
        ) : (
          <p className="text-muted-foreground">{t("kvl.none")}</p>
        )}
      </Law>
    </section>
  );
};
