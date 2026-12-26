import type { ComponentSpec, HostSlot } from "@echidna/core";

import { deriveNets, type ProjectData } from "@/lib/project/model";
import { drivenPins, isDriven } from "./drivers";

/** The part parameter an alarm is kept in: minutes after midnight. */
export const ALARM_PARAM = "alarmTime";

/** The buzzers a program sounds through a pin, so can hold back until an alarm. */
const ALARM_PARTS = new Set(["buzzer-module-active", "buzzer-module-passive"]);

const MINUTES_IN_DAY = 24 * 60;

/** The kinds of dev board code is written for, each with its own toolchains. */
export type BoardFamily = "esp32" | "arduino" | "raspberryPi";

const FAMILIES: Record<string, BoardFamily> = {
  "esp32-devkitc": "esp32",
  "arduino-uno-r4": "arduino",
  "raspberry-pi-4": "raspberryPi",
  "raspberry-pi-5": "raspberryPi",
};

/**
 * A board pin as code names it: `gpio` is the number the toolchain uses (ESP32 and Raspberry Pi GPIO numbers,
 * Arduino digital pin numbers) and `arduino` the Arduino constant for analogue-header pins, such as `A4`.
 */
export type Pin = { label: string; gpio: number; arduino: string };

export type Peripheral =
  | { type: "bme280"; id: string; name: string; address: number }
  | { type: "ds18b20"; id: string; name: string; data: Pin }
  | { type: "hcsr04"; id: string; name: string; trig: Pin; echo: Pin }
  /** Four 7-segment digits on a TM1637, showing the time. */
  | { type: "tm1637"; id: string; name: string; clk: Pin; dio: Pin }
  /** An 8 × 8 LED matrix on a MAX7219, showing the time two digits at a time. */
  | { type: "max7219"; id: string; name: string; din: Pin; cs: Pin; clk: Pin }
  /** An APA102 RGB LED, cycling through its colours. */
  | { type: "apa102"; id: string; name: string; data: Pin; clock: Pin }
  /** A passive buzzer, which needs a square wave rather than a level. With an `alarm`, it sounds only for that minute. */
  | { type: "tone"; id: string; name: string; pin: Pin; alarm?: number }
  /** An I²C part with no driver here: the code scans the bus for it. */
  | { type: "i2c"; id: string; name: string }
  /** A GPIO pin driving parts wired to it, such as an LED through its resistor, or a buzzer with an `alarm`. */
  | { type: "output"; id: string; name: string; pin: Pin; parts: string[]; alarm?: number }
  /** A GPIO pin reading parts wired to it, such as a switch or a PIR sensor's output. */
  | { type: "input"; id: string; name: string; pin: Pin; parts: string[] };

export type FirmwareTarget = {
  family: BoardFamily;
  /** The board's designator, such as `B1`. */
  boardId: string;
  boardName: string;
  specId: string;
  /** The I²C pins, when anything uses the bus. */
  i2c?: { sda: Pin; scl: Pin };
  peripherals: Peripheral[];
  /** Other dev boards in the project, which the code leaves out. */
  ignoredBoards: string[];
};

/** Arduino Uno R4 analogue pins are digital pins 14 to 19. */
const ARDUINO_ANALOGUE_BASE = 14;

/**
 * The pin a board's pin name stands for: `GPIO21 SDA` is GPIO 21, `D2` digital pin 2, `A4 SDA` Arduino's `A4`.
 * @param label - The pin's name in the part library.
 * @returns The pin, or `undefined` for a name with no number, such as `3V3`.
 */
export const pinFromLabel = (label: string): Pin | undefined => {
  const gpio = /GPIO(\d+)/.exec(label);
  if (gpio) return { label, gpio: Number(gpio[1]), arduino: gpio[1] ?? "" };
  const digital = /^D(\d+)/.exec(label);
  if (digital) return { label, gpio: Number(digital[1]), arduino: digital[1] ?? "" };
  const analogue = /^A(\d+)/.exec(label);
  if (analogue)
    return {
      label,
      gpio: ARDUINO_ANALOGUE_BASE + Number(analogue[1]),
      arduino: `A${analogue[1] ?? ""}`,
    };
  return undefined;
};

/** The BME280's address with its SDO pin to ground, as on most breakout boards. */
const BME280_ADDRESS = 0x76;

/**
 * Whether a part can be given an alarm: a buzzer module plugged into a Raspberry Pi, the only board here that knows
 * the time of day.
 * @param project - The open project.
 * @param id - The part's designator.
 */
export const canHaveAlarm = (
  { components, slots }: Pick<ProjectData, "components" | "slots">,
  id: string,
): boolean => {
  const specOf = (at: string | undefined) => components.find((c) => c.id === at)?.specId ?? "";
  return ALARM_PARTS.has(specOf(id)) && FAMILIES[specOf(slots[id]?.hostId)] === "raspberryPi";
};

/**
 * When a buzzer's alarm goes off.
 * @param project - The open project.
 * @param id - The buzzer's designator.
 * @returns Minutes after midnight, or `undefined` when it has no alarm.
 */
export const alarmOf = (
  project: Pick<ProjectData, "components" | "slots">,
  id: string,
): number | undefined => {
  const minutes = project.components.find((c) => c.id === id)?.paramOverrides?.[ALARM_PARAM];
  return minutes !== undefined &&
    Number.isInteger(minutes) &&
    minutes >= 0 &&
    minutes < MINUTES_IN_DAY &&
    canHaveAlarm(project, id)
    ? minutes
    : undefined;
};

/** Part kinds and models that are read by a pin rather than driven by it. */
const INPUT_KINDS = new Set(["switch"]);
const INPUT_MODELS = new Set(["pirSensor"]);

/**
 * What the code for a project's dev board has to do: which sensors are plugged into its slots and on which pins, and
 * which of its GPIO pins drive or read parts wired straight to them. The first dev board is the one programmed.
 * @param project - The open project.
 * @param specs - Part lookup by spec ID.
 * @returns The target, or `null` when the project has no dev board to program.
 */
export const firmwareTarget = (
  project: Pick<ProjectData, "components" | "wires" | "slots">,
  specs: ReadonlyMap<string, ComponentSpec>,
): FirmwareTarget | null => {
  const boards = project.components.filter((c) => FAMILIES[c.specId]);
  const board = boards[0];
  const spec = board && specs.get(board.specId);
  const family = board && FAMILIES[board.specId];
  if (!board || !spec?.host || !family) return null;
  const specOf = (id: string) =>
    specs.get(project.components.find((c) => c.id === id)?.specId ?? "");
  const pinOf = (pinId: string | undefined) =>
    pinFromLabel(spec.pins.find((p) => p.id === pinId)?.name ?? "");
  const slotOf = (id: string): HostSlot | undefined => spec.host?.slots.find((s) => s.id === id);

  const peripherals: Peripheral[] = [];
  let usesI2c = false;
  const plugged = new Set<string>();
  for (const [partId, at] of Object.entries(project.slots)) {
    if (at.hostId !== board.id) continue;
    const part = specOf(partId);
    const slot = slotOf(at.slotId);
    if (!part || !slot) continue;
    plugged.add(partId);
    const signal = (name: string) => pinOf(slot.signals?.[name]);
    const name = part.name;
    const minutes = alarmOf(project, partId);
    const alarm = minutes === undefined ? {} : { alarm: minutes };
    const io1 = signal("IO1");
    const io2 = signal("IO2");
    /** The board pin wired to one of the part's own pins, by the signal they share. */
    const wired = (pinId: string) =>
      signal(
        Object.entries(part.supply?.signals ?? {}).find(([, pin]) => pin === pinId)?.[0] ?? "",
      );
    const [clk, dio, din, cs] = [wired("clk"), wired("dio"), wired("din"), wired("cs")];
    const [data, clock] = [wired("di"), wired("ci")];
    if (part.id === "led-display-tm1637" && clk && dio) {
      peripherals.push({ type: "tm1637", id: partId, name, clk, dio });
    } else if (part.id === "led-matrix-max7219" && din && cs && clk) {
      peripherals.push({ type: "max7219", id: partId, name, din, cs, clk });
    } else if (part.id === "rgb-led-apa102" && data && clock) {
      peripherals.push({ type: "apa102", id: partId, name, data, clock });
    } else if (part.id === "buzzer-module-passive" && io1) {
      peripherals.push({ type: "tone", id: partId, name, pin: io1, ...alarm });
    } else if (part.id === "bme280") {
      usesI2c = true;
      peripherals.push({ type: "bme280", id: partId, name, address: BME280_ADDRESS });
    } else if (part.id === "ds18b20" && io1) {
      peripherals.push({ type: "ds18b20", id: partId, name, data: io1 });
    } else if (part.id === "hc-sr04" && io1 && io2) {
      peripherals.push({ type: "hcsr04", id: partId, name, trig: io1, echo: io2 });
    } else if (part.id === "buzzer-module-active" && io1) {
      peripherals.push({ type: "output", id: partId, name, pin: io1, parts: [partId], ...alarm });
    } else if (part.interfaces.some((i) => i.protocol === "i2c")) {
      usesI2c = true;
      peripherals.push({ type: "i2c", id: partId, name });
    } else if (io1) {
      peripherals.push({ type: "input", id: partId, name, pin: io1, parts: [partId] });
    }
  }

  // Signal pins with parts wired straight to them, not through a slot.
  const nets = deriveNets(project.wires);
  const i2cSlot = spec.host.slots.find((s) => s.accepts.some((a) => a.protocol === "i2c"));
  const i2cPins = new Set(Object.values(i2cSlot?.signals ?? {}));
  const signalPins = [
    ...new Set(spec.host.slots.flatMap((s) => Object.values(s.signals ?? {}))),
  ].filter((p) => !i2cPins.has(p));
  const taken = new Set(
    peripherals.flatMap((p) =>
      p.type === "ds18b20"
        ? [p.data.gpio]
        : p.type === "hcsr04"
          ? [p.trig.gpio, p.echo.gpio]
          : p.type === "input" || p.type === "output"
            ? [p.pin.gpio]
            : isDriven(p)
              ? drivenPins(p).map((d) => d.pin.gpio)
              : [],
    ),
  );
  for (const pinId of signalPins) {
    const pin = pinOf(pinId);
    if (!pin || taken.has(pin.gpio)) continue;
    const net = nets.find((n) =>
      n.pins.some((p) => p.componentId === board.id && p.pinId === pinId),
    );
    const parts = [
      ...new Set(
        (net?.pins ?? [])
          .map((p) => p.componentId)
          .filter((id) => id !== board.id && !plugged.has(id)),
      ),
    ];
    if (parts.length === 0) continue;
    const input = parts.some((id) => {
      const s = specOf(id);
      return s && (INPUT_KINDS.has(s.kind) || INPUT_MODELS.has(s.model));
    });
    peripherals.push({
      type: input ? "input" : "output",
      id: pin.label.replace(/\s.*/, ""),
      name: parts.map((id) => `${id} ${specOf(id)?.name ?? ""}`.trim()).join(", "),
      pin,
      parts,
    });
  }

  const sda = pinOf(i2cSlot?.signals?.SDA);
  const scl = pinOf(i2cSlot?.signals?.SCL);
  peripherals.sort((a, b) => a.id.localeCompare(b.id, "en", { numeric: true }));

  return {
    family,
    boardId: board.id,
    boardName: spec.name,
    specId: spec.id,
    ...(usesI2c && sda && scl ? { i2c: { sda, scl } } : {}),
    peripherals,
    ignoredBoards: boards.slice(1).map((b) => b.id),
  };
};

/** A name usable as an identifier in every language here: `S1`, `GPIO4`. */
export const ident = (id: string) => id.replace(/[^A-Za-z0-9]/g, "_").replace(/^(\d)/, "_$1");
