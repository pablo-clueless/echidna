import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  hkdfSync,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

const IV_BYTES = 12;
const TAG_BYTES = 16;

/** A random token for a link, 256 bits long. */
export const newToken = (): string => randomBytes(32).toString("base64url");

/** What is stored in place of a token, so a leaked database holds no working links. */
export const hashToken = (token: string): string =>
  createHash("sha256").update(token).digest("base64url");

/** Signs a value for one purpose, so a signature made for one kind of link is no use in another. */
export const sign = (secret: string, purpose: string, value: string): string =>
  createHmac("sha256", secret).update(`${purpose}:${value}`).digest("base64url");

/** Compares two strings in a time that doesn't tell how much of them matched. */
export const sameText = (a: string, b: string): boolean => {
  const [x, y] = [Buffer.from(a), Buffer.from(b)];
  return x.length === y.length && timingSafeEqual(x, y);
};

const cipherKey = (secret: string) =>
  Buffer.from(hkdfSync("sha256", secret, "", "echidna-admin-totp", 32));

/** Encrypts text with a key derived from the app's secret (AES-256-GCM). */
export const encrypt = (secret: string, text: string): string => {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", cipherKey(secret), iv);
  const data = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64url");
};

/** Reverses {@link encrypt}; throws when the text was changed or the secret is another. */
export const decrypt = (secret: string, sealed: string): string => {
  const bytes = Buffer.from(sealed, "base64url");
  const cipher = createDecipheriv("aes-256-gcm", cipherKey(secret), bytes.subarray(0, IV_BYTES), {
    authTagLength: TAG_BYTES,
  });
  cipher.setAuthTag(bytes.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
  return Buffer.concat([
    cipher.update(bytes.subarray(IV_BYTES + TAG_BYTES)),
    cipher.final(),
  ]).toString("utf8");
};
