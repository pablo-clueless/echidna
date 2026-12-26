"use client";

import { useLocale, useTranslations } from "next-intl";
import type { ComponentSpec } from "@echidna/core";
import { useId } from "react";

import { alarmRinging, buzzerPowered, BUZZERS } from "@/lib/simulation/buzzers";
import { alarmOf, ALARM_PARAM, canHaveAlarm } from "@/lib/codegen/model";
import { usePreferencesStore } from "@/stores/preferences";
import { useProjectStore } from "@/stores/project";
import { useStudioStore } from "@/stores/studio";
import { clockTime } from "@/lib/codegen/alarm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatQuantity } from "@/lib/units";
import { useNow } from "@/lib/useNow";

type Props = { componentId: string; spec: ComponentSpec };

/** The time a buzzer's alarm goes off. */
const AlarmField = ({ componentId, alarm }: { componentId: string; alarm: number | undefined }) => {
  const t = useTranslations("Studio.inspector.buzzer");
  const setParam = useProjectStore((s) => s.setParam);
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id} className="text-xs">
        {t("alarm")}
      </Label>
      <div className="flex items-center gap-2">
        <Input
          id={id}
          type="time"
          className="w-32"
          value={alarm === undefined ? "" : clockTime(alarm)}
          onChange={({ target }) => {
            // Empty while a time is half typed; removing the alarm has its own button.
            const [hours, minutes] = target.value.split(":").map(Number);
            if (hours === undefined || minutes === undefined) return;
            setParam(componentId, ALARM_PARAM, hours * 60 + minutes);
          }}
        />
        {alarm !== undefined && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setParam(componentId, ALARM_PARAM, undefined)}
          >
            {t("removeAlarm")}
          </Button>
        )}
      </div>
      {alarm === undefined && <p className="text-muted-foreground text-xs">{t("alarmHint")}</p>}
    </div>
  );
};

/** Whether a buzzer sounds in this circuit and at what pitch, with its alarm on a board that knows the time and the switch for hearing it. */
export const BuzzerStatus = ({ componentId, spec }: Props) => {
  const t = useTranslations("Studio.inspector.buzzer");
  const locale = useLocale();
  const simulation = useStudioStore((s) => s.simulation);
  const simulating = useStudioStore((s) => s.simulating);
  const sound = usePreferencesStore((s) => s.sound);
  const setSound = usePreferencesStore((s) => s.setSound);
  const settable = useProjectStore((s) => canHaveAlarm(s, componentId));
  const alarm = useProjectStore((s) => alarmOf(s, componentId));
  const now = useNow(alarm !== undefined);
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
            ? alarmRinging(now, alarm)
              ? t(buzzer.drive === "supply" ? "steady" : "beeping", { frequency })
              : t("waiting", { time: clockTime(alarm ?? 0) })
            : t("unpowered")}
      </p>
      {settable && <AlarmField componentId={componentId} alarm={alarm} />}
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
