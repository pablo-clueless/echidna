import { createHmac, randomBytes } from "node:crypto";

import { sameText } from "./crypto";

const STEP_SECONDS = 30;
const DIGITS = 6;
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

/** Writes bytes in base 32, the form authenticator apps take keys in. */
export const base32 = (bytes: Uint8Array): string => {
  const bits = [...bytes].map((b) => b.toString(2).padStart(8, "0")).join("");
  return (bits.match(/.{1,5}/g) ?? [])
    .map((five) => ALPHABET[parseInt(five.padEnd(5, "0"), 2)])
    .join("");
};

const fromBase32 = (text: string): Buffer => {
  const bits = [...text].map((c) => ALPHABET.indexOf(c).toString(2).padStart(5, "0")).join("");
  return Buffer.from((bits.match(/.{8}/g) ?? []).map((byte) => parseInt(byte, 2)));
};

/** A new key for an authenticator app, 160 bits long. */
export const newTotpKey = (): string => base32(randomBytes(20));

/** The 30-second step a time falls in. */
export const totpStep = (ms: number): number => Math.floor(ms / 1000 / STEP_SECONDS);

/** The code an authenticator app shows during a step (RFC 6238, SHA-1, six digits). */
export const totpCode = (key: string, step: number): string => {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const mac = createHmac("sha1", fromBase32(key)).update(counter).digest();
  const at = mac[mac.length - 1]! & 0xf;
  const value = (mac.readUInt32BE(at) & 0x7fffffff) % 10 ** DIGITS;
  return String(value).padStart(DIGITS, "0");
};

/**
 * Checks a code, allowing for a clock half a minute out either way.
 * @param key - The app's key.
 * @param code - What was typed.
 * @param now - Current time in milliseconds.
 * @param lastStep - Step of the last code accepted; it and earlier ones are refused, so a code works once.
 * @returns The step the code belongs to, or null when it is wrong or used.
 */
export const matchTotp = (
  key: string,
  code: string,
  now: number,
  lastStep: number,
): number | null => {
  const typed = code.replace(/\s/g, "");
  const current = totpStep(now);
  for (const step of [current - 1, current, current + 1]) {
    if (step > lastStep && sameText(totpCode(key, step), typed)) return step;
  }
  return null;
};

/** The link that adds a key to an authenticator app. */
export const totpUri = (key: string, email: string): string =>
  `otpauth://totp/${encodeURIComponent(`Echidna:${email}`)}?secret=${key}&issuer=Echidna`;
