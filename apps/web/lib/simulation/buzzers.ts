import type { DcSolution } from "@echidna/solver/types";
import type { CircuitBuild } from "@echidna/library";
import type { ComponentSpec } from "@echidna/core";

import { BEEP } from "@/lib/codegen/drivers";
import { modulePower } from "./screens";

/** How a buzzer part makes its sound. */
type Buzzer = {
  /** Tone, in hertz. */
  frequency: number;
  /**
   * What drives it: `supply` sounds for as long as it is powered; `pin` follows the generated program, which turns
   * its pin on for a second and off for a second; `tone` follows the program's short beep each second.
   */
  drive: "supply" | "pin" | "tone";
};

/** The buzzer parts, by spec ID. */
export const BUZZERS: Readonly<Record<string, Buzzer>> = {
  // Typical resonance of a 12 mm active buzzer.
  "buzzer-12v": { frequency: 2300, drive: "supply" },
  // Joy-IT gives 2.5 kHz ± 300 Hz for the KY-012.
  "buzzer-module-active": { frequency: 2500, drive: "pin" },
  "buzzer-module-passive": { frequency: BEEP.hertz, drive: "tone" },
};

/** Least voltage a bare 12 V buzzer sounds from: such parts are specified from 8 V. */
const BARE_MIN_VOLTAGE = 8;

/**
 * Whether a solved buzzer has the supply it needs to sound.
 * @param build - Circuit built for the solve.
 * @param solution - Its DC operating point.
 * @param spec - The buzzer's spec.
 * @param id - The buzzer's component ID.
 * @returns `true` when it is powered.
 */
export const buzzerPowered = (
  build: CircuitBuild,
  solution: DcSolution,
  spec: ComponentSpec,
  id: string,
): boolean => {
  if (spec.supply) return modulePower(build, solution, spec, id)?.on === true;
  const element = build.circuit.elements.find((e) => e.id === id);
  if (!element) return false;
  const [positive = "", negative = ""] = element.nodes;
  const voltage = (solution.nodeVoltages[positive] ?? 0) - (solution.nodeVoltages[negative] ?? 0);
  return voltage >= BARE_MIN_VOLTAGE;
};

/**
 * Whether a buzzer's program is sounding it: for the minute its alarm is set for, or always without one.
 * @param now - The time.
 * @param alarm - The alarm, in minutes after midnight, local time.
 */
export const alarmRinging = (now: Date, alarm: number | undefined): boolean =>
  alarm === undefined || now.getHours() * 60 + now.getMinutes() === alarm;

/**
 * The tone a powered buzzer makes at a moment.
 * @param specId - The buzzer's spec ID.
 * @param time - Milliseconds since the epoch.
 * @param alarm - The local time it waits for, in minutes after midnight; without one it sounds all the time.
 * @returns Its frequency in hertz, or 0 while it is silent.
 */
export const buzzerTone = (specId: string, time: number, alarm?: number): number => {
  const buzzer = BUZZERS[specId];
  if (!buzzer || !alarmRinging(new Date(time), alarm)) return 0;
  const sounding =
    buzzer.drive === "supply" ||
    (buzzer.drive === "pin" ? Math.floor(time / 1000) % 2 === 0 : time % 1000 < BEEP.milliseconds);
  return sounding ? buzzer.frequency : 0;
};
