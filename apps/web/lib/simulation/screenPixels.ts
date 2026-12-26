import { LCD_COLUMNS, type ScreenKind } from "./screens";
import { MATRIX_DIGITS } from "@/lib/codegen/drivers";

/** A dot-matrix picture: `on[y * width + x]` is whether that dot is lit. */
export type Pixels = { width: number; height: number; on: boolean[] };

/** The 5 × 7 dot characters the screens use, a byte per column from the left, the top dot in bit 0. */
const GLYPHS: Readonly<Record<string, readonly number[]>> = {
  "0": [0x3e, 0x51, 0x49, 0x45, 0x3e],
  "1": [0x00, 0x42, 0x7f, 0x40, 0x00],
  "2": [0x42, 0x61, 0x51, 0x49, 0x46],
  "3": [0x21, 0x41, 0x45, 0x4b, 0x31],
  "4": [0x18, 0x14, 0x12, 0x7f, 0x10],
  "5": [0x27, 0x45, 0x45, 0x45, 0x39],
  "6": [0x3c, 0x4a, 0x49, 0x49, 0x30],
  "7": [0x01, 0x71, 0x09, 0x05, 0x03],
  "8": [0x36, 0x49, 0x49, 0x49, 0x36],
  "9": [0x06, 0x49, 0x49, 0x29, 0x1e],
  ":": [0x00, 0x36, 0x36, 0x00, 0x00],
  "-": [0x08, 0x08, 0x08, 0x08, 0x08],
  ".": [0x00, 0x60, 0x60, 0x00, 0x00],
  "°": [0x00, 0x06, 0x09, 0x09, 0x06],
  C: [0x3e, 0x41, 0x41, 0x41, 0x22],
  T: [0x01, 0x01, 0x7f, 0x01, 0x01],
  e: [0x38, 0x54, 0x54, 0x54, 0x18],
  m: [0x7c, 0x04, 0x78, 0x04, 0x78],
  p: [0x7c, 0x14, 0x14, 0x14, 0x08],
};

const blank = (width: number, height: number): Pixels => ({
  width,
  height,
  on: Array.from({ length: width * height }, () => false),
});

/** Writes text with its top-left dot at `x`, `y`, each dot drawn `scale` dots wide. Characters are 6 dots apart. */
const write = (pixels: Pixels, text: string, x: number, y: number, scale: number) => {
  [...text].forEach((character, i) => {
    GLYPHS[character]?.forEach((column, cx) => {
      for (let cy = 0; cy < 7; cy++) {
        if (!((column >> cy) & 1)) continue;
        for (let dy = 0; dy < scale; dy++)
          for (let dx = 0; dx < scale; dx++) {
            const px = x + (i * 6 + cx) * scale + dx;
            const py = y + cy * scale + dy;
            if (px >= 0 && px < pixels.width && py >= 0 && py < pixels.height)
              pixels.on[py * pixels.width + px] = true;
          }
      }
    });
  });
};

/** Width of text in dots, without the gap after the last character. */
const widthOf = (text: string, scale: number) => ([...text].length * 6 - 1) * scale;

/**
 * The dots a dot-matrix display lights to show its lines: the OLED's 128 × 64, the LCD's 16 × 2 characters of
 * 5 × 8 dots, or the LED matrix's 8 × 8.
 * @param kind - The kind of display.
 * @param lines - From `screenLines`.
 * @returns The picture. For the LCD, characters are packed side by side, 5 dots each, with no gaps.
 */
export const screenPixels = (kind: Exclude<ScreenKind, "segments">, lines: string[]): Pixels => {
  if (kind === "oled") {
    const pixels = blank(128, 64);
    const [time = "", detail = ""] = lines;
    write(pixels, time, Math.floor((128 - widthOf(time, 4)) / 2), 8, 4);
    write(pixels, detail, Math.floor((128 - widthOf(detail, 1)) / 2), 50, 1);
    return pixels;
  }
  if (kind === "matrix") {
    const pixels = blank(8, 8);
    [...(lines[0] ?? "")].slice(0, 2).forEach((digit, i) => {
      MATRIX_DIGITS[Number(digit)]?.forEach((row, y) => {
        for (let x = 0; x < 3; x++)
          if ((row >> (2 - x)) & 1) pixels.on[(y + 1) * 8 + i * 4 + x] = true;
      });
    });
    return pixels;
  }
  const pixels = blank(LCD_COLUMNS * 5, 16);
  lines.slice(0, 2).forEach((line, row) => {
    [...line].slice(0, LCD_COLUMNS).forEach((character, column) => {
      GLYPHS[character]?.forEach((bits, x) => {
        for (let y = 0; y < 7; y++)
          if ((bits >> y) & 1) pixels.on[(row * 8 + y) * pixels.width + column * 5 + x] = true;
      });
    });
  });
  return pixels;
};
