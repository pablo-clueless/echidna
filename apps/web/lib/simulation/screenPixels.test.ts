import { describe, expect, it } from "vitest";

import { screenLines, type ScreenKind } from "./screens";
import { buzzerTone, BUZZERS } from "./buzzers";
import { screenPixels } from "./screenPixels";

const at = new Date(2026, 11, 26, 14, 7, 30);
const lit = (kind: Exclude<ScreenKind, "segments">, now: Date, celsius?: number) =>
  screenPixels(kind, screenLines(kind, now, celsius));

describe("screenPixels", () => {
  it("fills each display's own dot grid", () => {
    expect(lit("oled", at)).toMatchObject({ width: 128, height: 64 });
    expect(lit("lcd", at)).toMatchObject({ width: 80, height: 16 });
    expect(lit("matrix", at)).toMatchObject({ width: 8, height: 8 });
  });

  it("draws the hour on the matrix as two 3 × 5 digits", () => {
    const { on } = lit("matrix", at);
    const rows = Array.from({ length: 8 }, (_, y) =>
      on
        .slice(y * 8, y * 8 + 8)
        .map((dot) => (dot ? "#" : "."))
        .join(""),
    );
    expect(rows).toEqual([
      "........",
      ".#..#.#.",
      "##..#.#.",
      ".#..###.",
      ".#....#.",
      "###...#.",
      "........",
      "........",
    ]);
  });

  it("has a glyph for every character the LCD and OLED show", () => {
    for (const kind of ["lcd", "oled"] as const)
      for (const celsius of [undefined, -12.3, 24.6])
        for (const character of screenLines(kind, at, celsius).join("").replaceAll(" ", ""))
          expect(
            screenPixels(kind, [character, character]).on.some(Boolean),
            `${kind} ${character}`,
          ).toBe(true);
  });
});

describe("buzzerTone", () => {
  it("follows the generated programs: a second on and off, or a short beep each second", () => {
    expect(buzzerTone("buzzer-module-active", 2500)).toBe(
      BUZZERS["buzzer-module-active"]?.frequency,
    );
    expect(buzzerTone("buzzer-module-active", 3500)).toBe(0);
    expect(buzzerTone("buzzer-module-passive", 3100)).toBe(2000);
    expect(buzzerTone("buzzer-module-passive", 3500)).toBe(0);
    expect(buzzerTone("buzzer-12v", 3500)).toBeGreaterThan(0);
    expect(buzzerTone("resistor", 0)).toBe(0);
  });

  it("waits for an alarm, then sounds for that minute", () => {
    const at = (h: number, m: number, s = 0) => new Date(2026, 0, 5, h, m, s).getTime();
    const sounds = (time: number) =>
      [0, 1000].some((later) => buzzerTone("buzzer-module-active", time + later, 7 * 60) > 0);
    expect(sounds(at(6, 59, 57))).toBe(false);
    expect(sounds(at(7, 0))).toBe(true);
    expect(sounds(at(7, 0, 58))).toBe(true);
    expect(sounds(at(7, 1))).toBe(false);
    expect(sounds(at(19, 0))).toBe(false);
  });
});
