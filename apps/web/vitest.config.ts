import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  test: {
    exclude: ["e2e/**", "node_modules/**"],
    // Device building is off by default; the suites that cover it run with it on.
    env: { NEXT_PUBLIC_DEVICE_BUILDING: "1" },
  },
  resolve: {
    alias: { "@": fileURLToPath(new URL(".", import.meta.url)) },
  },
});
