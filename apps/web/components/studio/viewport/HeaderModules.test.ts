import { describe, expect, it } from "vitest";
import { parts } from "@echidna/library";

import { HeaderModule } from "./HeaderModules";

/** Drawn as the bare TO-92 part it is, not as a module. */
const BARE = new Set(["ds18b20"]);

describe("HeaderModule", () => {
  it.each(
    parts.filter((p) => p.footprintId.startsWith("header/") && !BARE.has(p.id)).map((p) => p.id),
  )("has a model for %s", (specId) => {
    expect(HeaderModule({ specId, powered: true })).not.toBeNull();
  });
});
