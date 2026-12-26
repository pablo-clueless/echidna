"use client";

import { useLocale, useTranslations } from "next-intl";
import type { ComponentSpec } from "@echidna/core";

import { buzzerPowered, BUZZERS } from "@/lib/simulation/buzzers";
import { usePreferencesStore } from "@/stores/preferences";
import { useStudioStore } from "@/stores/studio";
import { Button } from "@/components/ui/button";
import { formatQuantity } from "@/lib/units";

type Props = { componentId: string; spec: ComponentSpec };

/** Whether a buzzer sounds in this circuit and at what pitch, with the switch for hearing it. */
export const BuzzerStatus = ({ componentId, spec }: Props) => {
  const t = useTranslations("Studio.inspector.buzzer");
  const locale = useLocale();
  const simulation = useStudioStore((s) => s.simulation);
  const simulating = useStudioStore((s) => s.simulating);
  const sound = usePreferencesStore((s) => s.sound);
  const setSound = usePreferencesStore((s) => s.setSound);
  const buzzer = BUZZERS[spec.id];
  if (!buzzer) return null;
  const powered = Boolean(
    simulation?.solution && buzzerPowered(simulation.build, simulation.solution, spec, componentId),
  );
  const frequency = formatQuantity(buzzer.frequency, "Hz", locale);

  return (
    <section aria-labelledby="buzzer-heading" className="grid gap-1.5">
      <h3 id="buzzer-heading" className="text-muted-foreground text-xs font-medium">
        {t("title")}
      </h3>
      <p className="text-xs">
        {!simulating
          ? t("paused")
          : powered
            ? t(buzzer.drive === "supply" ? "steady" : "beeping", { frequency })
            : t("unpowered")}
      </p>
      <Button
        size="sm"
        variant="outline"
        className="justify-self-start"
        onClick={() => setSound(!sound)}
      >
        {t(sound ? "mute" : "unmute")}
      </Button>
    </section>
  );
};
