import { describe, expect, it } from "vitest";

import { base32, matchTotp, totpCode, totpStep } from "./totp";
import { decrypt, encrypt, sameText, sign } from "./crypto";

// RFC 6238's SHA-1 test key and times, with its codes cut to six digits.
const KEY = base32(Buffer.from("12345678901234567890"));

describe("authenticator codes", () => {
  it.each([
    [59, "287082"],
    [1111111109, "081804"],
    [1234567890, "005924"],
    [20000000000, "353130"],
  ])("match RFC 6238 at %i s", (seconds, code) => {
    expect(totpCode(KEY, totpStep(seconds * 1000))).toBe(code);
  });

  it("work once, half a minute either side, and not beyond", () => {
    const now = 1_700_000_000_000;
    const step = totpStep(now);
    expect(matchTotp(KEY, totpCode(KEY, step), now, 0)).toBe(step);
    expect(matchTotp(KEY, totpCode(KEY, step), now, step)).toBeNull();
    expect(matchTotp(KEY, totpCode(KEY, step - 1), now, 0)).toBe(step - 1);
    expect(matchTotp(KEY, totpCode(KEY, step - 2), now, 0)).toBeNull();
    expect(matchTotp(KEY, "", now, 0)).toBeNull();
  });
});

describe("secrets", () => {
  it("decrypt only with the same key and unchanged", () => {
    const sealed = encrypt("one", "text");
    expect(decrypt("one", sealed)).toBe("text");
    expect(() => decrypt("two", sealed)).toThrow();
  });

  it("sign for one purpose only", () => {
    expect(sameText(sign("s", "leave", "1"), sign("s", "leave", "1"))).toBe(true);
    expect(sameText(sign("s", "leave", "1"), sign("s", "other", "1"))).toBe(false);
  });
});
