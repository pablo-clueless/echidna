import type { DcSolution } from "@echidna/solver/types";
import type { CircuitBuild } from "@echidna/library";

/** Current below this, in amperes, is solver leakage, not current a part carries. */
const NO_CURRENT = 1e-9;

type Element = CircuitBuild["circuit"]["elements"][number];

const voltageAt = (solution: DcSolution, node: string) => solution.nodeVoltages[node] ?? 0;

/** Ohm's law for a resistor, `V = I × R`, with the solved values. */
export type OhmsLaw = { voltage: number; current: number; resistance: number };

/**
 * Ohm's law as it applies to a solved resistor.
 * @param build - Circuit built for the solve.
 * @param solution - Its DC operating point.
 * @param id - The part's component ID.
 * @returns The voltage across it, the current through it and its resistance; `undefined` for anything but a resistor.
 */
export const ohmsLaw = (
  build: CircuitBuild,
  solution: DcSolution,
  id: string,
): OhmsLaw | undefined => {
  const element = build.circuit.elements.find((e) => e.id === id);
  if (element?.kind !== "resistor") return undefined;
  const [a = "", b = ""] = element.nodes;
  return {
    voltage: Math.abs(voltageAt(solution, a) - voltageAt(solution, b)),
    current: Math.abs(solution.pinCurrents[id]?.[0] ?? 0),
    resistance: element.resistance,
  };
};

/** The power law for a two-lead part, `P = V × I`, with the solved values. */
export type PowerLaw = { power: number; voltage: number; current: number };

/**
 * The power law as it applies to a solved two-lead part.
 * @param build - Circuit built for the solve.
 * @param solution - Its DC operating point.
 * @param id - The part's component ID.
 * @returns The voltage across it, the current through it and their product; `undefined` for parts with more or
 * fewer than two leads, where one voltage and one current don't describe it.
 */
export const powerLaw = (
  build: CircuitBuild,
  solution: DcSolution,
  id: string,
): PowerLaw | undefined => {
  const element = build.circuit.elements.find((e) => e.id === id);
  if (element?.nodes.length !== 2) return undefined;
  const [a = "", b = ""] = element.nodes;
  const voltage = Math.abs(voltageAt(solution, a) - voltageAt(solution, b));
  const current = Math.abs(solution.pinCurrents[id]?.[0] ?? 0);
  return { power: voltage * current, voltage, current };
};

/** Current between a junction and one lead of a part, in amperes, always positive. */
export type JunctionCurrent = { elementId: string; current: number };

/** Kirchhoff's current law at a junction: what flows in equals what flows out. */
export type CurrentLaw = {
  node: string;
  into: JunctionCurrent[];
  out: JunctionCurrent[];
  totalIn: number;
  totalOut: number;
};

/**
 * Kirchhoff's current law at one node of a solved circuit.
 * @param build - Circuit built for the solve.
 * @param solution - Its DC operating point.
 * @param node - The solver node, as in `build.netNodes`.
 * @returns The currents flowing into and out of the junction, largest first, leakage left out; `undefined` when
 * fewer than two leads meet there, so there is nothing to balance.
 */
export const currentLaw = (
  build: CircuitBuild,
  solution: DcSolution,
  node: string,
): CurrentLaw | undefined => {
  const into: JunctionCurrent[] = [];
  const out: JunctionCurrent[] = [];
  let leads = 0;
  for (const element of build.circuit.elements) {
    // A part with several leads on the junction counts once, with their net current.
    let current = 0;
    let touches = false;
    element.nodes.forEach((n, i) => {
      if (n !== node) return;
      touches = true;
      leads += 1;
      current += solution.pinCurrents[element.id]?.[i] ?? 0;
    });
    if (!touches || Math.abs(current) < NO_CURRENT) continue;
    // A pin's current is positive flowing into the part, which is out of the junction.
    (current > 0 ? out : into).push({ elementId: element.id, current: Math.abs(current) });
  }
  if (leads < 2) return undefined;
  const largestFirst = (a: JunctionCurrent, b: JunctionCurrent) => b.current - a.current;
  const total = (list: JunctionCurrent[]) => list.reduce((sum, c) => sum + c.current, 0);
  return {
    node,
    into: into.sort(largestFirst),
    out: out.sort(largestFirst),
    totalIn: total(into),
    totalOut: total(out),
  };
};

/** One part passed going round a loop, and how far the voltage rises (positive) or drops across it. */
export type LoopStep = { elementId: string; change: number };

/** Kirchhoff's voltage law round a closed loop: the rises and drops add up to zero. */
export type VoltageLaw = { steps: LoopStep[]; sum: number };

/**
 * Kirchhoff's voltage law round the shortest closed loop through a part.
 * @param build - Circuit built for the solve.
 * @param solution - Its DC operating point.
 * @param id - The part's component ID.
 * @returns The voltage change across each part going round the loop, starting at its largest rise, usually the
 * supply; `undefined` when the part is not in a closed loop.
 */
export const voltageLaw = (
  build: CircuitBuild,
  solution: DcSolution,
  id: string,
): VoltageLaw | undefined => {
  const element = build.circuit.elements.find((e) => e.id === id);
  if (!element) return undefined;
  const [start, end] = element.nodes;
  // An unwired lead has a node of its own, so no loop closes through it.
  if (start === undefined || end === undefined || start === end) return undefined;

  // Breadth-first from the part's second lead back to its first, through every other part.
  const edges = new Map<string, { to: string; element: Element }[]>();
  for (const other of build.circuit.elements) {
    if (other.id === id) continue;
    for (const from of other.nodes) {
      for (const to of other.nodes) {
        if (from === to) continue;
        const list = edges.get(from) ?? [];
        list.push({ to, element: other });
        edges.set(from, list);
      }
    }
  }
  const cameFrom = new Map<string, { from: string; element: Element }>();
  const queue = [end];
  const seen = new Set([end]);
  while (queue.length && !seen.has(start)) {
    const at = queue.shift() as string;
    for (const { to, element: via } of edges.get(at) ?? []) {
      if (seen.has(to)) continue;
      seen.add(to);
      cameFrom.set(to, { from: at, element: via });
      queue.push(to);
    }
  }
  if (!seen.has(start)) return undefined;

  const change = (from: string, to: string) => voltageAt(solution, to) - voltageAt(solution, from);
  const back: LoopStep[] = [];
  for (let at = start; at !== end;) {
    const step = cameFrom.get(at);
    if (!step) return undefined;
    back.push({ elementId: step.element.id, change: change(step.from, at) });
    at = step.from;
  }
  const loop = [{ elementId: id, change: change(start, end) }, ...back.reverse()];
  const first = loop.reduce((best, step, i) => (step.change > loop[best]!.change ? i : best), 0);
  const steps = [...loop.slice(first), ...loop.slice(0, first)];
  return { steps, sum: steps.reduce((sum, s) => sum + s.change, 0) };
};
