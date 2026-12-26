import { describe, expect, it } from "vitest";

import { hostnameOf, isLocalHost } from "./studio";

describe("local hosts", () => {
  it("treats only loopback hostnames as local", () => {
    for (const host of ["localhost", "127.0.0.1", "::1", "[::1]", "echidna.localhost"])
      expect(isLocalHost(host)).toBe(true);
    for (const host of ["echidna.app", "localhost.evil.com", "192.168.1.10", "echidna.vercel.app"])
      expect(isLocalHost(host)).toBe(false);
  });

  it("drops the port from a Host header", () => {
    expect(hostnameOf("localhost:3000")).toBe("localhost");
    expect(hostnameOf("[::1]:3000")).toBe("[::1]");
    expect(hostnameOf("echidna.app")).toBe("echidna.app");
  });
});
