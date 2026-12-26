import { LCD_COLUMNS, type ScreenKind } from "@/lib/simulation/screens";
import { screenPixels } from "@/lib/simulation/screenPixels";
import { SEGMENT_DIGITS } from "@/lib/codegen/drivers";

/** Canvas size each kind of display is drawn at, in pixels, in the proportions of its real face. */
export const SCREEN_CANVAS: Readonly<Record<ScreenKind, { width: number; height: number }>> = {
  oled: { width: 768, height: 384 },
  segments: { width: 640, height: 300 },
  lcd: { width: 1024, height: 256 },
  matrix: { width: 384, height: 384 },
};

/** Each segment's bar in a 17 × 34 digit, a to g: x, y, width, height. */
const BARS: readonly (readonly [number, number, number, number])[] = [
  [2.5, 0, 12, 3],
  [14, 2.5, 3, 12.5],
  [14, 19, 3, 12.5],
  [2.5, 31, 12, 3],
  [0, 19, 3, 12.5],
  [0, 2.5, 3, 12.5],
  [2.5, 15.5, 12, 3],
];

/**
 * Draws a display's face as it looks: an OLED's blue-white dots on black, four red 7-segment digits, an LCD's white
 * characters on its blue backlight, or a red LED matrix. Used for the inspector's preview and the 3D view.
 * @param context - A canvas of the size in `SCREEN_CANVAS`.
 * @param kind - The kind of display.
 * @param lines - From `screenLines`.
 * @param lit - Whether the display is powered. A dark one still shows its unlit dots, segments or glass.
 */
export const drawScreen = (
  context: CanvasRenderingContext2D,
  kind: ScreenKind,
  lines: string[],
  lit: boolean,
) => {
  const { width, height } = SCREEN_CANVAS[kind];
  const c = context;
  c.fillStyle = {
    oled: "#020305",
    segments: "#120404",
    lcd: lit ? "#1D4FE0" : "#14235A",
    matrix: "#0B0B0D",
  }[kind];
  c.fillRect(0, 0, width, height);

  if (kind === "segments") {
    const digits = (lines[0] ?? "").replace(":", "");
    const scale = height / 46;
    const off = "#2B0B0A";
    [...digits.padStart(4, " ")].forEach((digit, i) => {
      const segments = lit ? (SEGMENT_DIGITS[Number(digit)] ?? 0) : 0;
      const x0 = 5 + i * 22.5 + (i > 1 ? 7 : 0);
      BARS.forEach(([x, y, w, h], bit) => {
        c.fillStyle = (segments >> bit) & 1 ? "#FF3324" : off;
        c.beginPath();
        c.roundRect((x0 + x) * scale, (6 + y) * scale, w * scale, h * scale, 1.2 * scale);
        c.fill();
      });
    });
    c.fillStyle = lit ? "#FF3324" : off;
    for (const y of [16, 30]) {
      c.beginPath();
      c.arc(50.8 * scale, y * scale, 1.8 * scale, 0, Math.PI * 2);
      c.fill();
    }
    return;
  }

  const pixels = screenPixels(kind, lines);
  if (kind === "matrix") {
    const pitch = width / 8;
    pixels.on.forEach((on, i) => {
      c.fillStyle = lit && on ? "#FF2A1A" : "#3A1512";
      c.beginPath();
      c.arc(
        ((i % 8) + 0.5) * pitch,
        (Math.floor(i / 8) + 0.5) * pitch,
        pitch * 0.4,
        0,
        Math.PI * 2,
      );
      c.fill();
    });
    return;
  }
  if (kind === "oled") {
    if (!lit) return;
    const pitch = width / pixels.width;
    c.fillStyle = "#BFE9FF";
    pixels.on.forEach((on, i) => {
      if (on)
        c.fillRect(
          (i % pixels.width) * pitch,
          Math.floor(i / pixels.width) * pitch,
          pitch - 0.6,
          pitch - 0.6,
        );
    });
    return;
  }

  // The LCD: 16 × 2 character cells of 5 × 8 dots, the cells a dot apart, their faint background always visible.
  const margin = 28;
  const pitch = (width - margin * 2) / (LCD_COLUMNS * 6 - 1);
  const tall = (height - margin * 2) / 17;
  pixels.on.forEach((on, i) => {
    const x = i % pixels.width;
    const y = Math.floor(i / pixels.width);
    c.fillStyle = lit ? (on ? "#F4F8FF" : "#1946C9") : "#182A69";
    c.fillRect(
      margin + (x + Math.floor(x / 5)) * pitch,
      margin + (y + Math.floor(y / 8)) * tall,
      pitch * 0.92,
      tall * 0.92,
    );
  });
};
