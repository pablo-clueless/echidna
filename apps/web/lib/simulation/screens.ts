import type { DcSolution } from "@echidna/solver/types";
import type { CircuitBuild } from "@echidna/library";
import type { ComponentSpec } from "@echidna/core";

import type { ProjectData } from "@/lib/project/model";

/** How a display part shows text: a pixel screen, four 7-segment digits, two rows of 16 characters, or 8 × 8 LEDs. */
export type ScreenKind = "oled" | "segments" | "lcd" | "matrix";

/** The display parts, by spec ID. */
export const SCREENS: Readonly<Record<string, ScreenKind>> = {
  "oled-ssd1306": "oled",
  "led-display-tm1637": "segments",
  "led-matrix-max7219": "matrix",
  "lcd-1602-i2c": "lcd",
  "lcd-1602-pcf8574": "lcd",
};

/** Sensors whose reading is the project's ambient temperature. */
const THERMOMETERS: ReadonlySet<string> = new Set(["bme280", "ds18b20"]);

const KELVIN_OFFSET = 273.15;
/** Characters across a 1602 LCD. */
export const LCD_COLUMNS = 16;

export type ModulePower =
  | { on: true; voltage: number }
  /** Why it is dead: nothing feeds its supply pins, or the supply is under or over what it runs from. */
  | { on: false; reason: "unpowered" }
  | { on: false; reason: "low" | "high"; voltage: number };

/**
 * Whether a solved module, such as a display or buzzer, has the supply it needs to work.
 * @param build - Circuit built for the solve.
 * @param solution - Its DC operating point.
 * @param spec - The module's spec.
 * @param id - The display's component ID.
 * @returns The power state, or `undefined` when the module was not part of the solve.
 */
export const modulePower = (
  build: CircuitBuild,
  solution: DcSolution,
  spec: ComponentSpec,
  id: string,
): ModulePower | undefined => {
  const element = build.circuit.elements.find((e) => e.id === id);
  if (!element || !spec.supply) return undefined;
  const [supply = "", ground = ""] = element.nodes;
  // Unconnected pins get a node of their own, named after the pin, so the solve still runs.
  if (supply.startsWith("p:") || ground.startsWith("p:")) return { on: false, reason: "unpowered" };
  const voltage = (solution.nodeVoltages[supply] ?? 0) - (solution.nodeVoltages[ground] ?? 0);
  if (voltage < 1e-6) return { on: false, reason: "unpowered" };
  if (voltage < spec.supply.minVoltage.value - 1e-6) return { on: false, reason: "low", voltage };
  if (voltage > spec.supply.maxVoltage.value + 1e-6) return { on: false, reason: "high", voltage };
  return { on: true, voltage };
};

/**
 * The temperature a display has to show: the project's ambient temperature, when a temperature sensor is plugged
 * into the same board as the display.
 * @param project - Parts, slot placements and the ambient temperature.
 * @param id - The display's component ID.
 * @returns Degrees Celsius, or `undefined` with no temperature sensor on the display's board.
 */
export const screenTemperature = (
  project: Pick<ProjectData, "components" | "slots" | "ambientTemperature">,
  id: string,
): number | undefined => {
  const hostId = project.slots[id]?.hostId;
  if (!hostId) return undefined;
  const measured = project.components.some(
    (c) => THERMOMETERS.has(c.specId) && project.slots[c.id]?.hostId === hostId,
  );
  return measured ? project.ambientTemperature - KELVIN_OFFSET : undefined;
};

const two = (n: number) => String(n).padStart(2, "0");

/**
 * What a lit display shows: the time, and the date or temperature where it has room. The 4-digit display shows
 * hours and minutes; the LCD the time to the second over the temperature, or the date with none; the OLED the time
 * over the date and temperature; the LED matrix, with room for two digits, hours and minutes in turn.
 * @param kind - The kind of display.
 * @param now - The time to show, read in the local time zone.
 * @param celsius - The temperature to show, if a sensor measures one.
 * @returns The display's lines, top first.
 */
export const screenLines = (kind: ScreenKind, now: Date, celsius?: number): string[] => {
  const time = `${two(now.getHours())}:${two(now.getMinutes())}`;
  const date = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
  const temperature = celsius === undefined ? undefined : `${celsius.toFixed(1)}°C`;
  if (kind === "segments") return [time];
  if (kind === "matrix") return [two(now.getSeconds() % 2 ? now.getMinutes() : now.getHours())];
  if (kind === "lcd")
    return [`${time}:${two(now.getSeconds())}`, temperature ? `Temp ${temperature}` : date].map(
      (line) => line.padEnd(LCD_COLUMNS),
    );
  return [time, temperature ? `${date}  ${temperature}` : date];
};
