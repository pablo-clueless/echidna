"use client";

import {
  AdditiveBlending,
  CanvasTexture,
  DoubleSide,
  MeshPhysicalMaterial,
  SRGBColorSpace,
} from "three";
import { type ReactNode, useEffect, useMemo } from "react";
import { invalidate } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";

import { type ScreenKind, screenLines, SCREENS } from "@/lib/simulation/screens";
import { drawScreen, SCREEN_CANVAS } from "@/lib/screenCanvas";
import { useBuzzerTone } from "@/lib/simulation/useBuzzerTone";
import { materials } from "./materials";
import { useNow } from "@/lib/useNow";
import { halo } from "./halo";

/**
 * Dev boards and plug-in modules, in millimetres, modelled on the real boards at the outlines in `footprints`: each
 * lies above the project's board on its pin header, its face up. No brand artwork.
 */
type Props = {
  specId: string;
  /** Whether the simulation gives it the supply it works from. */
  powered: boolean;
  /** The air temperature its program would read, for screens that show it. */
  celsius?: number | undefined;
  /** For a buzzer with an alarm, when it goes off, in minutes after midnight. */
  alarm?: number | undefined;
};

/** How high a module's board stands on its header's plastic, and how thick it is. */
const LIFT = 2.5;
const PCB = 1.6;
const TOP = LIFT + PCB;
const PITCH = 2.54;

const mask = (color: string) =>
  new MeshPhysicalMaterial({ color, roughness: 0.55, specularIntensity: 0.4 });

/** Solder mask and part colours the real modules come in. */
const colours = {
  piGreen: mask("#12613A"),
  unoTeal: mask("#0B6E78"),
  black: mask("#111215"),
  blue: mask("#123F8C"),
  green: mask("#1A6B3C"),
  purple: mask("#3E2466"),
  red: mask("#8E1A1A"),
  white: new MeshPhysicalMaterial({ color: "#EFEFEA", roughness: 0.5 }),
  dome: new MeshPhysicalMaterial({
    color: "#F6F6F2",
    roughness: 0.35,
    transparent: true,
    opacity: 0.92,
  }),
  trimmer: new MeshPhysicalMaterial({ color: "#2258B8", roughness: 0.45 }),
  orange: new MeshPhysicalMaterial({ color: "#C9691B", roughness: 0.5 }),
  brass: new MeshPhysicalMaterial({ color: "#C9A24A", metalness: 1, roughness: 0.3 }),
} as const;

type Material = (typeof colours)[keyof typeof colours] | (typeof materials)[keyof typeof materials];

/** A box standing on `y`, centred on `x` and `z`. */
const Block = ({
  at: [x, y, z],
  size: [w, h, d],
  material,
}: {
  at: [number, number, number];
  size: [number, number, number];
  material: Material;
}) => (
  <mesh position={[x, y + h / 2, z]} material={material} castShadow receiveShadow>
    <boxGeometry args={[w, h, d]} />
  </mesh>
);

/** An upright cylinder standing on `y`. */
const Can = ({
  at: [x, y, z],
  r,
  h,
  material,
}: {
  at: [number, number, number];
  r: number;
  h: number;
  material: Material;
}) => (
  <mesh position={[x, y + h / 2, z]} material={material} castShadow>
    <cylinderGeometry args={[r, r, h, 40]} />
  </mesh>
);

/** A module's circuit board, with plated mounting holes near its corners. */
const Pcb = ({
  w,
  d,
  colour,
  holes = [],
}: {
  w: number;
  d: number;
  colour: Material;
  holes?: [number, number][];
}) => (
  <group>
    <RoundedBox
      args={[w, PCB, d]}
      radius={0.3}
      smoothness={2}
      position={[0, LIFT + PCB / 2, 0]}
      material={colour}
      castShadow
      receiveShadow
    />
    {holes.map(([x, z]) => (
      <group key={`${x},${z}`} position={[x, TOP + 0.02, z]} rotation={[-Math.PI / 2, 0, 0]}>
        <mesh material={materials.gold}>
          <ringGeometry args={[1.35, 2.3, 28]} />
        </mesh>
        <mesh material={materials.cavity}>
          <circleGeometry args={[1.35, 28]} />
        </mesh>
      </group>
    ))}
  </group>
);

/** Holes a distance in from each corner. */
const corners = (w: number, d: number, inset: number): [number, number][] =>
  [-1, 1].flatMap((x) =>
    [-1, 1].map((z): [number, number] => [x * (w / 2 - inset), z * (d / 2 - inset)]),
  );

/** The pin strip that joins a module to the board below: plastic between them, pins through both, soldered on top. */
const Strip = ({
  count,
  x,
  z,
  along = "x",
}: {
  count: number;
  x: number;
  z: number;
  along?: "x" | "z";
}) => (
  <group position={[x, 0, z]} rotation={[0, along === "x" ? 0 : Math.PI / 2, 0]}>
    <Block at={[0, 0, 0]} size={[count * PITCH, LIFT, PITCH]} material={materials.epoxy} />
    {Array.from({ length: count }, (_, i) => (
      <group key={i} position={[(i - (count - 1) / 2) * PITCH, 0, 0]}>
        <Block at={[0, -2.4, 0]} size={[0.64, TOP + 3.4, 0.64]} material={materials.gold} />
        <mesh position={[0, TOP + 0.2, 0]} material={materials.solder}>
          <cylinderGeometry args={[0.45, 0.85, 0.5, 16]} />
        </mesh>
      </group>
    ))}
  </group>
);

/** A male header standing on a dev board, `rows` deep. */
const PinRows = ({ count, rows, x, z }: { count: number; rows: number; x: number; z: number }) => (
  <group position={[x, TOP, z]}>
    <Block at={[0, 0, 0]} size={[count * PITCH, LIFT, rows * PITCH]} material={materials.epoxy} />
    {Array.from({ length: count * rows }, (_, i) => (
      <Block
        key={i}
        at={[
          ((i % count) - (count - 1) / 2) * PITCH,
          LIFT,
          (Math.floor(i / count) - (rows - 1) / 2) * PITCH,
        ]}
        size={[0.64, 6, 0.64]}
        material={materials.gold}
      />
    ))}
  </group>
);

/** A female header, its contacts showing as dark openings. */
const Socket = ({ count, x, z }: { count: number; x: number; z: number }) => (
  <group position={[x, TOP, z]}>
    <Block at={[0, 0, 0]} size={[count * PITCH, 8.5, 2.5]} material={materials.epoxy} />
    {Array.from({ length: count }, (_, i) => (
      <Block
        key={i}
        at={[(i - (count - 1) / 2) * PITCH, 8.5, 0]}
        size={[1.1, 0.03, 1.1]}
        material={materials.cavity}
      />
    ))}
  </group>
);

/** A surface-mount chip with its legs along the two long sides, or on all four. */
const Chip = ({
  x,
  z,
  w,
  d,
  h = 1.2,
  legs = 0,
  quad = false,
}: {
  x: number;
  z: number;
  w: number;
  d: number;
  h?: number;
  legs?: number;
  quad?: boolean;
}) => {
  const row = (length: number) =>
    Array.from({ length: legs }, (_, i) => ((i + 0.5) / legs - 0.5) * length * 0.92);
  return (
    <group position={[x, TOP, z]}>
      <Block at={[0, 0.1, 0]} size={[w, h, d]} material={materials.epoxy} />
      {[-1, 1].flatMap((side) => [
        ...row(w).map((at) => (
          <Block
            key={`z${side},${at}`}
            at={[at, 0.02, side * (d / 2 + 0.4)]}
            size={[(w / legs) * 0.45, 0.25, 1]}
            material={materials.solder}
          />
        )),
        ...(quad
          ? row(d).map((at) => (
              <Block
                key={`x${side},${at}`}
                at={[side * (w / 2 + 0.4), 0.02, at]}
                size={[1, 0.25, (d / legs) * 0.45]}
                material={materials.solder}
              />
            ))
          : []),
      ])}
      <mesh
        position={[-w / 2 + 0.6, h + 0.12, d / 2 - 0.6]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={materials.cavity}
      >
        <circleGeometry args={[0.25, 16]} />
      </mesh>
    </group>
  );
};

/** Chip resistors and capacitors in a row. */
const Passives = ({
  x,
  z,
  count,
  along = "x",
}: {
  x: number;
  z: number;
  count: number;
  along?: "x" | "z";
}) => (
  <group position={[x, TOP, z]} rotation={[0, along === "x" ? 0 : Math.PI / 2, 0]}>
    {Array.from({ length: count }, (_, i) => (
      <group key={i} position={[(i - (count - 1) / 2) * 1.8, 0, 0]}>
        <Block at={[0, 0, 0]} size={[0.8, 0.5, 1.6]} material={materials.solder} />
        <Block
          at={[0, 0.02, 0]}
          size={[0.84, 0.52, 1]}
          material={i % 2 ? materials.ceramic : materials.epoxy}
        />
      </group>
    ))}
  </group>
);

/** A metal-shelled connector on the board's edge, its dark opening facing `facing`. */
const Port = ({
  at: [x, z],
  size: [w, h, d],
  facing,
  openings = 1,
}: {
  at: [number, number];
  size: [number, number, number];
  facing: "left" | "right" | "front";
  openings?: number;
}) => (
  <group position={[x, TOP, z]}>
    <Block at={[0, 0, 0]} size={[w, h, d]} material={materials.lead} />
    {Array.from({ length: openings }, (_, i) => {
      const tall = h / openings;
      const y = tall * i + tall * 0.16;
      return facing === "front" ? (
        <Block
          key={i}
          at={[0, y, d / 2]}
          size={[w * 0.84, tall * 0.68, 0.06]}
          material={materials.cavity}
        />
      ) : (
        <Block
          key={i}
          at={[(facing === "right" ? 1 : -1) * (w / 2), y, 0]}
          size={[0.06, tall * 0.68, d * 0.84]}
          material={materials.cavity}
        />
      );
    })}
  </group>
);

/** The light something lit throws on what is around it. */
const Glow = ({
  at,
  size,
  colour,
  opacity,
}: {
  at: [number, number, number];
  size: number;
  colour: string;
  opacity: number;
}) => (
  <sprite position={at} scale={size} raycast={() => null}>
    <spriteMaterial
      map={halo()}
      color={colour}
      transparent
      opacity={opacity}
      blending={AdditiveBlending}
      depthWrite={false}
      toneMapped={false}
    />
  </sprite>
);

/** A small surface-mount indicator LED, such as a board's power light. */
const Indicator = ({
  x,
  z,
  colour,
  lit,
}: {
  x: number;
  z: number;
  colour: string;
  lit: boolean;
}) => (
  <group position={[x, TOP, z]}>
    <Block at={[0, 0, 0]} size={[2, 0.3, 1.2]} material={colours.white} />
    <mesh position={[0, 0.5, 0]}>
      <boxGeometry args={[1.1, 0.4, 1]} />
      {lit ? (
        <meshBasicMaterial color={colour} toneMapped={false} />
      ) : (
        <meshStandardMaterial color="#D9D6C8" roughness={0.4} />
      )}
    </mesh>
    {lit && <Glow at={[0, 0.9, 0]} size={7} colour={colour} opacity={0.55} />}
  </group>
);

const screenLight: Readonly<Record<ScreenKind, string>> = {
  oled: "#8FD8FF",
  segments: "#FF3324",
  lcd: "#2F62FF",
  matrix: "#FF2A1A",
};

/** Redraws a display's texture and marks it for upload. */
const paint = (texture: CanvasTexture, kind: ScreenKind, text: string, lit: boolean) => {
  const context = (texture.image as HTMLCanvasElement).getContext("2d");
  if (!context) return;
  drawScreen(context, kind, text.split("\n"), lit);
  texture.needsUpdate = true;
};

/** A display's face, drawn live: what it shows while powered, and its dark glass, digits or dots while not. */
const Screen = ({
  kind,
  powered,
  celsius,
  at: [x, y, z],
  size: [w, d],
}: {
  kind: ScreenKind;
  powered: boolean;
  celsius: number | undefined;
  at: [number, number, number];
  size: [number, number];
}) => {
  const now = useNow(powered);
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    Object.assign(canvas, SCREEN_CANVAS[kind]);
    const made = new CanvasTexture(canvas);
    made.colorSpace = SRGBColorSpace;
    made.anisotropy = 8;
    return made;
  }, [kind]);
  useEffect(() => () => texture.dispose(), [texture]);
  const text = screenLines(kind, now, celsius).join("\n");
  useEffect(() => {
    paint(texture, kind, text, powered);
    invalidate();
  }, [texture, kind, text, powered]);

  return (
    <group position={[x, y, z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[w, d]} />
        {/* A lit screen is a light source, so it skips tone mapping; a dark one is lit by the room. */}
        {powered ? (
          <meshBasicMaterial key="lit" map={texture} toneMapped={false} />
        ) : (
          <meshStandardMaterial key="dark" map={texture} roughness={0.25} />
        )}
      </mesh>
      {powered && (
        <>
          <Glow
            at={[0, 1, 0]}
            size={Math.max(w, d) * 1.7}
            colour={screenLight[kind]}
            opacity={0.16}
          />
          <pointLight
            position={[0, 6, 0]}
            color={screenLight[kind]}
            intensity={0.0012}
            distance={0.06}
            decay={2}
          />
        </>
      )}
    </group>
  );
};

const RaspberryPi = ({ five, powered }: { five: boolean; powered: boolean }) => {
  const holes: [number, number][] = [-39, 19].flatMap((x) =>
    [-24.5, 24.5].map((z): [number, number] => [x, z]),
  );
  return (
    <group>
      <Pcb w={85} d={56} colour={colours.piGreen} holes={holes} />
      <Strip count={8} x={-10} z={-24.5} />
      {holes.map(([x, z]) => (
        <Can key={`${x},${z}`} at={[x, 0, z]} r={2.4} h={LIFT} material={colours.brass} />
      ))}
      <PinRows count={20} rows={2} x={-10} z={-24.5} />
      {/* The processor under its metal lid, memory beside it, and the wireless module's can. */}
      <Block at={[-13.5, TOP, -1]} size={[17, 0.9, 17]} material={colours.green} />
      <Block at={[-13.5, TOP + 0.9, -1]} size={[14, 1.3, 14]} material={materials.solder} />
      <Chip x={5} z={-1} w={12.4} d={15} h={0.9} />
      <Block at={[-31, TOP, -10]} size={[12, 1.6, 10]} material={materials.lead} />
      {five && <Chip x={17} z={6} w={12} d={12} h={1} />}
      <Chip x={-33} z={8} w={5} d={5} legs={6} quad h={0.9} />
      <Passives x={-24} z={11} count={5} />
      <Passives x={-4} z={11} count={7} />
      <Passives x={-1} z={-15} count={6} />
      {/* USB-C power and two micro HDMI along the front. */}
      <Port at={[-31.3, 25.3]} size={[9, 3.2, 7.4]} facing="front" />
      <Port at={[-16.7, 25.6]} size={[7, 3.2, 7]} facing="front" />
      <Port at={[-3.3, 25.6]} size={[7, 3.2, 7]} facing="front" />
      {five ? (
        [6, 11].map((x) => (
          <Block key={x} at={[x, TOP, 20]} size={[2.6, 5, 14]} material={colours.white} />
        ))
      ) : (
        <>
          <Block at={[11.2, TOP, 21]} size={[7, 6, 12.5]} material={materials.epoxy} />
          <mesh
            position={[11.2, TOP + 3, 28.4]}
            rotation={[Math.PI / 2, 0, 0]}
            material={materials.epoxy}
          >
            <cylinderGeometry args={[3, 3, 2.4, 32]} />
          </mesh>
          <Block at={[2.5, TOP, 17]} size={[2.6, 5.5, 20]} material={materials.epoxy} />
        </>
      )}
      {/* Two double USB ports and Ethernet on the right: the Pi 5 swapped their order. */}
      <Port at={[34.4, five ? 17.8 : -17.7]} size={[21.3, 13.5, 16]} facing="right" />
      {(five ? [-19, -1.1] : [1, 19]).map((z) => (
        <Port key={z} at={[36.2, z]} size={[17.5, 16, 13.1]} facing="right" openings={2} />
      ))}
      <Indicator x={-39.5} z={five ? 14 : -4} colour={five ? "#38E05A" : "#FF3B2A"} lit={powered} />
    </group>
  );
};

const Esp32 = ({ powered }: { powered: boolean }) => (
  <group>
    <Pcb w={54.4} d={27.9} colour={colours.black} />
    {[-12.7, 12.7].map((z) => (
      <Strip key={z} count={19} x={0} z={z} />
    ))}
    {/* The radio module: a metal can with the antenna's printed zigzag past its end. */}
    <Block at={[-14.5, TOP, 0]} size={[25.5, 0.8, 18]} material={colours.black} />
    <Block at={[-11.6, TOP + 0.8, 0]} size={[17.6, 2.3, 15.8]} material={materials.lead} />
    {Array.from({ length: 6 }, (_, i) => (
      <Block
        key={i}
        at={[-24 + (i % 2) * 0.6, TOP + 0.8, -6.5 + i * 2.6]}
        size={[4, 0.05, 0.6]}
        material={materials.gold}
      />
    ))}
    <Block at={[-26, TOP + 0.8, 0]} size={[0.6, 0.05, 13.6]} material={materials.gold} />
    <Chip x={7} z={3} w={5} d={5} legs={6} quad h={0.9} />
    <Chip x={9} z={-5} w={6.5} d={3.5} legs={3} h={1.5} />
    <Passives x={2} z={-3} count={4} along="z" />
    <Port at={[24.8, 0]} size={[5.8, 2.8, 7.6]} facing="right" />
    {[-7.6, 7.6].map((z) => (
      <group key={z}>
        <Block at={[21, TOP, z]} size={[4, 1.6, 3]} material={materials.lead} />
        <Can at={[21, TOP + 1.6, z]} r={0.9} h={0.6} material={materials.epoxy} />
      </group>
    ))}
    <Indicator x={15} z={6.5} colour="#FF3B2A" lit={powered} />
  </group>
);

const UnoR4 = ({ powered }: { powered: boolean }) => (
  <group>
    <Pcb
      w={68.9}
      d={53.3}
      colour={colours.unoTeal}
      holes={[
        [-20.5, -24],
        [31.7, -8.6],
        [31.7, 19.3],
        [-19.2, 24.2],
      ]}
    />
    <Strip count={8} x={10} z={-24.1} />
    <Socket count={10} x={-3.8} z={-24.1} />
    <Socket count={8} x={21} z={-24.1} />
    <Socket count={8} x={3.8} z={24.1} />
    <Socket count={6} x={23.6} z={24.1} />
    <Port at={[-32, -10.5]} size={[7.4, 3.2, 9]} facing="left" />
    <Block at={[-29.5, TOP, 15.5]} size={[13.7, 11, 9]} material={materials.epoxy} />
    <mesh
      position={[-36.4, TOP + 6.3, 15.5]}
      rotation={[0, -Math.PI / 2, 0]}
      material={materials.cavity}
    >
      <circleGeometry args={[3.1, 32]} />
    </mesh>
    <Chip x={9} z={6} w={10} d={10} legs={16} quad h={1.4} />
    <Chip x={-15} z={2} w={5} d={6} legs={4} h={1.5} />
    <Passives x={-6} z={-8} count={6} />
    <Passives x={9} z={-7} count={5} />
    <PinRows count={3} rows={2} x={28.5} z={3} />
    <Block at={[-26, TOP, -21.5]} size={[6, 2, 6]} material={materials.lead} />
    <Can at={[-26, TOP + 2, -21.5]} r={1.7} h={1.2} material={colours.white} />
    <Indicator x={24} z={-12} colour="#38E05A" lit={powered} />
  </group>
);

const HcSr04 = () => (
  <group>
    <Pcb w={45} d={20} colour={colours.blue} holes={corners(45, 20, 1.9)} />
    <Strip count={4} x={0} z={8.4} />
    {[-13, 13].map((x) => (
      <group key={x}>
        <Can at={[x, TOP, 0]} r={8} h={12} material={materials.lead} />
        <mesh
          position={[x, TOP + 12.03, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          material={materials.cavity}
        >
          <circleGeometry args={[6.9, 40]} />
        </mesh>
        <mesh position={[x, TOP + 12.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[6.9, 40]} />
          <meshStandardMaterial color="#8B8F96" metalness={0.8} roughness={0.5} wireframe />
        </mesh>
      </group>
    ))}
    <Block at={[0, TOP, -5]} size={[10, 3.4, 4]} material={materials.lead} />
    <Passives x={0} z={3} count={4} />
  </group>
);

const HcSr501 = () => (
  <group>
    <Pcb
      w={32}
      d={24}
      colour={colours.green}
      holes={[
        [-14, 0],
        [14, 0],
      ]}
    />
    <Strip count={3} x={0} z={10.4} />
    <Block at={[0, TOP, -1]} size={[23, 3, 18.6]} material={colours.white} />
    {/* The lens over the sensor: a ribbed plastic dome. */}
    <mesh position={[0, TOP + 3, -1]} scale={[1, 1, 0.82]} material={colours.dome} castShadow>
      <sphereGeometry args={[11.3, 14, 9, 0, Math.PI * 2, 0, Math.PI / 2]} />
    </mesh>
    {[-13.4, 13.4].map((x) => (
      <Block key={x} at={[x, TOP, 8]} size={[4.6, 3.4, 5]} material={colours.orange} />
    ))}
  </group>
);

const Bme280 = () => (
  <group>
    <Pcb
      w={15}
      d={12}
      colour={colours.purple}
      holes={[
        [-5.2, -3.6],
        [5.2, -3.6],
      ]}
    />
    <Strip count={4} x={0} z={4.4} />
    <Block at={[0, TOP, -2.5]} size={[2.5, 0.93, 2.5]} material={materials.solder} />
    <mesh
      position={[0.6, TOP + 0.95, -3.1]}
      rotation={[-Math.PI / 2, 0, 0]}
      material={materials.cavity}
    >
      <circleGeometry args={[0.22, 16]} />
    </mesh>
    <Passives x={0} z={0.6} count={4} />
  </group>
);

const Oled = ({ powered, celsius }: Omit<Props, "specId">) => (
  <group>
    <Pcb w={27.3} d={27.8} colour={colours.blue} holes={corners(27.3, 27.8, 2.2)} />
    <Strip count={4} x={0} z={-12.2} />
    <RoundedBox
      args={[26.7, 1.5, 19.3]}
      radius={0.2}
      smoothness={2}
      position={[0, TOP + 0.75, 0.6]}
      material={materials.glass}
      castShadow
    />
    <Screen
      kind="oled"
      powered={powered}
      celsius={celsius}
      at={[0, TOP + 1.53, -1.2]}
      size={[21.7, 10.9]}
    />
    <Block at={[0, TOP, 11.6]} size={[12, 0.3, 3.4]} material={materials.flex} />
  </group>
);

const Tm1637 = ({ powered, celsius }: Omit<Props, "specId">) => (
  <group>
    <Pcb w={42} d={24} colour={colours.blue} holes={corners(42, 24, 2.2).filter(([x]) => x < 0)} />
    <Strip count={4} x={19.2} z={0} along="z" />
    <Block at={[-1.5, TOP, 0]} size={[30.2, 7, 14.2]} material={colours.white} />
    <Block at={[-1.5, TOP + 7, 0]} size={[30.2, 0.2, 14.2]} material={materials.epoxy} />
    <Screen
      kind="segments"
      powered={powered}
      celsius={celsius}
      at={[-1.5, TOP + 7.23, 0]}
      size={[29.8, 13.9]}
    />
  </group>
);

const LedMatrix = ({ powered, celsius }: Omit<Props, "specId">) => (
  <group>
    <Pcb w={50} d={32} colour={colours.blue} holes={corners(50, 32, 2.4).filter(([x]) => x > 0)} />
    <Strip count={5} x={-23.2} z={0} along="z" />
    <Block at={[4.5, TOP, 0]} size={[32, 8, 32]} material={materials.epoxy} />
    <Screen
      kind="matrix"
      powered={powered}
      celsius={celsius}
      at={[4.5, TOP + 8.03, 0]}
      size={[31.6, 31.6]}
    />
    <Chip x={-16.5} z={0} w={5} d={15.4} legs={2} h={2} />
    <Can at={[-17, TOP, 12]} r={2.5} h={7} material={materials.graphite} />
  </group>
);

const Lcd = ({
  powered,
  celsius,
  w,
  d,
  x,
  colour,
}: Omit<Props, "specId"> & { w: number; d: number; x: number; colour: Material }) => (
  <group>
    <Pcb w={w} d={d} colour={colour} holes={corners(w, d, 2.4)} />
    <Strip count={4} x={x} z={0} along="z" />
    {/* The steel frame that clamps the glass, with the window in it. */}
    <RoundedBox
      args={[71.2, 7, 25.2]}
      radius={0.5}
      smoothness={2}
      position={[1.5, TOP + 3.5, 0]}
      material={materials.caseSteel}
      castShadow
    />
    <Screen
      kind="lcd"
      powered={powered}
      celsius={celsius}
      at={[1.5, TOP + 7.04, 0]}
      size={[64.5, 16.1]}
    />
  </group>
);

/** The colours the generated program turns the RGB LED, a second each. */
const RGB = ["#FF2418", "#1BFF4A", "#2A5BFF"] as const;

const Apa102 = ({ powered }: { powered: boolean }) => {
  const now = useNow(powered);
  const colour = RGB[now.getSeconds() % 3] ?? RGB[0];
  return (
    <group>
      <Pcb
        w={15}
        d={15}
        colour={colours.black}
        holes={[
          [-5.4, -5.4],
          [5.4, -5.4],
        ]}
      />
      <Strip count={4} x={0} z={5.8} />
      <Block at={[0, TOP, -1.6]} size={[5, 1.5, 5]} material={colours.white} />
      <mesh position={[0, TOP + 1.53, -1.6]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[2.05, 32]} />
        {powered ? (
          <meshBasicMaterial key="lit" color={colour} toneMapped={false} />
        ) : (
          <meshStandardMaterial key="dark" color="#D8D5BE" roughness={0.25} />
        )}
      </mesh>
      {powered && (
        <>
          <Glow at={[0, TOP + 2.4, -1.6]} size={26} colour={colour} opacity={0.75} />
          <pointLight
            position={[0, TOP + 5, -1.6]}
            color={colour}
            intensity={0.004}
            distance={0.06}
            decay={2}
          />
        </>
      )}
      <Passives x={0} z={2.4} count={3} />
    </group>
  );
};

/** Rings spreading from a buzzer while it sounds, so it shows as well as being heard. */
const SoundRings = ({ y }: { y: number }) => (
  <group position={[0, y, 0]} rotation={[-Math.PI / 2, 0, 0]}>
    {[8, 11, 14].map((r, i) => (
      <mesh key={r} position={[0, 0, i * 1.6]} raycast={() => null}>
        <ringGeometry args={[r, r + 0.5, 48]} />
        <meshBasicMaterial
          color="#FFB35C"
          transparent
          opacity={0.75 - i * 0.2}
          side={DoubleSide}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    ))}
  </group>
);

/**
 * A 12 mm round buzzer standing on `y`. An active one is sealed but for its sound hole, with a sticker over it as
 * sold; a passive one is open, showing its diaphragm.
 */
export const BuzzerCan = ({
  specId,
  powered,
  alarm,
  y = 0,
}: {
  specId: string;
  powered: boolean;
  alarm?: number | undefined;
  y?: number;
}) => {
  const sounding = useBuzzerTone(specId, powered, alarm) > 0;
  const open = specId === "buzzer-module-passive";
  const height = open ? 8.5 : 9.5;
  return (
    <group position={[0, y, 0]}>
      <Can at={[0, 0, 0]} r={6} h={height} material={materials.epoxy} />
      <mesh position={[0, height, 0]} rotation={[Math.PI / 2, 0, 0]} material={materials.epoxy}>
        <torusGeometry args={[5.55, 0.45, 12, 48]} />
      </mesh>
      <mesh
        position={[0, height + 0.04, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={open ? materials.copper : materials.cavity}
      >
        <circleGeometry args={[open ? 2.6 : 1.2, 32]} />
      </mesh>
      {/* The + moulded in the top, over the positive lead. */}
      {!open && (
        <group position={[-3.6, height, 0]}>
          <Block at={[0, 0, 0]} size={[1.8, 0.08, 0.4]} material={colours.white} />
          <Block at={[0, 0, 0]} size={[0.4, 0.08, 1.8]} material={colours.white} />
        </group>
      )}
      {sounding && <SoundRings y={height + 1.5} />}
    </group>
  );
};

const BuzzerModule = ({ specId, powered, alarm }: Props) => (
  <group>
    <Pcb
      w={32}
      d={14}
      colour={specId === "buzzer-module-passive" ? colours.black : colours.blue}
      holes={[[8.6, 0]]}
    />
    <Strip count={3} x={14.4} z={0} along="z" />
    <group position={[-7.5, 0, 0]}>
      <BuzzerCan specId={specId} powered={powered} alarm={alarm} y={TOP} />
    </group>
    <Chip x={3} z={-3.6} w={2.9} d={1.3} legs={2} h={1} />
    <Passives x={3} z={3} count={2} />
  </group>
);

const LightSensor = ({ powered }: { powered: boolean }) => (
  <group>
    <Pcb w={32} d={14} colour={colours.blue} holes={[[-8, 0]]} />
    <Strip count={3} x={14.4} z={0} along="z" />
    {/* The photoresistor at the end of the board, its cadmium sulphide track showing. */}
    <Can at={[-13, TOP + 1, 0]} r={2.5} h={2} material={colours.orange} />
    {[-1.4, -0.7, 0, 0.7, 1.4].map((z, i) => (
      <Block
        key={z}
        at={[-13 + (i % 2 ? 0.2 : -0.2), TOP + 3, z]}
        size={[3.2, 0.05, 0.28]}
        material={materials.ceramic}
      />
    ))}
    <Block at={[0, TOP, 0]} size={[6.6, 5, 6.6]} material={colours.trimmer} />
    <Can at={[1.4, TOP + 5, 1.4]} r={1.2} h={0.3} material={colours.brass} />
    <Chip x={7.6} z={0} w={3.9} d={4.9} legs={4} h={1.4} />
    <Indicator x={-4.6} z={-5} colour="#38E05A" lit={powered} />
  </group>
);

/**
 * A dev board or plug-in module as it really looks, with its screen, lights or sound rings on while it is powered.
 * @returns The model, or `null` for a part with none here.
 */
export const HeaderModule = ({ specId, powered, celsius, alarm }: Props): ReactNode => {
  const kind = SCREENS[specId];
  switch (specId) {
    case "raspberry-pi-4":
    case "raspberry-pi-5":
      return <RaspberryPi five={specId === "raspberry-pi-5"} powered={powered} />;
    case "esp32-devkitc":
      return <Esp32 powered={powered} />;
    case "arduino-uno-r4":
      return <UnoR4 powered={powered} />;
    case "hc-sr04":
      return <HcSr04 />;
    case "pir-hc-sr501":
      return <HcSr501 />;
    case "bme280":
      return <Bme280 />;
    case "light-sensor-ldr":
      return <LightSensor powered={powered} />;
    case "rgb-led-apa102":
      return <Apa102 powered={powered} />;
    case "buzzer-module-active":
    case "buzzer-module-passive":
      return <BuzzerModule specId={specId} powered={powered} alarm={alarm} />;
    case "lcd-1602-pcf8574":
      return (
        <Lcd powered={powered} celsius={celsius} w={80} d={36} x={-38} colour={colours.green} />
      );
    case "lcd-1602-i2c":
      return (
        <Lcd powered={powered} celsius={celsius} w={87} d={32} x={-41.5} colour={colours.black} />
      );
    default:
      if (kind === "oled") return <Oled powered={powered} celsius={celsius} />;
      if (kind === "segments") return <Tm1637 powered={powered} celsius={celsius} />;
      if (kind === "matrix") return <LedMatrix powered={powered} celsius={celsius} />;
      return null;
  }
};
