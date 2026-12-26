import type { DcSolution } from "@echidna/solver/types";
import type { CircuitBuild } from "@echidna/library";
import { describe, expect, it } from "vitest";

import { currentLaw, ohmsLaw, powerLaw, voltageLaw } from "./laws";

/**
 * A 5 V supply across two branches: R1 (100 Ω) in series with an LED dropping 2 V, and R2 (500 Ω) on its own.
 * R1 carries 30 mA, R2 10 mA and the supply 40 mA.
 */
const build = {
  circuit: {
    ground: "0",
    elements: [
      { id: "V1", kind: "voltageSource", nodes: ["vcc", "0"], voltage: 5 },
      { id: "R1", kind: "resistor", nodes: ["vcc", "mid"], resistance: 100 },
      { id: "D1", kind: "diode", nodes: ["mid", "0"], saturationCurrent: 1e-19 },
      { id: "R2", kind: "resistor", nodes: ["vcc", "0"], resistance: 500 },
      { id: "R3", kind: "resistor", nodes: ["vcc", "p:R3/2"], resistance: 1000 },
    ],
  },
  netNodes: {},
  specs: {},
} as unknown as CircuitBuild;

const solution = {
  nodeVoltages: { "0": 0, vcc: 5, mid: 2, "p:R3/2": 5 },
  pinCurrents: {
    V1: [-0.04, 0.04],
    R1: [0.03, -0.03],
    D1: [0.03, -0.03],
    R2: [0.01, -0.01],
    R3: [0, 0],
  },
} as unknown as DcSolution;

describe("circuit laws", () => {
  it("gives Ohm's law for a resistor, and only a resistor", () => {
    const law = ohmsLaw(build, solution, "R1");
    expect(law).toEqual({ voltage: 3, current: 0.03, resistance: 100 });
    expect(law && law.current * law.resistance).toBeCloseTo(law?.voltage ?? NaN);
    expect(ohmsLaw(build, solution, "D1")).toBeUndefined();
  });

  it("gives the power law for a two-lead part", () => {
    expect(powerLaw(build, solution, "D1")).toEqual({ power: 0.06, voltage: 2, current: 0.03 });
  });

  it("balances the currents at a junction", () => {
    const law = currentLaw(build, solution, "vcc");
    expect(law?.into).toEqual([{ elementId: "V1", current: 0.04 }]);
    expect(law?.out).toEqual([
      { elementId: "R1", current: 0.03 },
      { elementId: "R2", current: 0.01 },
    ]);
    expect(law?.totalIn).toBeCloseTo(law?.totalOut ?? NaN);
  });

  it("has nothing to balance where one lead ends", () => {
    expect(currentLaw(build, solution, "p:R3/2")).toBeUndefined();
  });

  it("adds the rises and drops round a loop to zero, starting at the supply", () => {
    const law = voltageLaw(build, solution, "D1");
    expect(law?.steps).toEqual([
      { elementId: "V1", change: 5 },
      { elementId: "R1", change: -3 },
      { elementId: "D1", change: -2 },
    ]);
    expect(law?.sum).toBeCloseTo(0);
  });

  it("takes the shortest loop through a part", () => {
    expect(voltageLaw(build, solution, "R2")?.steps.map((s) => s.elementId)).toEqual(["V1", "R2"]);
  });

  it("finds no loop through a part with a lead left unwired", () => {
    expect(voltageLaw(build, solution, "R3")).toBeUndefined();
  });
});
