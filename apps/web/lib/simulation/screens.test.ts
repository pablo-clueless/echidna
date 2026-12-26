import type { DcSolution } from "@echidna/solver/types";
import type { CircuitBuild } from "@echidna/library";
import type { ComponentSpec } from "@echidna/core";
import { describe, expect, it } from "vitest";
import { partsById } from "@echidna/library";

import { LCD_COLUMNS, screenLines, modulePower, screenTemperature } from "./screens";

const oled = partsById.get("oled-ssd1306") as ComponentSpec;
const lcd5v = partsById.get("lcd-1602-pcf8574") as ComponentSpec;

const solved = (nodes: [string, string], voltages: Record<string, number>) =>
  [
    {
      circuit: { elements: [{ id: "S1", kind: "currentSource", nodes }] },
    } as unknown as CircuitBuild,
    { nodeVoltages: voltages } as unknown as DcSolution,
  ] as const;

describe("modulePower", () => {
  it("lights a display fed a voltage it runs from", () => {
    expect(modulePower(...solved(["n1", "0"], { n1: 3.3, "0": 0 }), oled, "S1")).toEqual({
      on: true,
      voltage: 3.3,
    });
  });

  it("is dark with no supply, and says when the supply is too low or too high", () => {
    expect(modulePower(...solved(["p:S1/vcc", "p:S1/gnd"], {}), oled, "S1")).toEqual({
      on: false,
      reason: "unpowered",
    });
    expect(modulePower(...solved(["n1", "0"], { n1: 3.3 }), lcd5v, "S1")).toEqual({
      on: false,
      reason: "low",
      voltage: 3.3,
    });
    expect(modulePower(...solved(["n1", "0"], { n1: 12 }), oled, "S1")).toEqual({
      on: false,
      reason: "high",
      voltage: 12,
    });
  });

  it("is undefined for a part that was not solved", () => {
    expect(modulePower(...solved(["n1", "0"], { n1: 3.3 }), oled, "S9")).toBeUndefined();
  });
});

describe("screenTemperature", () => {
  const at = (hostId: string) => ({ hostId, slotId: "x", railId: "3v3", wireIds: [] });
  const project = {
    ambientTemperature: 298.15,
    components: [
      { id: "B1", specId: "raspberry-pi-5" },
      { id: "S1", specId: "oled-ssd1306" },
      { id: "S2", specId: "ds18b20" },
    ],
    slots: { S1: at("B1"), S2: at("B1") },
  };

  it("is the ambient temperature when a temperature sensor shares the display's board", () => {
    expect(screenTemperature(project, "S1")).toBeCloseTo(25);
  });

  it("is undefined with no temperature sensor on that board, or a display in no slot", () => {
    expect(screenTemperature({ ...project, slots: { S1: at("B1"), S2: at("B2") } }, "S1")).toBe(
      undefined,
    );
    expect(screenTemperature({ ...project, slots: { S2: at("B1") } }, "S1")).toBeUndefined();
  });
});

describe("screenLines", () => {
  const now = new Date(2026, 11, 26, 7, 5, 9);

  it("shows hours and minutes on the 4-digit display", () => {
    expect(screenLines("segments", now, 25)).toEqual(["07:05"]);
  });

  it("fills both rows of the LCD: the time, then the temperature or the date", () => {
    expect(screenLines("lcd", now)).toEqual(["07:05:09".padEnd(16), "2026-12-26".padEnd(16)]);
    const withSensor = screenLines("lcd", now, 21.46);
    expect(withSensor[1]).toBe("Temp 21.5°C".padEnd(16));
    for (const line of withSensor) expect(line).toHaveLength(LCD_COLUMNS);
  });

  it("shows the time over the date and temperature on the OLED", () => {
    expect(screenLines("oled", now)).toEqual(["07:05", "2026-12-26"]);
    expect(screenLines("oled", now, 25)).toEqual(["07:05", "2026-12-26  25.0°C"]);
  });
});
