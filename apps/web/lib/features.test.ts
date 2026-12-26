import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ComponentSpec } from "@echidna/core";
import { partsById } from "@echidna/library";

import { parseProjectFile, projectJson } from "@/lib/export/projectFile";
import { deviceBuilding, isDevicePart, partOffered } from "./features";
import { catalogueText } from "@/lib/assistant/catalogue";
import { executeTool } from "@/lib/assistant/execute";
import { systemPrompt } from "@/lib/assistant/prompt";
import { useProjectStore } from "@/stores/project";
import { apiTools } from "@/lib/assistant/tools";

// The store persists to localStorage, which it looks up as it is created; Node has none to offer.
vi.hoisted(() => {
  const items = new Map<string, string>();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
      removeItem: (key: string) => void items.delete(key),
    },
  });
});

const spec = (id: string) => partsById.get(id) as ComponentSpec;
const store = () => useProjectStore.getState();

describe("device parts", () => {
  it("tells device modules from circuit parts, sensors and dev boards", () => {
    for (const id of ["resistor", "led-5mm", "bme280", "raspberry-pi-5", "esp32-devkitc"])
      expect(isDevicePart(spec(id))).toBe(false);
    for (const id of ["b760-atx", "rtx-4090", "ultrabook-board", "fpv-frame-5in", "watch-display"])
      expect(isDevicePart(spec(id))).toBe(true);
  });

  it("offers device modules only when device building is on", () => {
    expect(partOffered(spec("rtx-4090"), false)).toBe(false);
    expect(partOffered(spec("rtx-4090"), true)).toBe(true);
    expect(partOffered(spec("resistor"), false)).toBe(true);
  });
});

describe("with device building off", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_DEVICE_BUILDING", "");
    store().clear();
  });
  afterEach(() => vi.unstubAllEnvs());

  it("is off unless the flag is set to 1", () => {
    expect(deviceBuilding()).toBe(false);
    vi.stubEnv("NEXT_PUBLIC_DEVICE_BUILDING", "1");
    expect(deviceBuilding()).toBe(true);
  });

  it("keeps device modules and builds out of the project, and circuits working", () => {
    expect(store().addComponent("b760-atx", { x: 0, y: 0 })).toBeNull();
    store().loadBuild("desktop-gaming");
    store().loadPreset("b760-atx");
    expect(store().components).toEqual([]);
    expect(store().foundation).toBe("pcb");

    expect(store().addComponent("resistor", { x: 0, y: 0 })).toBe("R1");
    store().loadPreset("raspberry-pi-5");
    expect(store().components.map((c) => c.specId)).toEqual(["raspberry-pi-5"]);
  });

  it("refuses the assistant's device tools", () => {
    expect(executeTool("add_part", { specId: "rtx-4090" }).isError).toBe(true);
    expect(executeTool("load_build", { buildId: "desktop-gaming" }).isError).toBe(true);
    expect(executeTool("load_preset", { hostSpecId: "b760-atx" }).isError).toBe(true);
    expect(store().components).toEqual([]);
    expect(executeTool("load_preset", { hostSpecId: "esp32-devkitc" }).isError).toBe(false);
  });

  it("leaves devices out of what the assistant is told", () => {
    expect(apiTools().map((t) => t.name)).not.toContain("load_build");
    expect(apiTools(true).map((t) => t.name)).toContain("load_build");
    expect(catalogueText()).toContain("- resistor:");
    expect(catalogueText()).not.toContain("- rtx-4090:");
    expect(catalogueText()).not.toContain("Reference builds");
    expect(catalogueText(true)).toContain("- rtx-4090:");
    expect(systemPrompt()).not.toContain("load_build");
  });

  it("won't open a device build's project file", () => {
    vi.stubEnv("NEXT_PUBLIC_DEVICE_BUILDING", "1");
    store().loadBuild("desktop-gaming");
    const device = projectJson(store(), "");
    store().loadExample();
    const circuit = projectJson(store(), "");
    vi.stubEnv("NEXT_PUBLIC_DEVICE_BUILDING", "");

    expect(parseProjectFile(device, partsById)).toEqual({ ok: false, error: { code: "devices" } });
    expect(parseProjectFile(device, partsById, true).ok).toBe(true);
    expect(parseProjectFile(circuit, partsById).ok).toBe(true);
  });
});
