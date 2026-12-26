"use client";

import { Canvas, invalidate, type ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { Environment, Grid, Lightformer } from "@react-three/drei";
import type { ComponentSpec } from "@echidna/core";
import { partTemperature } from "@echidna/rules";
import { partsById } from "@echidna/library";
import type { Group } from "three";

import { modulePower, screenTemperature } from "@/lib/simulation/screens";
import { pinCurrentLookup, trackCurrents } from "@/lib/board/currents";
import { footprints, resistorBands } from "@/lib/board/footprints";
import { projectCopper, projectDrills } from "@/lib/board/copper";
import { buzzerPowered, BUZZERS } from "@/lib/simulation/buzzers";
import { LED_NOMINAL_CURRENT } from "@/lib/simulation/ledState";
import { paramValue, switchClosed } from "@/lib/project/model";
import { BOARD, clampToBoard } from "@/lib/board/placement";
import { pinCurrentsAt } from "@/lib/simulation/switchOn";
import { useResolvedTheme } from "@/lib/useResolvedTheme";
import { moduleTop, PartMesh } from "./viewport/PartMesh";
import { applyMaskColour } from "./viewport/materials";
import { seatLift, seatOf } from "@/lib/project/slots";
import { HostPopulation } from "./viewport/SmallParts";
import { CurrentFlow } from "./viewport/CurrentFlow";
import { StackedBoards } from "./viewport/PhoneMesh";
import { useProjectStore } from "@/stores/project";
import { CHASSIS } from "@/lib/project/foundation";
import { useLayoutStore } from "@/stores/layout";
import { useStudioStore } from "@/stores/studio";
import { Footprint } from "./viewport/Footprint";
import { CameraRig } from "./viewport/CameraRig";
import { TraceGlow } from "./viewport/TraceGlow";
import { HeatGlow } from "./viewport/HeatGlow";
import { alarmOf } from "@/lib/codegen/model";
import { Chassis } from "./viewport/Chassis";
import { Traces } from "./viewport/Traces";
import { Board } from "./viewport/Board";

/** Placements in the store are in metres; the board and parts are modelled in millimetres. */
const MM = 0.001;
const TOP = BOARD.thickness * MM;
/** Framing radius as a fraction of the board's half-diagonal: slightly inside it, so "fit" fills a wide view without cropping the corners. */
const FRAME_RADIUS = 0.85;
/** Just outside the half-diagonal, so a tall view such as a phone shows the whole board. */
const NARROW_FRAME_RADIUS = 1.05;
const SNAP = 0.0005;
/** Transistors print their part number, taken from the end of the spec ID, on the body. */
const TRANSISTOR_KINDS = new Set(["npn", "pnp", "nmos", "pmos"]);

const gridColours = {
  light: { cell: "#E9DFCF", section: "#D2C4AE" },
  dark: { cell: "#1C1B1F", section: "#2C2A30" },
} as const;

/** Outline colours: selection uses the brand orange; issues use status colours, never orange. */
const highlights = { selected: "#DE640E", fail: "#D92D20", warn: "#EAB308" } as const;

const snap = (v: number) => Math.round(v / SNAP) * SNAP;

/** The page's monospace face, once loaded, so silkscreen matches the rest of the studio. */
const useMonoFont = () => {
  const [family, setFamily] = useState("ui-monospace, monospace");
  useEffect(() => {
    let live = true;
    const value = getComputedStyle(document.body).getPropertyValue("--font-mono").trim();
    void document.fonts.ready.then(() => {
      if (live && value) setFamily(value);
    });
    return () => {
      live = false;
    };
  }, []);
  return family;
};

/** Exposes the scene to `window.__echidna.three` in development, for inspecting the camera and renderer. */
const DevHandle = () => {
  const get = useThree((s) => s.get);
  useEffect(() => {
    if (process.env.NODE_ENV === "development")
      window.__echidna = { ...window.__echidna, three: get };
  }, [get]);
  return null;
};

/** Studio lighting baked into an environment map: a large soft key overhead and strip lights for edge highlights. */
const StudioLighting = ({ reach }: { reach: number }) => (
  <>
    <Environment resolution={256} frames={1} environmentIntensity={0.9}>
      <color attach="background" args={["#303136"]} />
      <Lightformer
        form="rect"
        intensity={3}
        position={[0, 2, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        scale={[3, 3, 1]}
      />
      <Lightformer form="rect" intensity={1.4} position={[0, 1.1, -2]} scale={[5, 1.6, 1]} />
      <Lightformer
        form="rect"
        intensity={0.7}
        position={[0, 1.1, 2]}
        rotation={[0, Math.PI, 0]}
        scale={[5, 1.2, 1]}
      />
      <Lightformer
        form="rect"
        intensity={1.6}
        position={[-2, 0.6, 0.5]}
        rotation={[0, Math.PI / 2, 0]}
        scale={[4, 0.5, 1]}
      />
      <Lightformer
        form="rect"
        intensity={1.2}
        position={[2, 0.8, -0.5]}
        rotation={[0, -Math.PI / 2, 0]}
        scale={[4, 0.4, 1]}
      />
      {/* Soft fill from below, so the solder side reads in the underside view. */}
      <Lightformer
        form="rect"
        intensity={0.9}
        position={[0, -2, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[3, 3, 1]}
      />
    </Environment>
    <ambientLight intensity={0.15} />
    <directionalLight position={[-0.05, -0.12, -0.04]} intensity={0.5} />
    <directionalLight
      position={[0.12, 0.3, 0.16]}
      intensity={1.6}
      castShadow
      shadow-mapSize={[2048, 2048]}
      shadow-bias={-0.0002}
      shadow-normalBias={0.00004}
      shadow-camera-left={-reach}
      shadow-camera-right={reach}
      shadow-camera-top={reach}
      shadow-camera-bottom={-reach}
      shadow-camera-near={0.1}
      shadow-camera-far={0.6}
    />
  </>
);

/** Hides its children while the camera is below the board, so the floor grid never covers the underside. */
const AboveBoardOnly = ({ children }: { children: ReactNode }) => {
  const ref = useRef<Group>(null);
  useFrame(({ camera }) => {
    if (ref.current) ref.current.visible = camera.position.y > 0;
  });
  return <group ref={ref}>{children}</group>;
};

export const ViewportCanvas = () => {
  const colours = gridColours[useResolvedTheme()];
  const fontFamily = useMonoFont();
  const components = useProjectStore((s) => s.components);
  const board = useProjectStore((s) => s.board);
  const boardSize = useProjectStore((s) => s.boardSize);
  const foundation = useProjectStore((s) => s.foundation);
  const onPcb = foundation === "pcb";
  const wires = useProjectStore((s) => s.wires);
  const projectName = useProjectStore((s) => s.name);
  const maskColour = useLayoutStore((s) => s.maskColour);
  const overlays = useLayoutStore((s) => s.overlays);
  const ambient = useProjectStore((s) => s.ambientTemperature);
  const placeOnBoard = useProjectStore((s) => s.placeOnBoard);
  const selection = useStudioStore((s) => s.selection);
  const select = useStudioStore((s) => s.select);
  const slots = useProjectStore((s) => s.slots);
  const violations = useStudioStore((s) => s.violations);
  const simulation = useStudioStore((s) => s.simulation);
  const settledCurrents = useStudioStore((s) => s.simulation?.solution?.pinCurrents);
  const settledPower = useStudioStore((s) => s.simulation?.solution?.componentPower);
  const switchOn = useStudioStore((s) => s.switchOn?.outcome);
  const playhead = useStudioStore((s) => s.playhead);
  const pinCurrents = useMemo(
    () =>
      playhead !== null && switchOn?.ok && switchOn.solution
        ? pinCurrentsAt(switchOn.solution, playhead)
        : settledCurrents,
    [playhead, switchOn, settledCurrents],
  );
  const [dragging, setDragging] = useState<{
    id: string;
    dx: number;
    dz: number;
    from: typeof board;
  } | null>(null);
  // Copper depends only on which part sits where, so route from a key that ignores values and variants: editing a
  // resistance must not re-route the board and re-cut every drilled hole while the verdict waits.
  const footprintKey = useProjectStore((s) =>
    s.components.map((c) => `${c.id}:${c.specId}`).join(","),
  );
  const placedParts = useMemo(
    () =>
      footprintKey
        ? footprintKey.split(",").map((entry) => {
            const [id = "", specId = ""] = entry.split(":");
            return { id, specId };
          })
        : [],
    [footprintKey],
  );
  // Routing is too slow to redo on every pointer move, so while a part is dragged the copper keeps the routing for
  // where parts stood when the drag began, and re-routes when it is dropped. The part's holes follow it throughout.
  const routedBoard = dragging ? dragging.from : board;
  const copper = useMemo(
    () => projectCopper({ components: placedParts, wires, board: routedBoard, boardSize }),
    [placedParts, wires, routedBoard, boardSize],
  );
  const drills = useMemo(
    () => projectDrills({ components: placedParts, board }),
    [placedParts, board],
  );
  // A chassis has no copper for current to flow in.
  const showCurrent = onPcb && overlays.includes("current");
  const showHeat = overlays.includes("heat") && settledPower !== undefined;
  // Follows the switch-on playhead like the LEDs do, so scrubbing shows current building up in the copper.
  const trackFlow = useMemo(
    () =>
      showCurrent && pinCurrents
        ? trackCurrents(copper.routing, pinCurrentLookup(components, partsById, pinCurrents))
        : null,
    [showCurrent, pinCurrents, copper.routing, components],
  );
  const legend = [projectName.trim().toUpperCase(), "REV A"].filter(Boolean).join("  ·  ");

  useEffect(() => {
    applyMaskColour(maskColour);
    invalidate();
  }, [maskColour]);

  useEffect(() => {
    if (!dragging) return;
    const end = () => setDragging(null);
    window.addEventListener("pointerup", end);
    return () => window.removeEventListener("pointerup", end);
  }, [dragging]);

  const worst = (id: string) => {
    const issues = violations.filter((v) => v.componentId === id);
    if (issues.some((v) => v.severity === "fail")) return highlights.fail;
    if (issues.some((v) => v.severity === "warn")) return highlights.warn;
    return null;
  };

  /** Whether a part has the supply it works from. A dev board supplies itself, so it is on whenever the solve ran. */
  const isPowered = (id: string, spec: ComponentSpec) => {
    if (!simulation?.solution) return false;
    const { build, solution } = simulation;
    if (spec.host) return true;
    if (BUZZERS[spec.id]) return buzzerPowered(build, solution, spec, id);
    return modulePower(build, solution, spec, id)?.on === true;
  };

  const startDrag = (id: string) => (e: ThreeEvent<PointerEvent>) => {
    if (e.button !== 0 || e.nativeEvent.defaultPrevented) return;
    e.stopPropagation();
    select({ kind: "component", id });
    // A module seated in a slot is held by its host, so dragging it moves the host and everything seated in it.
    const { components: parts, slots } = useProjectStore.getState();
    const held = seatOf({ components: parts, slots }, partsById, id)?.hostId ?? id;
    const at = board[held];
    if (at) setDragging({ id: held, dx: at.x - e.point.x, dz: at.z - e.point.z, from: board });
  };

  const onPlaneMove = (e: ThreeEvent<PointerEvent>) => {
    if (!dragging) return;
    const { x, z } = clampToBoard(
      snap(e.point.x + dragging.dx),
      snap(e.point.z + dragging.dz),
      boardSize,
    );
    placeOnBoard(dragging.id, x, z);
  };

  /**
   * Half the board's diagonal, in metres: what the camera frames and the key light's shadows cover. A chassis counts
   * its tallest part too, so the open lid or a tower cooler stays in view.
   */
  const headroom = foundation === "pcb" ? 0 : CHASSIS[foundation].headroom;
  const halfDiagonal = (Math.hypot(boardSize.width, boardSize.depth, headroom) / 2) * MM;

  return (
    <Canvas
      shadows="percentage"
      // Redraws only when something changes, so an idle board costs no GPU time. Only the flowing-current animation
      // needs every frame.
      frameloop={trackFlow ? "always" : "demand"}
      camera={{ position: [0.06, 0.08, 0.115], fov: 35, near: 0.0005, far: 5 }}
      gl={{ alpha: true }}
      dpr={[1, 2]}
      className={dragging ? "cursor-grabbing" : undefined}
    >
      {/* The key light's shadow map covers well past the board: where the edge of its coverage crossed the board, it
          drew a dotted line across it. */}
      <StudioLighting reach={halfDiagonal * 2.3} />
      <DevHandle />

      <group scale={MM}>
        {foundation === "pcb" ? (
          <>
            <Board
              {...boardSize}
              thickness={BOARD.thickness}
              drills={drills}
              legend={legend}
              fontFamily={fontFamily}
            />
            <Traces routing={copper.routing} thickness={BOARD.thickness} />
            <TraceGlow routing={copper.routing} thickness={BOARD.thickness} />
            {trackFlow && (
              <CurrentFlow
                routing={copper.routing}
                thickness={BOARD.thickness}
                currents={trackFlow}
              />
            )}
          </>
        ) : (
          <Chassis foundation={foundation} thickness={BOARD.thickness} />
        )}
      </group>

      {components.map((c) => {
        const spec = partsById.get(c.specId);
        const at = board[c.id];
        if (!spec || !at) return null;
        const footprint = footprints[spec.footprintId];
        const selected = selection?.kind === "component" && selection.id === c.id;
        const resistance = spec.kind === "resistor" ? paramValue(c, spec, "resistance") : undefined;
        const outputVoltage =
          spec.kind === "regulator" ? paramValue(c, spec, "outputVoltage") : undefined;
        const partNumber = TRANSISTOR_KINDS.has(spec.kind)
          ? spec.id.split("-").at(-1)?.toUpperCase()
          : undefined;
        const current = spec.kind === "led" ? (pinCurrents?.[c.id]?.[0] ?? 0) : 0;
        // Heat is the settled estimate: parts take seconds to warm, far longer than a switch-on run.
        const thermalResistance = spec.params.thermalResistance?.value;
        const temperature =
          showHeat && thermalResistance
            ? partTemperature(settledPower?.[c.id] ?? 0, { resistance: thermalResistance, ambient })
            : undefined;
        // A part on the upper board of a stacked logic board sits on top of it.
        const lift = seatLift({ components, slots }, partsById, c.id) * MM;
        const occupied = spec.host?.boards
          ? new Set(Object.values(slots).flatMap((s) => (s.hostId === c.id ? [s.slotId] : [])))
          : undefined;
        return (
          <group
            key={c.id}
            position={[at.x, TOP + lift, at.z]}
            rotation={[0, (-at.rotation * Math.PI) / 180, 0]}
            scale={MM}
            onPointerDown={startDrag(c.id)}
            onPointerOver={() => (document.body.style.cursor = "grab")}
            onPointerOut={() => (document.body.style.cursor = "")}
            onClick={(e) => e.stopPropagation()}
          >
            {footprint && (
              <Footprint
                footprint={footprint}
                designator={c.id}
                fontFamily={fontFamily}
                thickness={BOARD.thickness}
                outline={selected ? highlights.selected : worst(c.id)}
              />
            )}
            {footprint && temperature !== undefined && (
              <HeatGlow
                courtyard={footprint.courtyard}
                temperature={temperature}
                ambient={ambient}
              />
            )}
            {spec.host?.boards && occupied && (
              <StackedBoards host={spec.host} occupied={occupied} footprintId={spec.footprintId} />
            )}
            {spec.host && <HostPopulation spec={spec} boardTop={moduleTop(spec.footprintId)} />}
            <PartMesh
              specId={spec.id}
              footprintId={spec.footprintId}
              powered={isPowered(c.id, spec)}
              celsius={screenTemperature({ components, slots, ambientTemperature: ambient }, c.id)}
              alarm={alarmOf({ components, slots }, c.id)}
              bands={resistance === undefined ? undefined : resistorBands(resistance)}
              marking={
                outputVoltage === undefined
                  ? partNumber
                  : outputVoltage.toFixed(1).replace(".", "V")
              }
              glow={current / LED_NOMINAL_CURRENT}
              ledColour={c.variant}
              closed={spec.kind === "switch" ? switchClosed(spec, c.variant) : undefined}
            />
          </group>
        );
      })}

      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, TOP, 0]}
        onPointerMove={onPlaneMove}
        onClick={(e) => {
          if (e.delta < 4) select(null);
        }}
      >
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      <AboveBoardOnly>
        <Grid
          args={[1, 1]}
          position={[0, -0.0001, 0]}
          cellSize={0.005}
          sectionSize={0.025}
          cellColor={colours.cell}
          sectionColor={colours.section}
          cellThickness={0.6}
          sectionThickness={1}
          fadeDistance={0.5}
          fadeStrength={1.5}
          infiniteGrid
        />
      </AboveBoardOnly>
      <CameraRig
        enabled={!dragging}
        centre={[0, TOP + (headroom / 2) * MM, 0]}
        radius={halfDiagonal * FRAME_RADIUS}
        narrowRadius={halfDiagonal * NARROW_FRAME_RADIUS}
      />
    </Canvas>
  );
};
