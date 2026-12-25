import * as THREE from "three";
import { useMemo } from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { CameraRig, type Ease, type Shot } from "../../kit/Camera";
import type { ShotDef } from "../../kit/Shots";
import { msToFrame } from "../../kit/timeline";
import { RealPost } from "../../kit/real/Post";
import { RealStage } from "../../kit/real/Stage";
import { real } from "../../kit/real/textures";
import { tex } from "../../kit/flat/textures";
import WORDS from "./words.json";

// "How a dam holds back a whole lake", semi-realistic PBR look.
// One canyon valley in metres: river flows along Z (-Z upstream -> +Z downstream), dam spans X (-20..+20 m).
// Every physical state is a deterministic function of global frame `f` and `words.json`:
//   < w11     untouched river flowing through canyon valley
//   w11-17    stones drop and stack across z=0 with open gaps
//   w17-25    water backs up and pours in jets straight through the stone gaps
//   w25-36    clay fills the gaps and seals the wall; jets stop
//   w36-46    downstream drops to trickle; upstream rises into deep reservoir lake
//   w46-58    deep water pushes; whole stone+clay wall slides forward (w55-58 only)
//   w58-78    rebuilt in thick sloped concrete (wider at bottom); stops sliding
//   w78-94    spring rain + flood spills over top crest and chews away the toe
//   w94-117   curved spillway chute carved on right canyon flank; crest stays dry
//   w117-128  cutaway trench opens under base; seepage creeps underneath, lifting concrete slightly
//   w128-143  steel drain pipes drilled deep under foundation bleed pressure away; concrete settles
//   w143-151  wall curves upstream into a concrete arch anchored into canyon rock abutments
//   w174-186  water pushes on arch; mountain canyon walls push back
//   w186-END  hero payoff: complete concrete arch dam holding back the lake

export const w = (n: number) => msToFrame(WORDS[n].startMs);
export const END = msToFrame(WORDS[WORDS.length - 1].endMs + 1900);

export type V3 = [number, number, number];
export type Cam = { from: Shot; to: Shot; ease: Ease };
export const move = (from: Shot, to: Shot, ease: Ease = "inOut"): Cam => ({ from, to, ease });
export const sh = (pos: V3, look: V3, fov = 40): Shot => ({ pos, look, fov });

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const lerp = (f: number, a: number, b: number, v0 = 0, v1 = 1) => interpolate(f, [a, b], [v0, v1], clamp);
const smooth = (t: number) => t * t * (3 - 2 * t);
const elerp = (f: number, a: number, b: number, v0: number, v1: number) => v0 + (v1 - v0) * smooth(lerp(f, a, b, 0, 1));

// Sun high from +z so it shines down the canyon behind all cameras without casting one wall's shadow over the river.
const SUN = { elevation: 48, azimuth: 8 };

const rnd = (i: number) => {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

// ---- Story state functions ----
export const wallMode = (f: number): "none" | "stone" | "concrete" => {
  if (f < w(11)) return "none";
  if (f < w(58)) return "stone";
  return "concrete";
};

export const stoneSlideZ = (f: number) => {
  if (f < w(54)) return 0;
  return elerp(f, w(54), w(58) - 2, 0, 6.2);
};

// Arch curvature (0 = straight gravity wall, 1 = curved arch bowing upstream -8.5 m).
export const archCurve = (f: number) => (f < w(143) ? 0 : elerp(f, w(143), w(150), 0, 1));
export const archOffsetZ = (x: number, curve: number) => -8.5 * curve * Math.max(0, 1 - (x / 19.5) ** 2);

// Upstream reservoir water level (metres above riverbed y=0).
export const upstreamY = (f: number) => {
  if (f < w(17)) return 1.6;
  if (f < w(27)) return elerp(f, w(17), w(21), 1.6, 3.0);
  if (f < w(36)) return elerp(f, w(27), w(35), 3.0, 3.6);
  if (f < w(58)) return elerp(f, w(36), w(45), 3.6, 7.1);
  if (f < w(78)) return elerp(f, w(58), w(68), 7.1, 10.2);
  if (f < w(98)) return elerp(f, w(78), w(84), 10.2, 13.7);
  return elerp(f, w(98), w(112), 13.7, 11.8);
};

// Downstream river water level.
export const downstreamY = (f: number) => {
  if (f < w(32)) return 1.5;
  if (f < w(78)) return elerp(f, w(32), w(38), 1.5, 0.45);
  if (f < w(98)) return elerp(f, w(84), w(90), 0.45, 2.2);
  if (f < w(117)) return elerp(f, w(98), w(112), 2.2, 1.15);
  return 1.05;
};

// Cutaway trench open under dam base (w117..w143).
export const cutawayOn = (f: number) => f >= w(117) && f < w(143);

// Concrete dam uplift heave (+0.55 m when water creeps underneath, settles back when drained).
export const damLiftY = (f: number) => {
  if (f < w(121)) return 0;
  if (f < w(136)) return elerp(f, w(121), w(126), 0, 0.55);
  return elerp(f, w(136), w(142), 0.55, 0);
};

// ---- Materials ----
const RockMat: React.FC<{ color?: string; rep?: [number, number] }> = ({ color = "#ddd3c4", rep = [0.09, 0.09] }) => (
  <meshStandardMaterial color={color} map={real.earth(rep)} bumpMap={real.earth(rep)} bumpScale={1.0} roughness={0.94} />
);
const GrassMat: React.FC<{ rep?: [number, number] }> = ({ rep = [0.08, 0.08] }) => (
  <meshStandardMaterial map={real.grass(rep)} roughness={0.94} />
);
const ConcreteMat: React.FC<{ color?: string; rep?: [number, number]; emissive?: string; emissiveIntensity?: number }> = ({
  color = "#d8d3c8",
  rep = [0.22, 0.22],
  emissive = "#000000",
  emissiveIntensity = 0,
}) => (
  <meshStandardMaterial
    color={color}
    map={tex.concrete(rep, "#9d988f")}
    bumpMap={tex.bump(tex.concrete(rep, "#9d988f"))}
    bumpScale={0.55}
    roughness={0.86}
    emissive={emissive}
    emissiveIntensity={emissiveIntensity}
  />
);
const StoneMat: React.FC<{ color?: string }> = ({ color = "#a59b8e" }) => (
  <meshStandardMaterial
    color={color}
    map={tex.concrete([0.4, 0.4], "#8a8175")}
    bumpMap={tex.bump(tex.concrete([0.4, 0.4], "#8a8175"))}
    bumpScale={0.9}
    roughness={0.92}
  />
);
const ClayMat: React.FC = () => (
  <meshStandardMaterial
    color="#b0754a"
    map={real.earth([0.5, 0.5])}
    bumpMap={real.earth([0.5, 0.5])}
    bumpScale={0.8}
    roughness={0.92}
  />
);
const SteelMat: React.FC<{ color?: string }> = ({ color = "#626a72" }) => (
  <meshStandardMaterial map={tex.metal(color, [1, 1])} metalness={0.22} roughness={0.48} />
);
const GlowMat: React.FC<{ c?: string; i?: number; o?: number }> = ({ c = "#ffb020", i = 2.0, o = 1 }) => (
  <meshStandardMaterial color={c} emissive={c} emissiveIntensity={i} roughness={0.35} transparent={o < 1} opacity={o} depthWrite={o >= 1} />
);

// ---- Canyon Terrain (40 m gorge, extending ±300 m to horizon) ----
const canyonWallGeo = (s: 1 | -1, z0: number, z1: number, innerX = 14) => {
  const pts: [number, number][] = [
    [innerX, -12],
    [innerX, 0],
    [innerX + 2.4, 5],
    [innerX + 4.4, 10.5],
    [innerX + 7.0, 16],
    [280, 16],
    [280, -12],
  ];
  const vecs = pts.map(([x, y]) => new THREE.Vector2(x * s, y));
  if (s < 0) vecs.reverse();
  const shape = new THREE.Shape(vecs);
  const g = new THREE.ExtrudeGeometry(shape, { depth: z1 - z0, bevelEnabled: false });
  g.translate(0, 0, z0);
  return g;
};

const Canyon: React.FC<{ f: number }> = ({ f }) => {
  const cut = cutawayOn(f);
  const spillCarved = f >= w(94);
  const rockGlow = f >= w(151) && f < w(186) ? smooth(lerp(f, w(151), w(158))) * (1 - lerp(f, w(185), w(186) + 6)) : 0;

  const geos = useMemo(
    () => ({
      leftAll: canyonWallGeo(-1, -500, 500, 14),
      rightBack: canyonWallGeo(1, -500, -12, 14),
      rightFront: canyonWallGeo(1, 32, 500, 14),
      rightMidSolid: canyonWallGeo(1, -12, 32, 14),
      // When spillway is carved (z = -12..+32), inner rib stays at x=14..18, outer wall moves to x=22.6..280
      rightMidOuter: canyonWallGeo(1, -12, 32, 22.4),
      rightInnerRib: (() => {
        const pts: [number, number][] = [
          [14, -12],
          [14, 0],
          [16.2, 5],
          [17.6, 10.5],
          [18.2, 16],
          [18.8, 16],
          [18.8, -12],
        ];
        const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
        const g = new THREE.ExtrudeGeometry(shape, { depth: 44, bevelEnabled: false });
        g.translate(0, 0, -12);
        return g;
      })(),
    }),
    [],
  );

  // Plateau grass slabs
  const grassW = 259;
  return (
    <>
      {/* Left canyon rock & plateau */}
      <mesh geometry={geos.leftAll}>
        <RockMat />
      </mesh>
      <mesh position={[-21 - grassW / 2, 16.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[grassW, 1000]} />
        <GrassMat rep={[30, 80]} />
      </mesh>

      {/* Right canyon rock */}
      <mesh geometry={geos.rightBack}>
        <RockMat />
      </mesh>
      <mesh geometry={geos.rightFront}>
        <RockMat />
      </mesh>
      {!spillCarved ? (
        <mesh geometry={geos.rightMidSolid}>
          <RockMat />
        </mesh>
      ) : (
        <>
          <mesh geometry={geos.rightInnerRib}>
            <RockMat />
          </mesh>
          <mesh geometry={geos.rightMidOuter}>
            <RockMat />
          </mesh>
        </>
      )}

      {/* Right plateau grass (cut around spillway channel when carved) */}
      <mesh position={[21 + grassW / 2, 16.05, -256]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[grassW, 488]} />
        <GrassMat rep={[30, 40]} />
      </mesh>
      <mesh position={[21 + grassW / 2, 16.05, 266]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[grassW, 468]} />
        <GrassMat rep={[30, 40]} />
      </mesh>
      <mesh position={[(spillCarved ? 29.4 : 21) + grassW / 2, 16.05, 10]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[grassW, 44]} />
        <GrassMat rep={[30, 6]} />
      </mesh>

      {/* Riverbed floor: continuous at y=0, or with open cutaway trench (z=-3.5..+22, y=-6.5..0) */}
      <mesh position={[0, -6, -251.75]}>
        <boxGeometry args={[32, 12, 496.5]} />
        <RockMat color="#6d6458" rep={[0.14, 0.4]} />
      </mesh>
      {!cut ? (
        <mesh position={[0, -6, 248.25]}>
          <boxGeometry args={[32, 12, 503.5]} />
          <RockMat color="#6d6458" rep={[0.14, 0.4]} />
        </mesh>
      ) : (
        <>
          {/* Cutaway trench floor at y=-6.5, solid below it */}
          <mesh position={[0, -9.25, 9.25]}>
            <boxGeometry args={[32, 5.5, 25.5]} />
            <RockMat color="#63594d" rep={[0.2, 0.2]} />
          </mesh>
          {/* Downstream riverbed resuming after z=22 */}
          <mesh position={[0, -6, 261]}>
            <boxGeometry args={[32, 12, 478]} />
            <RockMat color="#6d6458" rep={[0.14, 0.4]} />
          </mesh>
          {/* Geological bedrock cross-section strata directly under dam footprint (z=-3.5..+4.0, y=-6.5..0.0) */}
          <mesh position={[0, -4.55, 0.25]}>
            <boxGeometry args={[28.4, 3.9, 7.5]} />
            <RockMat color="#5b5147" rep={[0.3, 0.15]} />
          </mesh>
          <mesh position={[0, -1.3, 0.25]}>
            <boxGeometry args={[28.4, 2.6, 7.5]} />
            <RockMat color="#7d7061" rep={[0.3, 0.15]} />
          </mesh>
        </>
      )}

      {/* Mountain ridges on the far upper rims for silhouette depth */}
      {[
        [-48, -45, 22, 14, 48],
        [52, -55, 24, 16, 54],
        [-58, -120, 32, 24, 70],
        [62, -135, 34, 26, 75],
        [-46, 42, 20, 11, 36],
        [50, 48, 22, 12, 40],
      ].map(([x, z, wBox, hBox, dBox], i) => (
        <mesh key={i} position={[x, 16 + hBox * 0.35, z]} rotation={[0, i * 0.35, (i % 2 ? 1 : -1) * 0.12]}>
          <coneGeometry args={[wBox, hBox, 6]} />
          <RockMat color={i % 2 ? "#8c7f70" : "#7c7266"} rep={[0.08, 0.08]} />
        </mesh>
      ))}

      {/* Distant closing mountain hills upstream (z=-230) so canyon ends naturally */}
      {[
        [-22, -230, 48, 38],
        [18, -245, 52, 44],
        [0, -270, 66, 52],
      ].map(([x, z, r, h], i) => (
        <mesh key={`far-${i}`} position={[x, h * 0.4, z]} rotation={[0, i * 0.5, 0]}>
          <coneGeometry args={[r, h, 7]} />
          <RockMat color={i === 2 ? "#7a8578" : "#877c6e"} rep={[0.06, 0.06]} />
        </mesh>
      ))}

      {/* Subtle warm compression highlight on canyon walls when rock shares load */}
      {rockGlow > 0.01 &&
        [-1, 1].map((s) => (
          <mesh key={s} position={[s * 17.6, 6.8, -0.5]} rotation={[0, 0, s * -0.35]}>
            <boxGeometry args={[2.2, 12, 7.2]} />
            <GlowMat c="#ffb02e" i={1.6 * rockGlow} o={0.45 * rockGlow} />
          </mesh>
        ))}
    </>
  );
};

// Trees kept well on upper plateaus away from camera sightlines and spillway
const TREES: [number, number, number][] = [];
for (let i = 0; TREES.length < 48 && i < 200; i++) {
  const side = i % 2 === 0 ? -1 : 1;
  const x = side * (29 + rnd(i + 11) * 48);
  const z = -140 + rnd(i + 37) * 200;
  if (z > -20 && z < 45 && Math.abs(x) < 38) continue;
  TREES.push([x, z, 0.95 + rnd(i + 71) * 0.65]);
}
const Trees: React.FC = () => (
  <>
    {TREES.map(([x, z, k], i) => (
      <group key={i} position={[x, 16, z]} scale={k}>
        <mesh position={[0, 1.5, 0]}>
          <cylinderGeometry args={[0.2, 0.3, 3.0, 7]} />
          <meshStandardMaterial color="#4c3b2c" roughness={0.9} />
        </mesh>
        {[
          [0, 3.8, 0, 2.0],
          [0.8, 3.1, 0.5, 1.4],
          [-0.7, 3.3, -0.4, 1.5],
        ].map(([fx, fy, fz, r], j) => (
          <mesh key={j} position={[fx, fy, fz]}>
            <icosahedronGeometry args={[r, 1]} />
            <meshStandardMaterial color={j % 2 ? "#3d6829" : "#4d7a31"} roughness={0.9} flatShading />
          </mesh>
        ))}
      </group>
    ))}
  </>
);

// ---- Phase 1-5: Stone Wall + Gaps + Clay Seal + Gap Water Jets ----
const BOULDERS: { x: number; y: number; z: number; rx: number; ry: number; rz: number; sx: number; sy: number; sz: number; dropIdx: number }[] = [
  // Bottom row (leaves 5 open gaps at x ≈ -9.2, -4.6, 0, +4.6, +9.2)
  { x: -12.6, y: 1.4, z: 0.1, rx: 1.7, ry: 2.3, rz: 1.4, sx: 0.2, sy: 0.1, sz: 0.3, dropIdx: 0 },
  { x: -7.0, y: 1.4, z: -0.2, rx: 1.6, ry: 2.2, rz: 1.5, sx: 0.6, sy: 0.4, sz: 0.1, dropIdx: 1 },
  { x: -2.3, y: 1.5, z: 0.2, rx: 1.6, ry: 2.3, rz: 1.6, sx: 0.1, sy: 0.9, sz: 0.2, dropIdx: 2 },
  { x: 2.3, y: 1.5, z: -0.1, rx: 1.6, ry: 2.3, rz: 1.5, sx: 0.4, sy: 0.2, sz: 0.7, dropIdx: 3 },
  { x: 7.0, y: 1.4, z: 0.1, rx: 1.6, ry: 2.2, rz: 1.6, sx: 0.9, sy: 0.1, sz: 0.4, dropIdx: 4 },
  { x: 12.6, y: 1.4, z: -0.2, rx: 1.7, ry: 2.3, rz: 1.4, sx: 0.3, sy: 0.8, sz: 0.2, dropIdx: 5 },
  // Second row
  { x: -11.4, y: 3.9, z: 0.0, rx: 1.7, ry: 2.0, rz: 1.4, sx: 0.5, sy: 0.3, sz: 0.1, dropIdx: 6 },
  { x: -6.8, y: 4.0, z: 0.2, rx: 1.5, ry: 2.1, rz: 1.5, sx: 0.2, sy: 0.7, sz: 0.5, dropIdx: 7 },
  { x: -2.3, y: 4.1, z: -0.1, rx: 1.5, ry: 2.1, rz: 1.4, sx: 0.8, sy: 0.2, sz: 0.3, dropIdx: 8 },
  { x: 2.4, y: 4.1, z: 0.1, rx: 1.5, ry: 2.1, rz: 1.5, sx: 0.1, sy: 0.6, sz: 0.8, dropIdx: 9 },
  { x: 6.9, y: 4.0, z: -0.2, rx: 1.5, ry: 2.1, rz: 1.4, sx: 0.7, sy: 0.4, sz: 0.2, dropIdx: 10 },
  { x: 11.4, y: 3.9, z: 0.1, rx: 1.7, ry: 2.0, rz: 1.5, sx: 0.4, sy: 0.1, sz: 0.6, dropIdx: 11 },
  // Top cap stones
  { x: -11.8, y: 6.2, z: -0.1, rx: 1.8, ry: 1.6, rz: 1.3, sx: 0.3, sy: 0.5, sz: 0.4, dropIdx: 12 },
  { x: -6.9, y: 6.3, z: 0.1, rx: 1.5, ry: 1.7, rz: 1.3, sx: 0.6, sy: 0.2, sz: 0.8, dropIdx: 13 },
  { x: -2.3, y: 6.4, z: 0.0, rx: 1.5, ry: 1.7, rz: 1.4, sx: 0.2, sy: 0.9, sz: 0.1, dropIdx: 14 },
  { x: 2.3, y: 6.4, z: 0.1, rx: 1.5, ry: 1.7, rz: 1.3, sx: 0.9, sy: 0.3, sz: 0.5, dropIdx: 15 },
  { x: 6.9, y: 6.3, z: -0.1, rx: 1.5, ry: 1.7, rz: 1.4, sx: 0.1, sy: 0.6, sz: 0.7, dropIdx: 16 },
  { x: 11.8, y: 6.2, z: 0.0, rx: 1.8, ry: 1.6, rz: 1.3, sx: 0.5, sy: 0.4, sz: 0.2, dropIdx: 17 },
];

const GAPS = [-9.2, -4.6, 0, 4.6, 9.2];

const StoneAndClayWall: React.FC<{ f: number }> = ({ f }) => {
  if (f < w(11) || f >= w(58)) return null;
  const slideZ = stoneSlideZ(f);
  const tilt = f >= w(54) ? elerp(f, w(54), w(58) - 2, 0, 0.09) : 0;

  return (
    <group position={[0, 0, slideZ]} rotation={[tilt, 0, 0]}>
      {/* Stacked boulders dropping during w(11)..w(16) */}
      {BOULDERS.map((b, i) => {
        const landAt = w(11) + Math.round((b.dropIdx / 17) * (w(16) - w(11)));
        const startAt = landAt - 7;
        if (f < startAt) return null;
        const t = lerp(f, startAt, landAt, 0, 1);
        const dropY = 18 * (1 - t * t);
        return (
          <mesh key={i} position={[b.x, b.y + dropY, b.z]} rotation={[b.sx, b.sy, b.sz]} scale={[b.rx, b.ry, b.rz]}>
            <dodecahedronGeometry args={[1, 0]} />
            <StoneMat color={i % 3 === 0 ? "#9c9183" : i % 3 === 1 ? "#b0a494" : "#897f73"} />
          </mesh>
        );
      })}

      {/* Clay fill packing each gap during w(27)..w(32) */}
      {f >= w(27) - 4 &&
        GAPS.map((gx, gi) => {
          const landAt = w(27) + gi * 6;
          if (f < landAt - 5) return null;
          const t = smooth(lerp(f, landAt - 5, landAt, 0, 1));
          return (
            <group key={gi} position={[gx, 0, 0]} scale={[t, t, 1]}>
              <mesh position={[0, 2.0, 0]}>
                <boxGeometry args={[1.65, 3.8, 2.6]} />
                <ClayMat />
              </mesh>
              <mesh position={[0, 5.2, 0]}>
                <boxGeometry args={[1.85, 3.2, 2.3]} />
                <ClayMat />
              </mesh>
            </group>
          );
        })}
    </group>
  );
};

// Water jets pouring through the 5 stone gaps (w17..w35)
const GapWaterJets: React.FC<{ f: number }> = ({ f }) => {
  if (f < w(17) || f >= w(35)) return null;
  const jetGeos = useMemo(
    () =>
      GAPS.map((gx) => {
        const pts = [
          new THREE.Vector3(gx, 3.2, -1.6),
          new THREE.Vector3(gx, 3.0, 1.5),
          new THREE.Vector3(gx, 2.2, 4.2),
          new THREE.Vector3(gx, 0.8, 6.8),
        ];
        return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.45, 10, false);
      }),
    [],
  );

  return (
    <>
      {GAPS.map((gx, gi) => {
        const shutAt = w(27) + gi * 6 + 3;
        const openK = smooth(lerp(f, w(17), w(20)));
        const shutK = 1 - smooth(lerp(f, shutAt - 4, shutAt));
        const k = openK * shutK;
        if (k <= 0.02) return null;
        return (
          <group key={gi}>
            <mesh geometry={jetGeos[gi]} scale={[k, k, 1]} userData={{ noShadow: true }}>
              <meshStandardMaterial
                color="#cbe7f7"
                roughness={0.08}
               
                transparent
                opacity={0.72 * k}
                emissive="#64a4cf"
                emissiveIntensity={0.2}
              />
            </mesh>
            {/* Flattened splash foam patches downstream (depthWrite=false) */}
            {[0, 1, 2].map((pi) => {
              const pulse = Math.abs(Math.sin(f * 0.25 + gi * 1.3 + pi));
              return (
                <mesh
                  key={pi}
                  position={[gx + (pi - 1) * 0.65, 1.55 + pulse * 0.15, 6.6 + pi * 0.9]}
                  scale={[1.1 * k, 0.18, 1.3 * k]}
                  userData={{ noShadow: true }}
                >
                  <sphereGeometry args={[0.75, 10, 8]} />
                  <meshStandardMaterial color="#eef8ff" roughness={0.6} transparent opacity={0.55 * k} depthWrite={false} />
                </mesh>
              );
            })}
          </group>
        );
      })}
    </>
  );
};

// Sliding wake debris (only w54..w58)
const SlideDebris: React.FC<{ f: number }> = ({ f }) => {
  if (f < w(54) || f >= w(58)) return null;
  const k = smooth(lerp(f, w(54), w(56)));
  return (
    <group>
      {Array.from({ length: 14 }, (_, i) => {
        const px = -12 + (i / 13) * 24;
        const pz = 1.5 + stoneSlideZ(f) + rnd(i + 30) * 2.5;
        return (
          <mesh key={i} position={[px, 0.25, pz]} rotation={[i, i * 1.4, 0]} scale={[1.2 * k, 0.45 * k, 1.2 * k]}>
            <dodecahedronGeometry args={[0.6, 0]} />
            <RockMat color="#6e5e4e" />
          </mesh>
        );
      })}
    </group>
  );
};

// ---- Phase 6-15: Concrete Dam (Gravity -> Curved Arch Dam) ----
const DAM_SEGS = 32;
const DAM_HALF_W = 19.8; // embeds neatly into canyon walls (wall inner face is at x=±14..±20)
const DAM_HEIGHT = 13.0;

const buildConcreteDamGeo = (curve: number) => {
  // Trapezoidal profile in (z, y) extruded across X with parabolic arch curvature -8.5 * curve * (1 - (x/19.5)^2)
  // Gravity thickness: base 8.5 m (z = -3.5..+5.0), crest 3.0 m (z = -3.5..-0.5)
  // Arch dam thickness: base 4.8 m, crest 2.2 m (sleek curved arch)
  const baseBack = -3.5;
  const baseFront = 5.0 - 3.7 * curve; // 5.0 -> 1.3
  const topBack = -3.5;
  const topFront = -0.5 - 0.8 * curve; // -0.5 -> -1.3

  // 2D cross section loop (6 vertices per slice)
  const prof: [number, number][] = [
    [baseBack, 0],
    [baseFront, 0],
    [topFront, DAM_HEIGHT],
    [topBack, DAM_HEIGHT],
  ];
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= DAM_SEGS; i++) {
    const u = i / DAM_SEGS;
    const x = -DAM_HALF_W + u * (DAM_HALF_W * 2);
    const dz = archOffsetZ(x, curve);
    for (let p = 0; p < 4; p++) {
      positions.push(x, prof[p][1], prof[p][0] + dz);
      uvs.push(u * 4, (p === 1 || p === 2 ? 1 : 0) + prof[p][1] / DAM_HEIGHT);
    }
  }

  for (let i = 0; i < DAM_SEGS; i++) {
    const b0 = i * 4;
    const b1 = (i + 1) * 4;
    // Upstream face (0 -> 3)
    indices.push(b0 + 0, b0 + 3, b1 + 3, b0 + 0, b1 + 3, b1 + 0);
    // Downstream face (1 -> 2)
    indices.push(b0 + 1, b1 + 1, b1 + 2, b0 + 1, b1 + 2, b0 + 2);
    // Top crest (3 -> 2)
    indices.push(b0 + 3, b0 + 2, b1 + 2, b0 + 3, b1 + 2, b1 + 3);
    // Bottom base (0 -> 1)
    indices.push(b0 + 0, b1 + 0, b1 + 1, b0 + 0, b1 + 1, b0 + 1);
  }
  // End caps
  indices.push(0, 1, 2, 0, 2, 3);
  const last = DAM_SEGS * 4;
  indices.push(last + 0, last + 3, last + 2, last + 0, last + 2, last + 1);

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
};

const ConcreteDam: React.FC<{ f: number }> = ({ f }) => {
  if (f < w(58) - 6) return null;
  const dropT = smooth(lerp(f, w(58) - 4, w(64)));
  const dropY = 22 * (1 - dropT);
  const liftY = damLiftY(f);
  const curve = archCurve(f);

  // Compute current geometry for this curve value
  const geo = useMemo(() => buildConcreteDamGeo(curve), [curve]);

  // Abutment rock-socket shoulders when curved into canyon walls
  const abutK = curve;
  // Subtle glow along base seam during uplift
  const upliftGlow = f >= w(121) && f < w(139) ? smooth(lerp(f, w(121), w(125))) * (1 - smooth(lerp(f, w(136), w(139)))) : 0;

  return (
    <group position={[0, dropY + liftY, 0]}>
      <mesh geometry={geo}>
        <ConcreteMat color="#d9d3c7" rep={[1.5, 1.0]} />
      </mesh>
      {/* Crest parapet / walkway lip */}
      {Array.from({ length: 16 }, (_, i) => {
        const u = (i + 0.5) / 16;
        const x = -17 + u * 34;
        const dz = archOffsetZ(x, curve);
        const nextDz = archOffsetZ(x + 0.5, curve);
        const yaw = Math.atan2(-(nextDz - dz), 0.5);
        const zFront = -0.5 - 0.8 * curve + dz;
        const zBack = -3.5 + dz;
        return (
          <group key={i} position={[x, DAM_HEIGHT + 0.35, (zFront + zBack) / 2]} rotation={[0, yaw, 0]}>
            <mesh position={[0, 0, (zFront - zBack) / 2 - 0.15]}>
              <boxGeometry args={[2.0, 0.7, 0.3]} />
              <ConcreteMat color="#e4dfd4" />
            </mesh>
            <mesh position={[0, 0, -(zFront - zBack) / 2 + 0.15]}>
              <boxGeometry args={[2.0, 0.7, 0.3]} />
              <ConcreteMat color="#e4dfd4" />
            </mesh>
          </group>
        );
      })}

      {/* Canyon wing abutments locking the arch into the rock walls */}
      {abutK > 0.05 &&
        [-1, 1].map((s) => (
          <mesh key={s} position={[s * 17.8, 6.5, 0.2]} scale={[abutK, 1, abutK]}>
            <boxGeometry args={[4.8, 13.4, 7.6]} />
            <ConcreteMat color="#c8c2b6" />
          </mesh>
        ))}

      {/* Glowing uplift water seam under concrete base */}
      {upliftGlow > 0.01 && (
        <mesh position={[0, -0.25, 0.7]} userData={{ noShadow: true }}>
          <boxGeometry args={[26, 0.5, 8.2]} />
          <GlowMat c="#3cc8ff" i={1.8 * upliftGlow} o={0.75 * upliftGlow} />
        </mesh>
      )}
    </group>
  );
};

// ---- Base pressure highlight (w65..w74: wider at bottom where push is strongest) ----
const BasePressureHint: React.FC<{ f: number }> = ({ f }) => {
  if (f < w(65) || f >= w(74)) return null;
  const vis = smooth(lerp(f, w(65), w(68))) * (1 - smooth(lerp(f, w(72), w(74))));
  return (
    <group>
      {[0, 1, 2, 3].map((row) => {
        const y = 1.2 + row * 2.2;
        const scale = (1 - row * 0.2) * vis;
        return [-7, 0, 7].map((x, j) => (
          <mesh key={`${row}-${j}`} position={[x, y, 5.2 - row * 1.1]} rotation={[0, 0, 0]} scale={[scale, scale, scale]} userData={{ noShadow: true }}>
            <boxGeometry args={[4.2, 0.45, 0.45]} />
            <GlowMat c="#ffaa2b" i={1.9 * vis} o={0.8 * vis} />
          </mesh>
        ));
      })}
    </group>
  );
};

// ---- Phase 7: Spring Rain + Overtopping Waterfall + Base Erosion ----
const RainStreaks: React.FC<{ f: number }> = ({ f }) => {
  if (f < w(78) || f >= w(95)) return null;
  const vis = smooth(lerp(f, w(78), w(81))) * (1 - smooth(lerp(f, w(92), w(95))));
  if (vis <= 0.02) return null;
  return (
    <group>
      {Array.from({ length: 48 }, (_, i) => {
        const x = (rnd(i + 1) - 0.5) * 44;
        const z = (rnd(i + 51) - 0.5) * 46;
        const y = 26 - ((f * 1.1 + rnd(i + 101) * 26) % 26);
        return (
          <mesh key={i} position={[x, y, z]} rotation={[0.08, 0, -0.14]} userData={{ noShadow: true }}>
            <boxGeometry args={[0.06, 1.8, 0.06]} />
            <meshBasicMaterial color="#dbeeff" transparent opacity={0.45 * vis} depthWrite={false} />
          </mesh>
        );
      })}
    </group>
  );
};

const OvertopWaterfall: React.FC<{ f: number }> = ({ f }) => {
  if (f < w(83) || f >= w(106)) return null;
  const flowK = smooth(lerp(f, w(83), w(87))) * (1 - smooth(lerp(f, w(99), w(106))));
  if (flowK <= 0.02) return null;

  const sheetGeo = useMemo(() => {
    const pts = [
      new THREE.Vector3(0, 13.4, -3.5),
      new THREE.Vector3(0, 13.35, -0.4),
      new THREE.Vector3(0, 9.5, 1.6),
      new THREE.Vector3(0, 4.5, 3.8),
      new THREE.Vector3(0, 0.4, 5.8),
    ];
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.45, 8, false);
    g.scale(26, 1, 1);
    return g;
  }, []);

  const chewK = f >= w(88) ? smooth(lerp(f, w(88), w(91))) * (1 - smooth(lerp(f, w(98), w(104)))) : 0;

  return (
    <group>
      <mesh geometry={sheetGeo} scale={[1, flowK, 1]} userData={{ noShadow: true }}>
        <meshStandardMaterial
          color="#c8e7fa"
          roughness={0.1}
         
          transparent
          opacity={0.78 * flowK}
          emissive="#64a9d8"
          emissiveIntensity={0.22}
        />
      </mesh>
      {/* Churning whitewater patches at downstream toe */}
      {Array.from({ length: 16 }, (_, i) => {
        const px = -11 + (i / 15) * 22;
        const bob = Math.abs(Math.sin(f * 0.3 + i * 1.1));
        return (
          <mesh key={i} position={[px, 1.0 + bob * 0.6 * flowK, 6.2 + (i % 3) * 0.9]} scale={[1.6, 0.25, 1.5]} userData={{ noShadow: true }}>
            <sphereGeometry args={[0.9 * flowK, 10, 8]} />
            <meshStandardMaterial color="#f2f9ff" roughness={0.5} transparent opacity={0.6 * flowK} depthWrite={false} />
          </mesh>
        );
      })}
      {/* Eroded scour pit & flying rock chunks chewing away the base */}
      {chewK > 0.02 && (
        <>
          <mesh position={[0, 0.25, 5.3]} userData={{ noShadow: true }}>
            <boxGeometry args={[22, 0.6, 2.2]} />
            <GlowMat c="#ff5040" i={1.8 * chewK} o={0.75 * chewK} />
          </mesh>
          {Array.from({ length: 10 }, (_, i) => {
            const t = ((f - w(88) + i * 4) % 24) / 24;
            const px = -9 + i * 2.0;
            const py = 0.6 + 3.2 * t * (1 - t) * 4;
            const pz = 5.6 + t * 4.5;
            return (
              <mesh key={i} position={[px, py, pz]} rotation={[t * 6, i, 0]}>
                <dodecahedronGeometry args={[0.38 * chewK, 0]} />
                <RockMat color="#6d5f51" />
              </mesh>
            );
          })}
        </>
      )}
    </group>
  );
};

// ---- Phase 8: Curved Side Spillway Chute (w94..END) ----
const SPILL_CURVE_PTS: V3[] = [
  [17.5, 11.2, -10],
  [20.2, 10.6, -3],
  [20.6, 7.6, 6],
  [20.4, 3.8, 17],
  [18.8, 0.9, 28],
];

const Spillway: React.FC<{ f: number }> = ({ f }) => {
  if (f < w(94)) return null;
  const buildT = smooth(lerp(f, w(94), w(101)));
  const waterT = f >= w(103) ? smooth(lerp(f, w(103), w(109))) : 0;

  const { floorGeo, leftWallGeo, rightWallGeo, waterGeo } = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(SPILL_CURVE_PTS.map((p) => new THREE.Vector3(...p)));
    const makeChannelBand = (dx: number, dy: number, wBand: number, hBand: number) => {
      const sq = new THREE.Shape();
      sq.moveTo(-wBand / 2, -hBand / 2);
      sq.lineTo(wBand / 2, -hBand / 2);
      sq.lineTo(wBand / 2, hBand / 2);
      sq.lineTo(-wBand / 2, hBand / 2);
      sq.closePath();
      const offsetPts = curve.getPoints(36).map((p) => new THREE.Vector3(p.x + dx, p.y + dy, p.z));
      return new THREE.ExtrudeGeometry(sq, {
        steps: 48,
        bevelEnabled: false,
        extrudePath: new THREE.CatmullRomCurve3(offsetPts),
      });
    };
    return {
      floorGeo: makeChannelBand(0, -0.35, 3.8, 0.7),
      leftWallGeo: makeChannelBand(-1.95, 0.95, 0.55, 2.2),
      rightWallGeo: makeChannelBand(1.95, 0.95, 0.55, 2.2),
      waterGeo: makeChannelBand(0, 0.35, 3.2, 0.65),
    };
  }, []);

  return (
    <group position={[0, (1 - buildT) * -3, 0]}>
      <mesh geometry={floorGeo}>
        <ConcreteMat color="#d0cabf" rep={[0.5, 0.5]} />
      </mesh>
      <mesh geometry={leftWallGeo}>
        <ConcreteMat color="#ded8cd" rep={[0.5, 0.5]} />
      </mesh>
      <mesh geometry={rightWallGeo}>
        <ConcreteMat color="#ded8cd" rep={[0.5, 0.5]} />
      </mesh>
      {waterT > 0.02 && (
        <>
          <mesh geometry={waterGeo} scale={[1, waterT, 1]} userData={{ noShadow: true }}>
            <meshStandardMaterial
              color="#9fd7f5"
              roughness={0.08}
             
              transparent
              opacity={0.82 * waterT}
              emissive="#4a8cb8"
              emissiveIntensity={0.2}
            />
          </mesh>
          {/* Downstream plunge foam where spillway dumps safely into river */}
          {[0, 1, 2, 3].map((i) => {
            const p = Math.abs(Math.sin(f * 0.25 + i * 1.4));
            return (
              <mesh key={i} position={[17.8 - i * 1.2, 1.1 + p * 0.3, 28.5 + i * 0.9]} scale={[1.5, 0.25, 1.6]} userData={{ noShadow: true }}>
                <sphereGeometry args={[0.9 * waterT, 10, 8]} />
                <meshStandardMaterial color="#f2f9ff" roughness={0.5} transparent opacity={0.6 * waterT} depthWrite={false} />
              </mesh>
            );
          })}
        </>
      )}
    </group>
  );
};

// ---- Phase 9-10: Seepage Veins + Uplift Arrows + Drilled Drain Pipes ----
const FoundationCutawaySystem: React.FC<{ f: number }> = ({ f }) => {
  if (!cutawayOn(f)) return null;
  const seepageK = smooth(lerp(f, w(117), w(121))) * (1 - smooth(lerp(f, w(137), w(142))));
  const upliftK = f >= w(122) ? smooth(lerp(f, w(122), w(125))) * (1 - smooth(lerp(f, w(136), w(140)))) : 0;
  const drillStart = w(129);
  const drainOutK = f >= w(137) ? smooth(lerp(f, w(137), w(140))) : 0;

  const pipeX = [-9, -5.4, -1.8, 1.8, 5.4, 9];

  return (
    <group>
      {/* Glowing blue seepage veins creeping across bedrock face & under the concrete toe */}
      {seepageK > 0.02 && (
        <group>
          <mesh position={[0, -0.2, 4.15]} userData={{ noShadow: true }}>
            <boxGeometry args={[24, 0.35, 0.45]} />
            <GlowMat c="#38c8ff" i={2.3 * seepageK} o={0.9 * seepageK} />
          </mesh>
          {[-9, -4.5, 0, 4.5, 9].map((vx, i) => (
            <group key={i} position={[vx, -1.4, 4.12]}>
              <mesh userData={{ noShadow: true }}>
                <cylinderGeometry args={[0.24, 0.24, 2.6, 8]} />
                <GlowMat c="#38c8ff" i={2.2 * seepageK} o={0.85 * seepageK} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* Upward uplift force arrows pushing concrete up from below */}
      {upliftK > 0.02 &&
        [-7.5, -2.5, 2.5, 7.5].map((ax, i) => {
          const bounce = ((f * 0.14 + i * 0.5) % 1) * 1.2;
          return (
            <group key={i} position={[ax, -3.2 + bounce, 4.7]}>
              <mesh position={[0, 1.1, 0]} userData={{ noShadow: true }}>
                <coneGeometry args={[0.7, 1.3, 12]} />
                <GlowMat c="#40d4ff" i={2.4 * upliftK} o={0.9 * upliftK} />
              </mesh>
              <mesh position={[0, -0.1, 0]} userData={{ noShadow: true }}>
                <cylinderGeometry args={[0.24, 0.24, 1.6, 10]} />
                <GlowMat c="#40d4ff" i={2.4 * upliftK} o={0.9 * upliftK} />
              </mesh>
            </group>
          );
        })}

      {/* 6 Steel drain pipes drilled diagonally deep under foundation (w129..w133) */}
      {f >= drillStart &&
        pipeX.map((px, i) => {
          const pStart = drillStart + i * 3;
          if (f < pStart) return null;
          const t = smooth(lerp(f, pStart, pStart + 7));
          const len = 8.4 * t;
          return (
            <group key={i} position={[px, 1.4, 4.1]} rotation={[-0.62, 0, 0]}>
              <mesh position={[0, -len / 2, 0]}>
                <cylinderGeometry args={[0.34, 0.34, len, 14]} />
                <SteelMat color="#4f5860" />
              </mesh>
              <mesh position={[0, 0.15, 0]}>
                <cylinderGeometry args={[0.48, 0.48, 0.35, 14]} />
                <SteelMat color="#747e88" />
              </mesh>
              {/* Relief water bleeding out of drain pipe outlets at w137+ */}
              {drainOutK > 0.02 && (
                <mesh position={[0, 0.2, 1.3]} rotation={[Math.PI / 2 + 0.35, 0, 0]} userData={{ noShadow: true }}>
                  <cylinderGeometry args={[0.24 * drainOutK, 0.38 * drainOutK, 2.8 * drainOutK, 10]} />
                  <meshStandardMaterial color="#bfe7ff" roughness={0.08} transparent opacity={0.85 * drainOutK} emissive="#5ec2f5" emissiveIntensity={0.4} />
                </mesh>
              )}
            </group>
          );
        })}
    </group>
  );
};

// ---- Phase 5 & 12: Force Push Arrows ----
const ForceArrows: React.FC<{ f: number }> = ({ f }) => {
  // Stone slide push arrows (w46..w56)
  const slidePush = f >= w(46) && f < w(57) ? smooth(lerp(f, w(46), w(49))) * (1 - smooth(lerp(f, w(55), w(57)))) : 0;
  // Arch dam water push arrows (w174..w186)
  const archPush = f >= w(174) && f < w(186) ? smooth(lerp(f, w(174), w(177))) * (1 - smooth(lerp(f, w(184), w(186)))) : 0;
  // Mountain pushing back arrows (w181..w186)
  const mtnPush = f >= w(181) && f < w(186) ? smooth(lerp(f, w(181), w(183))) * (1 - smooth(lerp(f, w(184), w(186)))) : 0;
  // Arch compression load sweep along curve into canyon walls (w151..w174)
  const loadArc = f >= w(151) && f < w(174) ? smooth(lerp(f, w(151), w(155))) * (1 - smooth(lerp(f, w(171), w(174)))) : 0;

  return (
    <>
      {slidePush > 0.02 &&
        [-7, 0, 7].map((x, i) => {
          const z = -9 + ((f * 0.25 + i * 2) % 5);
          return (
            <group key={i} position={[x, 4.5, z]} rotation={[Math.PI / 2, 0, 0]}>
              <mesh userData={{ noShadow: true }}>
                <coneGeometry args={[0.85, 1.7, 12]} />
                <GlowMat c="#ff8822" i={2.2 * slidePush} o={0.9 * slidePush} />
              </mesh>
              <mesh position={[0, -1.6, 0]} userData={{ noShadow: true }}>
                <cylinderGeometry args={[0.3, 0.3, 2.0, 10]} />
                <GlowMat c="#ff8822" i={2.2 * slidePush} o={0.9 * slidePush} />
              </mesh>
            </group>
          );
        })}

      {loadArc > 0.02 &&
        [-1, 1].map((s) =>
          [0, 1, 2, 3].map((k) => {
            const u = (((f - w(151)) / 24 + k / 4) % 1 + 1) % 1;
            const x = s * u * 17.5;
            const dz = archOffsetZ(x, 1);
            const nextDz = archOffsetZ(x + s * 0.4, 1);
            const yaw = Math.atan2(s * 0.4, nextDz - dz);
            return (
              <mesh key={`${s}-${k}`} position={[x, 9.0, dz + 0.5]} rotation={[Math.PI / 2, 0, -yaw]} scale={loadArc} userData={{ noShadow: true }}>
                <coneGeometry args={[0.65, 1.4, 10]} />
                <GlowMat c="#ffd23f" i={2.5 * loadArc} o={0.9 * loadArc} />
              </mesh>
            );
          }),
        )}

      {archPush > 0.02 &&
        [-8, 0, 8].map((x, i) => {
          const zBase = archOffsetZ(x, 1) - 10 + ((f * 0.22 + i * 1.5) % 4.5);
          return (
            <group key={i} position={[x, 7.5, zBase]} rotation={[Math.PI / 2, 0, 0]}>
              <mesh userData={{ noShadow: true }}>
                <coneGeometry args={[0.9, 1.8, 12]} />
                <GlowMat c="#38c8ff" i={2.2 * archPush} o={0.9 * archPush} />
              </mesh>
              <mesh position={[0, -1.8, 0]} userData={{ noShadow: true }}>
                <cylinderGeometry args={[0.32, 0.32, 2.2, 10]} />
                <GlowMat c="#38c8ff" i={2.2 * archPush} o={0.9 * archPush} />
              </mesh>
            </group>
          );
        })}

      {mtnPush > 0.02 &&
        [-1, 1].map((s) =>
          [5.5, 9.5].map((y, yi) => (
            <group key={`${s}-${yi}`} position={[s * (19.5 - ((f * 0.18) % 2.4)), y, 0.5]} rotation={[0, 0, s * Math.PI / 2]}>
              <mesh userData={{ noShadow: true }}>
                <coneGeometry args={[0.9, 1.8, 12]} />
                <GlowMat c="#ffb02e" i={2.4 * mtnPush} o={0.92 * mtnPush} />
              </mesh>
              <mesh position={[0, -1.8, 0]} userData={{ noShadow: true }}>
                <cylinderGeometry args={[0.32, 0.32, 2.2, 10]} />
                <GlowMat c="#ffb02e" i={2.4 * mtnPush} o={0.92 * mtnPush} />
              </mesh>
            </group>
          )),
        )}
    </>
  );
};

// ---- Textured, Env-Lit Animated Reservoir Water (hugs curved upstream face cleanly) ----
const CurvedLakeWater: React.FC<{ y: number; curve: number; slideZ: number; fullRiver?: boolean }> = ({ y, curve, slideZ, fullRiver = false }) => {
  const frame = useCurrentFrame();

  const { geo, normals } = useMemo(() => {
    const g = new THREE.PlaneGeometry(42, 420, 32, 8);
    g.rotateX(-Math.PI / 2);
    const t = real.waterNormals().clone();
    t.repeat.set(3, 30);
    t.needsUpdate = true;
    return { geo: g, normals: t };
  }, []);

  // Update front boundary vertices dynamically to hug stone slide or curved concrete arch
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const frontLimitBase = fullRiver ? 420 : curve > 0 ? -3.2 : 0;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const row = Math.floor(i / 33);
    const v = row / 8;
    const zFront = frontLimitBase + (fullRiver ? 0 : curve > 0 ? archOffsetZ(x, curve) : slideZ);
    const z = -420 + v * (zFront - -420);
    pos.setZ(i, z);
  }
  pos.needsUpdate = true;
  normals.offset.set((frame / 30) * 0.04, -(frame / 30) * 0.14);

  return (
    <mesh geometry={geo} position={[0, y, 0]} userData={{ noShadow: true }}>
      <meshStandardMaterial
        color="#125570"
        normalMap={normals}
        normalScale={new THREE.Vector2(0.8, 0.8)}
        roughness={0.12}
        metalness={0.08}
       
       
        envMapIntensity={1.6}
      />
    </mesh>
  );
};

// Textured, env-lit animated water surface for downstream channel (matches upstream Water without a second reflection pass)
const DownstreamWater: React.FC<{ y: number; startZ: number; f: number }> = ({ y, startZ, f }) => {
  const normals = useMemo(() => {
    const t = real.waterNormals().clone();
    t.repeat.set(3, 30);
    t.needsUpdate = true;
    return t;
  }, []);
  normals.offset.set(0, -(f / 30) * 0.35);
  return (
    <mesh position={[0, y, startZ + 210]} rotation={[-Math.PI / 2, 0, 0]} userData={{ noShadow: true }}>
      <planeGeometry args={[42, 420]} />
      <meshStandardMaterial
        color="#145670"
        normalMap={normals}
        normalScale={new THREE.Vector2(0.7, 0.7)}
        roughness={0.14}
        metalness={0.05}
       
       
        envMapIntensity={1.4}
      />
    </mesh>
  );
};

// ---- Whole World ----
const World: React.FC = () => {
  const f = useCurrentFrame();
  const upY = upstreamY(f);
  const downY = downstreamY(f);
  const curve = archCurve(f);
  const cut = cutawayOn(f);
  const mode = wallMode(f);
  const slideZ = mode === "stone" ? stoneSlideZ(f) : 0;

  return (
    <>
      <Canyon f={f} />
      <Trees />
      <StoneAndClayWall f={f} />
      <GapWaterJets f={f} />
      <SlideDebris f={f} />
      <ConcreteDam f={f} />
      <BasePressureHint f={f} />
      <RainStreaks f={f} />
      <OvertopWaterfall f={f} />
      <Spillway f={f} />
      <FoundationCutawaySystem f={f} />
      <ForceArrows f={f} />

      {/* Upstream reservoir (or continuous river before stones drop) */}
      <CurvedLakeWater y={upY} curve={mode === "concrete" ? curve : 0} slideZ={slideZ} fullRiver={mode === "none"} />

      {/* Downstream river (hidden inside z=0..22 during cutaway so trench stays clear) */}
      {mode !== "none" && <DownstreamWater y={downY} startZ={cut ? 22 : 0} f={f} />}
    </>
  );
};

export const Canvas: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { width, height } = useVideoConfig();
  return (
    <AbsoluteFill style={{ background: "#9fb6c9" }}>
      <ThreeCanvas width={width} height={height} dpr={1}>
        {children}
      </ThreeCanvas>
    </AbsoluteFill>
  );
};

export const S = (
  n: number,
  next: number | null,
  cam: Cam,
  over?: React.ReactNode,
  punches?: number[],
  center: V3 = [0, 6, 0],
  span = 70,
): ShotDef => {
  const start = n === 0 ? 0 : w(n);
  const end = next === null ? END : w(next);
  return {
    start,
    render: () => (
      <>
        <Canvas>
          <RealStage {...SUN} center={center} span={span} env={1.05} skyBright={1.7} far={1200} />
          <CameraRig {...cam} start={Math.max(0, start - 6)} end={end} punches={punches} />
          <World />
          {/* RealPost removed for CPU render speed */}
        </Canvas>
        {over}
      </>
    ),
  };
};
