import { partsById, starterProjects } from "@echidna/library";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { firmwareTarget } from "@/lib/codegen/model";
import { useProjectStore } from "@/stores/project";
import en from "@/languages/en.json";
import { fitInSlot } from "./slots";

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

const store = () => useProjectStore.getState();

describe("starter projects", () => {
  beforeEach(() => {
    // Dev-board projects are circuit building, so they load with device building off.
    vi.stubEnv("NEXT_PUBLIC_DEVICE_BUILDING", "");
    store().clear();
  });

  it.each(starterProjects.map((p) => [p.id, p] as const))(
    "%s has a name and loads on a PCB with every module plugged into a slot it fits",
    (id, preset) => {
      expect(en.Builds).toHaveProperty([id, "name"]);
      store().loadBuild(id);
      const project = store();
      expect(project.foundation).toBe("pcb");
      expect(project.components.map((c) => c.specId)).toEqual([
        preset.hostId,
        ...Object.values(preset.modules),
      ]);

      const host = project.components[0];
      const hostSpec = partsById.get(preset.hostId);
      expect(Object.keys(project.slots)).toHaveLength(Object.keys(preset.modules).length);
      for (const [partId, at] of Object.entries(project.slots)) {
        expect(preset.modules[at.slotId]).toBe(
          project.components.find((c) => c.id === partId)?.specId,
        );
        const fit = fitInSlot(
          project,
          partsById,
          hostSpec!,
          host!.id,
          at.slotId,
          partsById.get(preset.modules[at.slotId]!)!,
          partId,
        );
        expect(fit.checks.filter((c) => c.severity === "fail")).toEqual([]);
      }
    },
  );

  it("writes code that drives the alarm clock's buzzer and talks to its display", () => {
    store().loadBuild("pi-alarm-clock");
    const target = firmwareTarget(store(), partsById);
    expect(target?.family).toBe("raspberryPi");
    expect(target?.peripherals.map((p) => p.type).sort()).toEqual(["i2c", "output"]);
    expect(target?.peripherals).toContainEqual(
      expect.objectContaining({ type: "output", alarm: 7 * 60 }),
    );
  });

  it("writes code that reads the shadow detector's light sensor", () => {
    store().loadBuild("pi-shadow-detector");
    expect(firmwareTarget(store(), partsById)?.peripherals.map((p) => p.type)).toEqual(["input"]);
  });
});
