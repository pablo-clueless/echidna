"use client";

import { useEffect, useRef } from "react";

import { buzzerPowered, BUZZERS, buzzerTone } from "@/lib/simulation/buzzers";
import { BUZZER_TICK } from "@/lib/simulation/useBuzzerTone";
import { usePreferencesStore } from "@/stores/preferences";
import { useProjectStore } from "@/stores/project";
import { BuzzerPlayer } from "@/lib/audio/buzzer";
import { useStudioStore } from "@/stores/studio";
import { alarmOf } from "@/lib/codegen/model";

/**
 * Plays every buzzer the simulation powers, whether or not the 3D view is showing. Silent while the simulation is
 * paused, sound is off or the tab is in the background.
 */
export const BuzzerSound = () => {
  const simulation = useStudioStore((s) => s.simulation);
  const sound = usePreferencesStore((s) => s.sound);
  const player = useRef<BuzzerPlayer | null>(null);

  useEffect(() => {
    const made = new BuzzerPlayer();
    player.current = made;
    const unlock = () => made.unlock();
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      made.dispose();
      player.current = null;
    };
  }, []);

  useEffect(() => {
    const { build, solution } = simulation ?? {};
    const live =
      sound && build && solution
        ? build.circuit.elements.flatMap(({ id }) => {
            const spec = build.specs[id];
            return spec && BUZZERS[spec.id] && buzzerPowered(build, solution, spec, id)
              ? [{ id, specId: spec.id }]
              : [];
          })
        : [];
    player.current?.keepOnly(new Set(live.map((b) => b.id)));
    if (!live.length) return;
    const play = () => {
      for (const { id, specId } of live) {
        const alarm = alarmOf(useProjectStore.getState(), id);
        player.current?.set(id, document.hidden ? 0 : buzzerTone(specId, Date.now(), alarm));
      }
    };
    play();
    const timer = setInterval(play, BUZZER_TICK);
    document.addEventListener("visibilitychange", play);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", play);
    };
  }, [simulation, sound]);

  return null;
};
