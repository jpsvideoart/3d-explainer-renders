import * as THREE from "three";
import React, { useMemo } from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { CameraRig, type Ease, type Shot } from "../../kit/Camera";
import type { ShotDef } from "../../kit/Shots";
import { RealStage } from "../../kit/real/Stage";

const WORD_FRAMES: readonly number[] = [
  17, 25, 34, 39, 48, 65, 78, 82, 86, 94, 103, 116, 124, 133, 141, 152, 170,
  178, 185, 193, 200, 210, 220, 228, 237, 248, 260, 267, 286, 296, 302, 310,
  326, 338, 350, 356, 362, 370, 378, 384, 389, 412, 426, 435, 449, 458, 474,
  495, 509, 515, 520, 523, 530, 541, 553, 568, 575, 588, 606, 611, 620, 629,
  641, 647, 658, 671, 684, 692, 697, 705, 725, 733, 742, 749, 758, 769, 778,
  792, 805, 814, 820, 831, 843, 855, 859, 866, 875, 885, 903, 922, 930, 941,
  959,
];

export const w = (n: number): number =>
  WORD_FRAMES[Math.min(Math.max(0, n), WORD_FRAMES.length - 1)];

export const END = 1020;

export type V3 = [number, number, number];
export type Cam = { from: Shot; to: Shot; ease?: Ease };

export const sh = (pos: V3, look: V3, fov = 42): Shot => ({ pos, look, fov });

export const move = (from: Shot, to: Shot, ease?: Ease): Cam =>
  ease ? { from, to, ease } : { from, to };

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

const smoothstep = (t: number): number => {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
};

const prog = (f: number, a: number, b: number): number =>
  b === a ? (f >= b ? 1 : 0) : clamp01((f - a) / (b - a));

const hash = (i: number): number => {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
};

const envWindow = (
  f: number,
  a: number,
  b: number,
  fadeIn = 12,
  fadeOut = 12
): number => {
  const up = interpolate(f, [a, a + fadeIn], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const down = interpolate(f, [b - fadeOut, b], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return Math.min(up, down);
};

const pulseBeat = (f: number, freq = 0.24): number =>
  0.55 + 0.45 * Math.sin(f * freq);

// Chamber water surface height: 0 until f=474, ease-out to exactly 3.0 at f=725
const chamberLevel = (f: number): number => {
  if (f <= 474) return 0;
  if (f >= 725) return 3.0;
  const t = clamp01((f - 474) / (725 - 474));
  return 3.0 * (1 - Math.pow(1 - t, 1.7));
};

// Gravity-driven inflow strength: strongest near start, tapers as levels match
const inflowStrength = (f: number): number => {
  if (f <= 474 || f >= 725) return 0;
  const ramp = interpolate(f, [474, 495], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const t = clamp01((f - 474) / (725 - 474));
  return ramp * Math.pow(1 - t, 0.8);
};

// Boat X position along canal: bow always points +X
const boatXAt = (f: number): number => {
  if (f < 170) return -6.4;
  if (f < 237) {
    return -6.4 * (1 - smoothstep(prog(f, 170, 237)));
  }
  if (f < 843) {
    const surgeEnv = envWindow(f, 474, 675, 18, 45);
    return Math.sin(f * 0.14) * 0.06 * surgeEnv;
  }
  if (f < 985) {
    return 6.0 * smoothstep(prog(f, 843, 985));
  }
  return 6.9;
};

// Boat surface reference level (always floating on the water beneath it)
const boatLevelAt = (f: number): number => {
  if (f < 237) return 0;
  if (f >= 843) return 3.0;
  return chamberLevel(f);
};

const lowerGateClosedAmount = (f: number): number => {
  if (f <= 215) return 0;
  if (f >= 265) return 1;
  // Slightly delayed start so boat stern clears the throat cleanly before mitre seals
  const t = prog(f, 215, 265);
  const eased = Math.pow(t, 1.45);
  const s = eased * eased * (3 - 2 * eased);
  const settle =
    t > 0.78 ? Math.sin(((t - 0.78) / 0.22) * Math.PI) * 0.025 * (1 - t) : 0;
  return Math.min(1, s + settle);
};

const upperGateOpenAmount = (f: number): number => {
  if (f <= 792) return 0;
  if (f >= 850) return 1;
  return smoothstep(prog(f, 792, 850));
};

const paddleOpenAmount = (f: number): number => {
  if (f <= 449) return 0;
  if (f <= 474) return smoothstep(prog(f, 449, 474));
  if (f <= 725) return 1;
  if (f <= 770) return 1 - smoothstep(prog(f, 725, 770));
  return 0;
};

const Arrow3D: React.FC<{
  position: V3;
  rotation?: V3;
  length?: number;
  radius?: number;
  color: string;
  opacity: number;
  doubleHead?: boolean;
}> = ({
  position,
  rotation = [0, 0, 0],
  length = 1.2,
  radius = 0.075,
  color,
  opacity,
  doubleHead = false,
}) => {
  if (opacity <= 0.01) return null;
  const headLen = Math.min(0.42, length * 0.32);
  const shaftLen = Math.max(0.12, length - (doubleHead ? headLen * 2 : headLen));
  const shaftY = doubleHead ? 0 : -headLen * 0.5;
  const topHeadY = doubleHead ? length * 0.5 - headLen * 0.5 : length * 0.5 - headLen * 0.5;
  const botHeadY = -length * 0.5 + headLen * 0.5;

  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, shaftY, 0]}>
        <cylinderGeometry args={[radius, radius, shaftLen, 14]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={1.15}
          roughness={0.25}
          transparent
          opacity={opacity}
        />
      </mesh>
      <mesh position={[0, topHeadY, 0]}>
        <coneGeometry args={[radius * 2.35, headLen, 16]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={1.35}
          roughness={0.2}
          transparent
          opacity={opacity}
        />
      </mesh>
      {doubleHead && (
        <mesh position={[0, botHeadY, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[radius * 2.35, headLen, 16]} />
          <meshStandardMaterial
            color={color}
            emissive={color}
            emissiveIntensity={1.35}
            roughness={0.2}
            transparent
            opacity={opacity}
          />
        </mesh>
      )}
    </group>
  );
};

// Stone chamber, far wall, cutaway near stub, coping, ladder, depth marks, wing piers, bollards
const LockStructure: React.FC<{ f: number }> = ({ f }) => {
  const wallPulse = envWindow(f, 200, 286, 12, 16) * pulseBeat(f, 0.25);
  const upperGlow = envWindow(f, 326, 412, 12, 16) * pulseBeat(f, 0.22);
  const finaleWarm = envWindow(f, 903, END, 22, 1) * 0.22;

  const seamYs = useMemo(() => {
    const arr: number[] = [];
    for (let y = -1.3; y <= 4.35; y += 0.62) {
      arr.push(Number(y.toFixed(3)));
    }
    return arr;
  }, []);

  const verticalTicks = useMemo(() => {
    const arr: Array<{ x: number; y: number }> = [];
    for (let r = 0; r < seamYs.length; r++) {
      const y = seamYs[r] + 0.31;
      if (y > 4.35) continue;
      const offset = r % 2 === 0 ? 0.55 : 0;
      for (let x = -3.8 + offset; x <= 3.8; x += 1.45) {
        arr.push({ x, y });
      }
    }
    return arr;
  }, [seamYs]);

  const ladderRungs = useMemo(() => {
    const ys: number[] = [];
    for (let y = -1.35; y <= 4.25; y += 0.4) ys.push(y);
    return ys;
  }, []);

  const stoneEmissive = wallPulse > 0.01 ? "#ffb86c" : "#182430";
  const stoneEmissiveInt = wallPulse * 0.16 + finaleWarm * 0.5;

  return (
    <group>
      {/* Chamber floor slab */}
      <mesh position={[0, -1.9, 0]}>
        <boxGeometry args={[7.6, 0.2, 3.6]} />
        <meshStandardMaterial color="#34404c" roughness={0.82} metalness={0.08} />
      </mesh>
      {/* Dark retaining base beneath upper canal step at x=3.6..12 */}
      <mesh position={[7.8, -0.55, 0]}>
        <boxGeometry args={[8.4, 2.9, 3.32]} />
        <meshStandardMaterial color="#425160" roughness={0.8} metalness={0.06} />
      </mesh>
      {/* Lower canal bed */}
      <mesh position={[-7.8, -1.9, 0]}>
        <boxGeometry args={[8.4, 0.2, 3.4]} />
        <meshStandardMaterial color="#2f3a44" roughness={0.88} />
      </mesh>
      {/* Upper drop sill wall right below upper gates (supports upper canal visually) */}
      <mesh position={[3.68, 0.45, 0]}>
        <boxGeometry args={[0.24, 4.5, 3.3]} />
        <meshStandardMaterial
          color="#4c5c6c"
          roughness={0.68}
          emissive="#4fd4f5"
          emissiveIntensity={upperGlow * 0.25}
        />
      </mesh>

      {/* FAR chamber wall: z=-2.05 (thickness 0.8 => inner face z=-1.65), x -4.4..4.4, y -1.8..4.5 */}
      <mesh position={[0, 1.35, -2.05]}>
        <boxGeometry args={[8.8, 6.3, 0.8]} />
        <meshStandardMaterial
          color="#5b6b7d"
          roughness={0.62}
          metalness={0.08}
          emissive={stoneEmissive}
          emissiveIntensity={stoneEmissiveInt}
        />
      </mesh>

      {/* Horizontal course seams on far wall inner face */}
      {seamYs.map((y, idx) => (
        <mesh key={`hseam-${idx}`} position={[0, y, -1.645]}>
          <boxGeometry args={[8.76, 0.045, 0.025]} />
          <meshStandardMaterial color="#3c4855" roughness={0.9} />
        </mesh>
      ))}
      {/* Vertical mortar ticks on far wall inner face */}
      {verticalTicks.map((t, idx) => (
        <mesh key={`vtick-${idx}`} position={[t.x, t.y, -1.646]}>
          <boxGeometry args={[0.04, 0.56, 0.022]} />
          <meshStandardMaterial color="#3c4855" roughness={0.9} />
        </mesh>
      ))}

      {/* Far wall bright white coping slab y=4.5..4.75 */}
      <mesh position={[0, 4.625, -2.05]}>
        <boxGeometry args={[9.1, 0.25, 1.06]} />
        <meshPhysicalMaterial
          color="#eef3f7"
          roughness={0.42}
          clearcoat={0.25}
          emissive={wallPulse > 0.01 ? "#ffd08a" : "#000000"}
          emissiveIntensity={wallPulse * 0.25}
        />
      </mesh>

      {/* NEAR wall CUTAWAY stub: z=+2.05, y=-1.8..-0.45 */}
      <mesh position={[0, -1.125, 2.05]}>
        <boxGeometry args={[8.8, 1.35, 0.8]} />
        <meshStandardMaterial
          color="#536374"
          roughness={0.64}
          emissive={stoneEmissive}
          emissiveIntensity={stoneEmissiveInt * 0.8}
        />
      </mesh>
      {/* Cutaway bright pale amber top cap (signals deliberate architectural cross-section) */}
      <mesh position={[0, -0.43, 2.05]}>
        <boxGeometry args={[8.82, 0.06, 0.84]} />
        <meshStandardMaterial
          color="#ffd9a0"
          emissive="#ffbd68"
          emissiveIntensity={0.42 + wallPulse * 0.35}
          roughness={0.35}
        />
      </mesh>
      {/* Cutaway front seam ticks */}
      <mesh position={[0, -1.1, 2.455]}>
        <boxGeometry args={[8.76, 0.04, 0.02]} />
        <meshStandardMaterial color="#36424e" roughness={0.88} />
      </mesh>

      {/* Far end wing walls x=+-4.2 connecting far wall smoothly to canal banks */}
      <mesh position={[-4.2, 1.35, -2.45]}>
        <boxGeometry args={[0.45, 6.3, 1.6]} />
        <meshStandardMaterial color="#556577" roughness={0.64} />
      </mesh>
      <mesh position={[4.2, 1.35, -2.45]}>
        <boxGeometry args={[0.45, 6.3, 1.6]} />
        <meshStandardMaterial color="#556577" roughness={0.64} />
      </mesh>

      {/* Narrow near-side gate throat piers (low enough/narrow enough to preserve cutaway) */}
      <mesh position={[-4.18, -0.4, 2.08]}>
        <boxGeometry args={[0.44, 3.4, 0.78]} />
        <meshStandardMaterial color="#566678" roughness={0.62} />
      </mesh>
      <mesh position={[-4.18, 1.35, 2.08]}>
        <boxGeometry args={[0.56, 0.16, 0.9]} />
        <meshStandardMaterial color="#e8eef3" roughness={0.42} />
      </mesh>
      <mesh position={[4.18, -0.2, 2.08]}>
        <boxGeometry args={[0.44, 3.6, 0.78]} />
        <meshStandardMaterial
          color="#566678"
          roughness={0.62}
          emissive="#55d4f5"
          emissiveIntensity={upperGlow * 0.22}
        />
      </mesh>
      <mesh position={[4.18, 1.65, 2.08]}>
        <boxGeometry args={[0.56, 0.16, 0.9]} />
        <meshStandardMaterial color="#e8eef3" roughness={0.42} />
      </mesh>

      {/* Stone canal side walls extending left (lower) and right (upper) */}
      <mesh position={[-8.2, -0.45, -1.95]}>
        <boxGeometry args={[7.8, 2.1, 0.6]} />
        <meshStandardMaterial color="#5c6c7e" roughness={0.68} />
      </mesh>
      <mesh position={[-8.2, 0.62, -1.95]}>
        <boxGeometry args={[7.8, 0.16, 0.72]} />
        <meshStandardMaterial color="#e2e8ee" roughness={0.48} />
      </mesh>
      <mesh position={[-8.2, -0.95, 1.95]}>
        <boxGeometry args={[7.8, 1.15, 0.6]} />
        <meshStandardMaterial color="#536374" roughness={0.68} />
      </mesh>
      <mesh position={[-8.2, -0.36, 1.95]}>
        <boxGeometry args={[7.82, 0.05, 0.64]} />
        <meshStandardMaterial color="#ffd9a0" emissive="#ffbd68" emissiveIntensity={0.35} />
      </mesh>

      <mesh position={[8.2, 1.85, -1.95]}>
        <boxGeometry args={[7.8, 3.5, 0.6]} />
        <meshStandardMaterial
          color="#5c6c7e"
          roughness={0.64}
          emissive="#4ad0f0"
          emissiveIntensity={upperGlow * 0.18}
        />
      </mesh>
      <mesh position={[8.2, 3.63, -1.95]}>
        <boxGeometry args={[7.8, 0.18, 0.74]} />
        <meshStandardMaterial color="#e8eef3" roughness={0.45} />
      </mesh>
      {/* Near upper canal cutaway edge */}
      <mesh position={[8.2, 0.1, 1.95]}>
        <boxGeometry args={[7.8, 2.2, 0.6]} />
        <meshStandardMaterial color="#536374" roughness={0.64} />
      </mesh>
      <mesh position={[8.2, 1.22, 1.95]}>
        <boxGeometry args={[7.82, 0.06, 0.64]} />
        <meshStandardMaterial color="#ffd9a0" emissive="#ffbd68" emissiveIntensity={0.36} />
      </mesh>

      {/* Far-wall steel ladder near x=2.6 */}
      <mesh position={[2.38, 1.55, -1.6]}>
        <cylinderGeometry args={[0.025, 0.025, 5.9, 8]} />
        <meshStandardMaterial color="#cfd8df" metalness={0.78} roughness={0.28} />
      </mesh>
      <mesh position={[2.82, 1.55, -1.6]}>
        <cylinderGeometry args={[0.025, 0.025, 5.9, 8]} />
        <meshStandardMaterial color="#cfd8df" metalness={0.78} roughness={0.28} />
      </mesh>
      {ladderRungs.map((ry, idx) => (
        <mesh
          key={`rung-${idx}`}
          position={[2.6, ry, -1.6]}
          rotation={[0, 0, Math.PI / 2]}
        >
          <cylinderGeometry args={[0.02, 0.02, 0.44, 8]} />
          <meshStandardMaterial color="#dce4eb" metalness={0.78} roughness={0.25} />
        </mesh>
      ))}

      {/* Painted white depth ticks at y=0,1,2,3 near x=-3.1 on far inner face */}
      {[0, 1, 2, 3].map((lvl) => (
        <group key={`lvl-mark-${lvl}`} position={[-3.05, lvl, -1.625]}>
          <mesh>
            <boxGeometry args={[0.62, 0.09, 0.02]} />
            <meshStandardMaterial
              color={lvl === 3 ? "#fff2a6" : "#ffffff"}
              emissive={lvl === 3 ? "#ffd65c" : "#cfeaff"}
              emissiveIntensity={lvl === 3 ? 0.55 : 0.25}
              roughness={0.3}
            />
          </mesh>
          <mesh position={[0.42, 0, 0]}>
            <boxGeometry args={[0.14, 0.14, 0.02]} />
            <meshStandardMaterial
              color={lvl === 3 ? "#ffe169" : "#ffffff"}
              roughness={0.35}
            />
          </mesh>
        </group>
      ))}
      {[0.5, 1.5, 2.5].map((lvl) => (
        <mesh key={`half-mark-${lvl}`} position={[-3.18, lvl, -1.625]}>
          <boxGeometry args={[0.32, 0.045, 0.018]} />
          <meshStandardMaterial color="#e6f2fa" roughness={0.4} />
        </mesh>
      ))}

      {/* Culvert arch mouth in far wall near x=3.2 (gravity inflow from upper side) */}
      <group position={[3.15, 0.42, -1.63]}>
        <mesh>
          <boxGeometry args={[0.66, 0.72, 0.12]} />
          <meshStandardMaterial color="#14232d" roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.36, 0.01]}>
          <cylinderGeometry args={[0.33, 0.33, 0.13, 14, 1, false, 0, Math.PI]} />
          <meshStandardMaterial color="#14232d" roughness={0.8} />
        </mesh>
        {/* Stone arch surround */}
        <mesh position={[0, 0.42, 0.04]}>
          <boxGeometry args={[0.84, 0.14, 0.12]} />
          <meshStandardMaterial color="#738496" roughness={0.55} />
        </mesh>
      </group>

      {/* Bollards on coping near gates */}
      {[
        [-3.95, 4.75, -2.25] as V3,
        [-2.85, 4.75, -2.25] as V3,
        [2.85, 4.75, -2.25] as V3,
        [3.95, 4.75, -2.25] as V3,
        [-5.2, 0.7, -2.15] as V3,
        [5.2, 3.72, -2.15] as V3,
      ].map((p, idx) => (
        <group key={`bollard-${idx}`} position={p}>
          <mesh position={[0, 0.24, 0]}>
            <cylinderGeometry args={[0.1, 0.13, 0.48, 12]} />
            <meshPhysicalMaterial color="#1c2730" roughness={0.32} metalness={0.62} clearcoat={0.4} />
          </mesh>
          <mesh position={[0, 0.49, 0]}>
            <cylinderGeometry args={[0.125, 0.125, 0.09, 12]} />
            <meshStandardMaterial color="#f2f6f9" roughness={0.35} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

// Water: static lower (y=0), static upper (y=3.0), rising chamber L(f), foam, highlight strip
const CanalWater: React.FC<{ f: number }> = ({ f }) => {
  const L = chamberLevel(f);
  const strength = inflowStrength(f);
  const waterGlow = envWindow(f, 495, 606, 14, 18) * pulseBeat(f, 0.28);
  const upperGlow = envWindow(f, 326, 412, 12, 16) * pulseBeat(f, 0.22);
  const matchGlow = envWindow(f, 725, 778, 8, 14);
  const filling = f >= 474 && f <= 735;

  const chamberHeight = Math.max(0.15, L + 1.7);
  const chamberMidY = -1.7 + chamberHeight * 0.5;

  const chamberFoam = useMemo(
    () =>
      Array.from({ length: 26 }, (_, i) => ({
        x: -3.1 + hash(i * 3.1) * 6.2,
        z: -1.3 + hash(i * 7.3 + 2) * 2.6,
        r: 0.1 + hash(i * 5.7 + 1) * 0.16,
        phase: hash(i * 11.3) * Math.PI * 2,
      })),
    []
  );

  const lowerSparkles = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => ({
        x: -11.4 + hash(i * 4.3 + 40) * 7.2,
        z: -1.25 + hash(i * 6.1 + 55) * 2.5,
        w: 0.45 + hash(i * 9.2) * 0.65,
        phase: hash(i * 2.9 + 7) * Math.PI * 2,
      })),
    []
  );

  const upperSparkles = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => ({
        x: 4.3 + hash(i * 4.7 + 80) * 7.2,
        z: -1.25 + hash(i * 6.9 + 91) * 2.5,
        w: 0.45 + hash(i * 8.4) * 0.65,
        phase: hash(i * 3.3 + 11) * Math.PI * 2,
      })),
    []
  );

  return (
    <group>
      {/* LOWER canal water (FIXED at surface y=0) */}
      <mesh position={[-7.8, -0.88, 0]}>
        <boxGeometry args={[8.4, 1.76, 3.28]} />
        <meshPhysicalMaterial
          color="#0ca8c9"
          roughness={0.09}
          metalness={0.08}
          clearcoat={1}
          clearcoatRoughness={0.06}
          transparent
          opacity={0.85}
        />
      </mesh>
      <mesh position={[-7.8, -0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[8.4, 3.26]} />
        <meshPhysicalMaterial
          color="#1cc4e4"
          roughness={0.06}
          clearcoat={1}
          transparent
          opacity={0.78}
        />
      </mesh>
      {lowerSparkles.map((s, idx) => (
        <mesh
          key={`lfoam-${idx}`}
          position={[
            s.x + Math.sin(f * 0.04 + s.phase) * 0.14,
            0.015,
            s.z + Math.cos(f * 0.03 + s.phase) * 0.05,
          ]}
        >
          <boxGeometry args={[s.w, 0.018, 0.06]} />
          <meshStandardMaterial
            color="#e3fbff"
            emissive="#a6f0ff"
            emissiveIntensity={0.35}
            transparent
            opacity={0.55 + 0.25 * Math.sin(f * 0.09 + s.phase)}
          />
        </mesh>
      ))}

      {/* UPPER canal water (FIXED at surface y=3.0) */}
      <mesh position={[7.8, 1.95, 0]}>
        <boxGeometry args={[8.4, 2.1, 3.28]} />
        <meshPhysicalMaterial
          color="#0eaed1"
          roughness={0.08}
          metalness={0.08}
          clearcoat={1}
          clearcoatRoughness={0.05}
          emissive="#19d4f5"
          emissiveIntensity={upperGlow * 0.35}
          transparent
          opacity={0.86}
        />
      </mesh>
      <mesh position={[7.8, 2.995, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[8.4, 3.26]} />
        <meshPhysicalMaterial
          color="#1ed0f0"
          roughness={0.05}
          clearcoat={1}
          emissive="#2ce2ff"
          emissiveIntensity={upperGlow * 0.45}
          transparent
          opacity={0.8}
        />
      </mesh>
      {upperSparkles.map((s, idx) => (
        <mesh
          key={`ufoam-${idx}`}
          position={[
            s.x + Math.sin(f * 0.045 + s.phase) * 0.16,
            3.015,
            s.z + Math.cos(f * 0.035 + s.phase) * 0.05,
          ]}
        >
          <boxGeometry args={[s.w, 0.018, 0.06]} />
          <meshStandardMaterial
            color="#e8fcff"
            emissive="#b5f4ff"
            emissiveIntensity={0.4 + upperGlow * 0.4}
            transparent
            opacity={0.6 + 0.25 * Math.sin(f * 0.1 + s.phase)}
          />
        </mesh>
      ))}

      {/* CHAMBER water (dynamic height from y=-1.7 up to L(f)) */}
      <mesh position={[0, chamberMidY, 0]}>
        <boxGeometry args={[7.16, chamberHeight, 3.26]} />
        <meshPhysicalMaterial
          color="#0eaed2"
          roughness={0.08}
          metalness={0.06}
          clearcoat={1}
          clearcoatRoughness={0.05}
          emissive="#19c8e8"
          emissiveIntensity={0.08 + waterGlow * 0.32 + matchGlow * 0.2}
          transparent
          opacity={0.82}
        />
      </mesh>
      {/* Bright glossy top surface */}
      <mesh position={[0, L - 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[7.16, 3.26]} />
        <meshPhysicalMaterial
          color="#19c8e8"
          roughness={0.05}
          clearcoat={1}
          emissive="#33e4ff"
          emissiveIntensity={0.14 + waterGlow * 0.38 + matchGlow * 0.25}
          transparent
          opacity={0.76}
        />
      </mesh>

      {/* Rising waterline highlight strip on far wall face */}
      {filling && (
        <mesh position={[0, L + 0.02, -1.62]}>
          <boxGeometry args={[7.1, 0.085, 0.035]} />
          <meshStandardMaterial
            color="#8ef3ff"
            emissive="#2ce8ff"
            emissiveIntensity={1.4}
            transparent
            opacity={0.88 * envWindow(f, 474, 735, 6, 18)}
          />
        </mesh>
      )}

      {/* Chamber animated foam (denser & livelier during gravity inflow) */}
      {chamberFoam.map((fm, idx) => {
        const driftX = filling ? -((f * 0.045 + idx * 0.37) % 1.8) * strength : 0;
        const bob = Math.sin(f * (0.12 + strength * 0.22) + fm.phase) * (0.02 + strength * 0.045);
        const sBoost = 0.68 + strength * 1.15;
        return (
          <mesh
            key={`cfoam-${idx}`}
            position={[
              Math.max(-3.35, Math.min(3.35, fm.x + driftX)),
              L + 0.025 + bob,
              fm.z + Math.cos(f * 0.09 + fm.phase) * 0.05,
            ]}
            scale={[sBoost * 1.35, 0.22, sBoost]}
          >
            <sphereGeometry args={[fm.r, 10, 8]} />
            <meshStandardMaterial
              color="#f4fdff"
              emissive="#c4f6ff"
              emissiveIntensity={0.35 + strength * 0.55}
              roughness={0.3}
              transparent
              opacity={0.32 + strength * 0.56}
            />
          </mesh>
        );
      })}
    </group>
  );
};

// Mitre Gate Leaf component (rotates around hinge at local [0, 0, 0])
const GateLeaf: React.FC<{
  hinge: V3;
  height: number;
  length: number;
  rotationY: number;
  beamY: number;
  side: "far" | "near";
  glow?: number;
  hasPaddle?: boolean;
  paddleOpen?: number;
  paddleGlow?: number;
}> = ({
  hinge,
  height,
  length,
  rotationY,
  beamY,
  side,
  glow = 0,
  hasPaddle = false,
  paddleOpen = 0,
  paddleGlow = 0,
}) => {
  const leafMidY = -1.5 + height * 0.5;
  const beamSideSign = side === "far" ? -1 : 1;
  const timberColor = "#123a3a";
  const steelColor = "#2e7f86";
  const beamOffsets = [0.16, 0.39, 0.63, 0.87];

  return (
    <group position={hinge} rotation={[0, rotationY, 0]}>
      {/* Vertical cylindrical heel post at hinge axis */}
      <mesh position={[0, leafMidY, 0]}>
        <cylinderGeometry args={[0.115, 0.115, height + 0.16, 14]} />
        <meshPhysicalMaterial
          color="#164646"
          roughness={0.32}
          clearcoat={0.5}
          emissive="#4ee6ff"
          emissiveIntensity={glow * 0.45}
        />
      </mesh>
      {/* Mitre nose post at outer tip */}
      <mesh position={[length - 0.04, leafMidY, 0]}>
        <boxGeometry args={[0.12, height + 0.06, 0.19]} />
        <meshPhysicalMaterial color="#184d4d" roughness={0.34} clearcoat={0.45} />
      </mesh>
      {/* Main glossy dark teal-black gate timber leaf */}
      <mesh position={[length * 0.5, leafMidY, 0]}>
        <boxGeometry args={[length, height, 0.16]} />
        <meshPhysicalMaterial
          color={timberColor}
          roughness={0.3}
          metalness={0.14}
          clearcoat={0.55}
          emissive="#3ce0ff"
          emissiveIntensity={glow * 0.38}
        />
      </mesh>
      {/* 4 horizontal steel bracing beams proud of both faces */}
      {beamOffsets.map((frac, idx) => (
        <mesh key={`beam-${idx}`} position={[length * 0.5, -1.5 + height * frac, 0]}>
          <boxGeometry args={[length + 0.04, 0.16, 0.22]} />
          <meshStandardMaterial
            color={steelColor}
            metalness={0.55}
            roughness={0.3}
            emissive="#58ecff"
            emissiveIntensity={glow * 0.32}
          />
        </mesh>
      ))}
      {/* Diagonal structural timber brace */}
      <mesh
        position={[length * 0.5, leafMidY - 0.1, 0]}
        rotation={[0, 0, beamSideSign * 0.92]}
      >
        <boxGeometry args={[0.12, height * 0.85, 0.2]} />
        <meshStandardMaterial color="#24686f" roughness={0.36} metalness={0.38} />
      </mesh>
      {/* Iconic pale balance beam extending back over the bank from hinge */}
      <mesh position={[-1.25, beamY, 0]}>
        <boxGeometry args={[2.65, 0.24, 0.26]} />
        <meshPhysicalMaterial
          color="#d8c39b"
          roughness={0.46}
          clearcoat={0.2}
          emissive="#ffe08f"
          emissiveIntensity={glow * 0.22}
        />
      </mesh>
      {/* White-painted end tip of balance beam */}
      <mesh position={[-2.48, beamY, 0]}>
        <boxGeometry args={[0.38, 0.26, 0.28]} />
        <meshStandardMaterial color="#f6f9fb" roughness={0.38} />
      </mesh>
      {/* Counterweight brace stub connecting heel post to balance beam */}
      <mesh position={[-0.22, beamY - 0.16, 0]}>
        <boxGeometry args={[0.55, 0.2, 0.24]} />
        <meshStandardMaterial color="#3c4c58" roughness={0.45} metalness={0.5} />
      </mesh>

      {/* Square sluice paddle hatch low on upper leaves */}
      {hasPaddle && (
        <group position={[0.88, 0.4, 0]}>
          {/* Dark through-opening illusion */}
          <mesh position={[0, 0, 0]}>
            <boxGeometry args={[0.52, 0.52, 0.18]} />
            <meshStandardMaterial color="#0b1f29" roughness={0.6} />
          </mesh>
          {/* Bright red outer sluice frame */}
          <mesh position={[0, 0.3, 0]}>
            <boxGeometry args={[0.68, 0.08, 0.25]} />
            <meshStandardMaterial
              color="#e6392e"
              emissive="#ff4538"
              emissiveIntensity={0.25 + paddleGlow * 1.15}
              roughness={0.28}
            />
          </mesh>
          <mesh position={[0, -0.3, 0]}>
            <boxGeometry args={[0.68, 0.08, 0.25]} />
            <meshStandardMaterial
              color="#e6392e"
              emissive="#ff4538"
              emissiveIntensity={0.25 + paddleGlow * 1.15}
              roughness={0.28}
            />
          </mesh>
          <mesh position={[-0.3, 0, 0]}>
            <boxGeometry args={[0.08, 0.66, 0.25]} />
            <meshStandardMaterial
              color="#e6392e"
              emissive="#ff4538"
              emissiveIntensity={0.25 + paddleGlow * 1.15}
              roughness={0.28}
            />
          </mesh>
          <mesh position={[0.3, 0, 0]}>
            <boxGeometry args={[0.08, 0.66, 0.25]} />
            <meshStandardMaterial
              color="#e6392e"
              emissive="#ff4538"
              emissiveIntensity={0.25 + paddleGlow * 1.15}
              roughness={0.28}
            />
          </mesh>
          {/* Vertical operating rod extending up to top of leaf */}
          <mesh position={[0, 1.9 + paddleOpen * 0.56, -beamSideSign * 0.13]}>
            <cylinderGeometry args={[0.032, 0.032, 3.2, 8]} />
            <meshStandardMaterial color="#cfd7df" metalness={0.8} roughness={0.28} />
          </mesh>
          {/* Sliding hatch door panel */}
          <mesh
            position={[0, paddleOpen * 0.58, -beamSideSign * 0.13]}
            rotation={[paddleOpen * -0.18, 0, 0]}
          >
            <boxGeometry args={[0.52, 0.52, 0.07]} />
            <meshStandardMaterial
              color="#ff5e4d"
              emissive="#ff3b2e"
              emissiveIntensity={0.22 + paddleGlow * 1.1}
              roughness={0.3}
              metalness={0.3}
            />
          </mesh>
        </group>
      )}
    </group>
  );
};

// Both mitre gate pairs + paddle gear posts + gravity water jets
const GatesAndJets: React.FC<{ f: number }> = ({ f }) => {
  const closedAngleMag = Math.atan2(1.65, 0.55); // ~1.249 rad: tip meets at x = hingeX + 0.55, z = 0
  const openAngleMag = 0.06; // tucked nearly parallel to inner wall
  const leafLen = 1.76;

  const lowerClosed = lowerGateClosedAmount(f);
  const lowerAngleMag =
    openAngleMag + (closedAngleMag - openAngleMag) * lowerClosed;

  const upperOpen = upperGateOpenAmount(f);
  const upperAngleMag =
    closedAngleMag + (openAngleMag - closedAngleMag) * upperOpen;

  const paddleOpen = paddleOpenAmount(f);
  const strength = inflowStrength(f);
  const L = chamberLevel(f);

  const upperGlow =
    (envWindow(f, 326, 412, 12, 16) + envWindow(f, 792, 855, 10, 14)) *
    pulseBeat(f, 0.25);
  const paddleGlow = envWindow(f, 435, 495, 10, 12) * pulseBeat(f, 0.34);

  const gearSpin =
    interpolate(f, [435, 474], [0, Math.PI * 3.5], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }) -
    interpolate(f, [725, 770], [0, Math.PI * 3.5], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });

  // Jet splash Z positions match closed upper leaf paddle centres
  const jetZs = [-0.82, 0.82];
  const jetGlow = envWindow(f, 495, 606, 12, 16) * 0.45;

  return (
    <group>
      {/* LOWER MITRE GATES: hinged x=-3.6, z=+-1.65, V points +X toward x=-3.05 */}
      <GateLeaf
        hinge={[-3.6, 0, -1.65]}
        height={5.05}
        length={leafLen}
        rotationY={-lowerAngleMag}
        beamY={3.3}
        side="far"
      />
      <GateLeaf
        hinge={[-3.6, 0, 1.65]}
        height={5.05}
        length={leafLen}
        rotationY={lowerAngleMag}
        beamY={3.3}
        side="near"
      />

      {/* UPPER MITRE GATES: hinged x=+3.6, z=+-1.65, V points +X toward x=+4.15 */}
      <GateLeaf
        hinge={[3.6, 0, -1.65]}
        height={5.65}
        length={leafLen}
        rotationY={-upperAngleMag}
        beamY={3.9}
        side="far"
        glow={upperGlow}
        hasPaddle
        paddleOpen={paddleOpen}
        paddleGlow={paddleGlow}
      />
      <GateLeaf
        hinge={[3.6, 0, 1.65]}
        height={5.65}
        length={leafLen}
        rotationY={upperAngleMag}
        beamY={3.9}
        side="near"
        glow={upperGlow}
        hasPaddle
        paddleOpen={paddleOpen}
        paddleGlow={paddleGlow}
      />

      {/* Paddle gear posts & turning wheels on coping beside upper gates */}
      {[-2.2, 2.2].map((pz, idx) => (
        <group key={`pgear-${idx}`} position={[3.62, 4.75, pz]}>
          <mesh position={[0, 0.48, 0]}>
            <boxGeometry args={[0.24, 0.96, 0.24]} />
            <meshStandardMaterial
              color="#2c3e4d"
              metalness={0.55}
              roughness={0.34}
              emissive="#ff4c3b"
              emissiveIntensity={paddleGlow * 0.65}
            />
          </mesh>
          <mesh
            position={[-0.18, 0.65, 0]}
            rotation={[gearSpin * (idx === 0 ? 1 : -1), 0, Math.PI / 2]}
          >
            <torusGeometry args={[0.2, 0.036, 10, 18]} />
            <meshStandardMaterial
              color="#e64033"
              emissive="#ff5240"
              emissiveIntensity={0.25 + paddleGlow * 0.9}
              metalness={0.45}
              roughness={0.28}
            />
          </mesh>
          {/* Cross spoke inside gear wheel */}
          <mesh
            position={[-0.18, 0.65, 0]}
            rotation={[gearSpin * (idx === 0 ? 1 : -1), 0, 0]}
          >
            <boxGeometry args={[0.04, 0.36, 0.05]} />
            <meshStandardMaterial color="#e8eef3" metalness={0.7} roughness={0.28} />
          </mesh>
        </group>
      ))}

      {/* Gravity-driven water jets pouring FROM upper canal paddles into chamber */}
      {strength > 0.01 &&
        jetZs.map((jz, ji) => {
          const arcReach = 1.65 + strength * 1.1;
          const dropY = Math.max(0.05, L + 0.02);
          const startX = 3.68;
          const startY = 0.42;
          const segs = 5;
          return (
            <group key={`pjet-${ji}`}>
              {Array.from({ length: segs }, (_, si) => {
                const u = (si + 0.5) / segs;
                const px = startX - u * arcReach;
                const py =
                  startY * (1 - u) +
                  dropY * u +
                  Math.sin(u * Math.PI) * (0.28 + strength * 0.16);
                const r = (0.14 + u * 0.13) * (0.45 + strength * 0.72);
                const shimmer = 0.85 + 0.15 * Math.sin(f * 0.55 + si * 1.3 + ji);
                return (
                  <mesh
                    key={`jseg-${ji}-${si}`}
                    position={[px, py, jz]}
                    rotation={[0, 0, Math.PI / 2 - 0.18 + u * 0.32]}
                  >
                    <cylinderGeometry args={[r * 0.9, r * 1.1, (arcReach / segs) * 1.35 * shimmer, 10]} />
                    <meshPhysicalMaterial
                      color={si % 2 === 0 ? "#e6fbff" : "#5ee4ff"}
                      emissive="#8ff2ff"
                      emissiveIntensity={0.65 + jetGlow}
                      roughness={0.12}
                      clearcoat={0.8}
                      transparent
                      opacity={Math.min(0.92, strength * 0.95)}
                    />
                  </mesh>
                );
              })}
              {/* Boiling foam burst spheres where each jet hits chamber surface */}
              {[0, 1, 2, 3].map((bi) => {
                const angle = (bi / 4) * Math.PI * 2 + f * 0.25 + ji;
                const rad = (0.18 + strength * 0.22) * (0.7 + 0.3 * Math.sin(f * 0.3 + bi));
                return (
                  <mesh
                    key={`jburst-${ji}-${bi}`}
                    position={[
                      startX - arcReach * 0.92 + Math.cos(angle) * rad * 1.2,
                      Math.max(L + 0.08, 0.12) + Math.abs(Math.sin(f * 0.4 + bi)) * 0.28 * strength,
                      jz + Math.sin(angle) * rad,
                    ]}
                    scale={[1.2, 0.75 + strength * 0.5, 1.1]}
                  >
                    <sphereGeometry args={[0.16 * (0.5 + strength * 0.65), 10, 8]} />
                    <meshStandardMaterial
                      color="#f5feff"
                      emissive="#b8f6ff"
                      emissiveIntensity={0.55 + jetGlow}
                      transparent
                      opacity={Math.min(0.92, strength * 0.9)}
                    />
                  </mesh>
                );
              })}
            </group>
          );
        })}

      {/* Smaller gravity jet from far-wall culvert mouth near x=3.15 */}
      {strength > 0.01 && (
        <group>
          {[0, 1, 2].map((ci) => {
            const u = (ci + 0.5) / 3;
            const px = 3.15 - u * (0.35 + strength * 0.25);
            const pz = -1.55 + u * (0.95 + strength * 0.55);
            const py = 0.42 * (1 - u) + Math.max(L + 0.04, 0.1) * u + Math.sin(u * Math.PI) * 0.16;
            return (
              <mesh
                key={`cjet-${ci}`}
                position={[px, py, pz]}
                rotation={[Math.PI / 2 - 0.18, 0, 0.28]}
              >
                <cylinderGeometry
                  args={[0.11 * (0.5 + strength * 0.65), 0.16 * (0.5 + strength * 0.65), 0.58, 10]}
                />
                <meshPhysicalMaterial
                  color="#d8f9ff"
                  emissive="#7aeaff"
                  emissiveIntensity={0.55 + jetGlow}
                  transparent
                  opacity={Math.min(0.86, strength * 0.85)}
                />
              </mesh>
            );
          })}
          <mesh position={[2.68, Math.max(L + 0.08, 0.12), -0.35]}>
            <sphereGeometry args={[0.24 * (0.45 + strength * 0.7), 10, 8]} />
            <meshStandardMaterial
              color="#f2feff"
              emissive="#a6f2ff"
              emissiveIntensity={0.5 + jetGlow}
              transparent
              opacity={Math.min(0.88, strength * 0.85)}
            />
          </mesh>
        </group>
      )}
    </group>
  );
};

// Hero Narrowboat (always floating on water surface, bow +X)
const Narrowboat: React.FC<{ f: number }> = ({ f }) => {
  const bx = boatXAt(f);
  const level = boatLevelAt(f);
  const moving = (f >= 170 && f <= 237) || (f >= 843 && f <= 985);
  const rough = envWindow(f, 474, 650, 12, 35);
  const bob =
    Math.sin(f * 0.085) * (0.032 + rough * 0.048) +
    Math.cos(f * 0.16) * rough * 0.025;
  const roll = Math.sin(f * 0.11) * (0.018 + rough * 0.042);
  const pitch = Math.cos(f * 0.09) * (0.012 + rough * 0.035);

  const boatGlow = envWindow(f, 629, 705, 12, 16) * pulseBeat(f, 0.28);
  const finaleWarm = envWindow(f, 903, END, 20, 1) * 0.28;

  const smokePuffs = useMemo(
    () => [0, 1, 2, 3].map((i) => ({ idx: i, offset: i * 0.25 })),
    []
  );

  return (
    <group position={[bx, level + bob, 0]} rotation={[roll, 0, pitch]}>
      {/* Main glossy dark green-black hull (waterline at y=0, bottom at y=-0.46) */}
      <mesh position={[0, -0.02, 0]}>
        <boxGeometry args={[3.5, 0.88, 1.48]} />
        <meshPhysicalMaterial
          color="#0d3b2e"
          roughness={0.22}
          metalness={0.18}
          clearcoat={0.9}
          emissive="#ffca7a"
          emissiveIntensity={boatGlow * 0.28 + finaleWarm * 0.4}
        />
      </mesh>
      {/* Tapered bow (+X) pointing toward upper canal */}
      <mesh position={[2.02, -0.02, 0]} rotation={[0, Math.PI / 4, 0]}>
        <boxGeometry args={[1.03, 0.88, 1.03]} />
        <meshPhysicalMaterial
          color="#0d3b2e"
          roughness={0.22}
          clearcoat={0.9}
          emissive="#ffca7a"
          emissiveIntensity={boatGlow * 0.24}
        />
      </mesh>
      {/* Tapered stern (-X) */}
      <mesh position={[-2.02, -0.02, 0]} rotation={[0, Math.PI / 4, 0]}>
        <boxGeometry args={[1.03, 0.88, 1.03]} />
        <meshPhysicalMaterial color="#0d3b2e" roughness={0.24} clearcoat={0.85} />
      </mesh>

      {/* Red trim waterline stripe */}
      <mesh position={[0, 0.14, 0]}>
        <boxGeometry args={[3.54, 0.11, 1.52]} />
        <meshStandardMaterial color="#d63a2a" roughness={0.26} />
      </mesh>
      {/* Cream gunwale rail */}
      <mesh position={[0, 0.45, 0]}>
        <boxGeometry args={[3.56, 0.08, 1.54]} />
        <meshStandardMaterial color="#fff3d6" roughness={0.32} />
      </mesh>

      {/* Bow wooden deck plate + coiled rope */}
      <mesh position={[1.82, 0.44, 0]} rotation={[0, Math.PI / 4, 0]}>
        <boxGeometry args={[0.92, 0.06, 0.92]} />
        <meshStandardMaterial color="#b58352" roughness={0.55} />
      </mesh>
      <mesh position={[1.82, 0.51, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.16, 0.045, 8, 16]} />
        <meshStandardMaterial color="#e0c392" roughness={0.68} />
      </mesh>

      {/* Cabin cream walls */}
      <mesh position={[-0.18, 0.92, 0]}>
        <boxGeometry args={[2.82, 0.92, 1.24]} />
        <meshPhysicalMaterial
          color="#fff3d6"
          roughness={0.28}
          clearcoat={0.55}
          emissive="#ffd27d"
          emissiveIntensity={boatGlow * 0.35 + finaleWarm * 0.45}
        />
      </mesh>
      {/* Red arched cabin roof */}
      <mesh position={[-0.18, 1.42, 0]}>
        <boxGeometry args={[2.9, 0.12, 1.32]} />
        <meshPhysicalMaterial
          color="#d63a2a"
          roughness={0.24}
          clearcoat={0.8}
          emissive="#ff7048"
          emissiveIntensity={boatGlow * 0.28 + finaleWarm * 0.25}
        />
      </mesh>
      <mesh position={[-0.18, 1.49, 0]}>
        <boxGeometry args={[2.86, 0.06, 0.96]} />
        <meshPhysicalMaterial color="#e34a39" roughness={0.22} clearcoat={0.8} />
      </mesh>

      {/* Dark glossy windows on both sides with brass frames */}
      {[-0.95, -0.18, 0.59].map((wx, wi) => (
        <React.Fragment key={`win-${wi}`}>
          <mesh position={[wx, 0.96, 0.625]}>
            <boxGeometry args={[0.48, 0.36, 0.04]} />
            <meshPhysicalMaterial color="#1a2c38" roughness={0.08} metalness={0.5} clearcoat={1} />
          </mesh>
          <mesh position={[wx, 0.96, -0.625]}>
            <boxGeometry args={[0.48, 0.36, 0.04]} />
            <meshPhysicalMaterial color="#1a2c38" roughness={0.08} metalness={0.5} clearcoat={1} />
          </mesh>
        </React.Fragment>
      ))}
      {/* Front cabin door */}
      <mesh position={[1.24, 0.88, 0]}>
        <boxGeometry args={[0.05, 0.72, 0.48]} />
        <meshStandardMaterial color="#b83022" roughness={0.35} />
      </mesh>
      {/* Brass porthole rings */}
      {[-1.3, 0.98].map((px, pi) => (
        <mesh key={`port-${pi}`} position={[px, 0.96, 0.63]}>
          <torusGeometry args={[0.1, 0.02, 8, 16]} />
          <meshStandardMaterial color="#f0c14b" metalness={0.85} roughness={0.22} />
        </mesh>
      ))}

      {/* Brass chimney on cabin roof + deterministic rising white smoke puffs */}
      <mesh position={[0.72, 1.72, 0]}>
        <cylinderGeometry args={[0.075, 0.095, 0.48, 12]} />
        <meshStandardMaterial color="#e5b340" metalness={0.82} roughness={0.22} />
      </mesh>
      <mesh position={[0.72, 1.97, 0]}>
        <cylinderGeometry args={[0.11, 0.1, 0.06, 12]} />
        <meshStandardMaterial color="#b88420" metalness={0.8} roughness={0.26} />
      </mesh>
      {smokePuffs.map((p) => {
        const life = ((f * 0.015 + p.offset) % 1 + 1) % 1;
        return (
          <mesh
            key={`smoke-${p.idx}`}
            position={[
              0.72 - life * 0.65,
              2.08 + life * 1.15,
              Math.sin(f * 0.06 + p.idx * 2) * 0.08 * life,
            ]}
          >
            <sphereGeometry args={[0.09 + life * 0.16, 8, 8]} />
            <meshStandardMaterial
              color="#f8fcff"
              roughness={0.8}
              transparent
              opacity={(1 - life) * 0.52}
            />
          </mesh>
        );
      })}

      {/* Flower pots with bright blooms on cabin roof */}
      {[
        { x: -0.95, c: "#ff4f7a" },
        { x: -0.58, c: "#ffcf33" },
        { x: -0.22, c: "#ff6b35" },
      ].map((fl, fi) => (
        <group key={`pot-${fi}`} position={[fl.x, 1.56, 0.28]}>
          <mesh>
            <cylinderGeometry args={[0.09, 0.07, 0.12, 8]} />
            <meshStandardMaterial color="#c4623c" roughness={0.65} />
          </mesh>
          <mesh position={[0, 0.1, 0]}>
            <sphereGeometry args={[0.1, 8, 8]} />
            <meshStandardMaterial color={fl.c} roughness={0.4} />
          </mesh>
        </group>
      ))}

      {/* Brass tiller at stern */}
      <mesh position={[-1.98, 0.72, 0]} rotation={[0, 0, -0.35]}>
        <cylinderGeometry args={[0.032, 0.038, 0.68, 8]} />
        <meshStandardMaterial color="#e8b846" metalness={0.82} roughness={0.22} />
      </mesh>
      <mesh position={[-2.18, 0.42, 0]}>
        <boxGeometry args={[0.2, 0.76, 0.07]} />
        <meshStandardMaterial color="#183830" roughness={0.4} />
      </mesh>

      {/* Hanging white fenders along both sides */}
      {[-1.2, -0.35, 0.5, 1.25].map((fx, fi) => (
        <React.Fragment key={`fend-${fi}`}>
          <mesh position={[fx, 0.16, 0.78]}>
            <cylinderGeometry args={[0.065, 0.065, 0.34, 8]} />
            <meshStandardMaterial color="#f2f6fa" roughness={0.4} />
          </mesh>
          <mesh position={[fx, 0.16, -0.78]}>
            <cylinderGeometry args={[0.065, 0.065, 0.34, 8]} />
            <meshStandardMaterial color="#f2f6fa" roughness={0.4} />
          </mesh>
        </React.Fragment>
      ))}

      {/* Boat wake foam trailing stern when sailing */}
      {moving &&
        [0, 1, 2, 3].map((wi) => {
          const shift = ((f * 0.1 + wi * 0.35) % 1.4);
          return (
            <React.Fragment key={`wake-${wi}`}>
              <mesh
                position={[-2.55 - shift, -bob + 0.02, 0.32 + shift * 0.34]}
                scale={[1.5, 0.2, 0.8]}
              >
                <sphereGeometry args={[0.16 - shift * 0.05, 8, 6]} />
                <meshStandardMaterial
                  color="#eefcff"
                  transparent
                  opacity={Math.max(0.05, 0.65 - shift * 0.4)}
                />
              </mesh>
              <mesh
                position={[-2.55 - shift, -bob + 0.02, -0.32 - shift * 0.34]}
                scale={[1.5, 0.2, 0.8]}
              >
                <sphereGeometry args={[0.16 - shift * 0.05, 8, 6]} />
                <meshStandardMaterial
                  color="#eefcff"
                  transparent
                  opacity={Math.max(0.05, 0.65 - shift * 0.4)}
                />
              </mesh>
            </React.Fragment>
          );
        })}
    </group>
  );
};

// Saturated green banks, towpath, hills, puffy clouds, sun glow, trees, lock-keeper cottage
const Landscape: React.FC<{ f: number }> = ({ f }) => {
  const hills = useMemo(
    () => [
      { x: -16, y: 0.2, z: -16, sx: 11, sy: 6.2, sz: 5.5, c: "#269445" },
      { x: -6.5, y: 0.4, z: -15.5, sx: 9.5, sy: 7.4, sz: 5.0, c: "#2ead50" },
      { x: 4.0, y: 0.8, z: -16.5, sx: 11.5, sy: 8.2, sz: 5.6, c: "#248f42" },
      { x: 14.5, y: 0.6, z: -15, sx: 10.5, sy: 7.0, sz: 5.2, c: "#30b252" },
    ],
    []
  );

  const clouds = useMemo(
    () => [
      {
        x: -9.5,
        y: 11.4,
        z: -16,
        puffs: [
          [0, 0, 0, 1.35] as [number, number, number, number],
          [1.25, -0.15, 0.1, 1.05] as [number, number, number, number],
          [-1.2, -0.2, -0.1, 0.98] as [number, number, number, number],
          [0.45, 0.65, -0.15, 0.95] as [number, number, number, number],
          [-0.45, 0.55, 0.1, 0.85] as [number, number, number, number],
        ],
      },
      {
        x: 2.5,
        y: 12.2,
        z: -18,
        puffs: [
          [0, 0, 0, 1.5] as [number, number, number, number],
          [1.45, -0.1, 0.05, 1.15] as [number, number, number, number],
          [-1.4, -0.18, 0.1, 1.1] as [number, number, number, number],
          [0.55, 0.72, 0.05, 1.05] as [number, number, number, number],
          [-0.5, 0.6, -0.1, 0.95] as [number, number, number, number],
          [2.2, -0.35, 0, 0.72] as [number, number, number, number],
        ],
      },
      {
        x: 11.5,
        y: 10.8,
        z: -15.5,
        puffs: [
          [0, 0, 0, 1.2] as [number, number, number, number],
          [1.1, -0.2, 0.1, 0.95] as [number, number, number, number],
          [-1.05, -0.22, -0.1, 0.92] as [number, number, number, number],
          [0.2, 0.6, 0, 0.86] as [number, number, number, number],
        ],
      },
    ],
    []
  );

  const trees = useMemo(
    () => [
      // Far side trees
      { x: -7.5, y: 0.55, z: -4.8, s: 1.1, kind: "cone" as const },
      { x: -5.5, y: 0.55, z: -5.2, s: 0.98, kind: "sphere" as const },
      { x: 6.0, y: 3.55, z: -5.8, s: 1.12, kind: "cone" as const },
      { x: 8.5, y: 3.55, z: -5.0, s: 1.02, kind: "sphere" as const },
      { x: -2.2, y: 4.75, z: -5.8, s: 0.92, kind: "sphere" as const },
      { x: 1.8, y: 4.75, z: -6.2, s: 0.96, kind: "cone" as const },
      // Near side set well back so they never block the cutaway
    ],
    []
  );

  return (
    <group>
      {/* Broad distant ground plane */}
      <mesh position={[0, -2.6, -20]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[90, 36]} />
        <meshStandardMaterial color="#279244" roughness={0.92} />
      </mesh>

      {/* Diorama base plinth under the whole lock */}
      <mesh position={[0, -3.2, 0]}>
        <boxGeometry args={[25, 2.8, 5.8]} />
        <meshStandardMaterial color="#7a5a3a" roughness={0.9} />
      </mesh>
      <mesh position={[0, -1.92, 0]}>
        <boxGeometry args={[25, 0.34, 6.1]} />
        <meshStandardMaterial color="#677789" roughness={0.7} />
      </mesh>
      {/* LOWER grass banks (top y=0.55 for x < -4.4, |z| > 2.45) */}
      <mesh position={[-10.2, -0.8, -7.2]}>
        <boxGeometry args={[11.6, 2.7, 9.5]} />
        <meshStandardMaterial color="#2fa84f" roughness={0.85} />
      </mesh>

      {/* CHAMBER grass banks (top y=4.75 for x -4.4..4.4, |z| > 2.45) */}
      <mesh position={[0, 1.3, -7.2]}>
        <boxGeometry args={[8.8, 6.9, 9.5]} />
        <meshStandardMaterial color="#33b254" roughness={0.82} />
      </mesh>

      {/* UPPER grass banks (top y=3.55 for x > 4.4, |z| > 2.45) */}
      <mesh position={[10.2, 0.7, -7.2]}>
        <boxGeometry args={[11.6, 5.7, 9.5]} />
        <meshStandardMaterial color="#2fa84f" roughness={0.84} />
      </mesh>

      {/* Stone retaining faces where bank height steps */}
      <mesh position={[-4.45, 2.65, -4.8]}>
        <boxGeometry args={[0.28, 4.3, 4.9]} />
        <meshStandardMaterial color="#677789" roughness={0.68} />
      </mesh>
      <mesh position={[4.45, 4.15, -4.8]}>
        <boxGeometry args={[0.28, 1.3, 4.9]} />
        <meshStandardMaterial color="#677789" roughness={0.68} />
      </mesh>

      {/* Sandy towpath strip along far bank (z=-3.4) following the 3 heights */}
      <mesh position={[-8.8, 0.59, -3.4]}>
        <boxGeometry args={[8.8, 0.08, 1.25]} />
        <meshStandardMaterial color="#e0c38b" roughness={0.86} />
      </mesh>
      <mesh position={[0, 4.79, -3.4]}>
        <boxGeometry args={[8.8, 0.08, 1.25]} />
        <meshStandardMaterial color="#e0c38b" roughness={0.86} />
      </mesh>
      <mesh position={[8.8, 3.59, -3.4]}>
        <boxGeometry args={[8.8, 0.08, 1.25]} />
        <meshStandardMaterial color="#e0c38b" roughness={0.86} />
      </mesh>

      {/* Rolling saturated green background hills */}
      {hills.map((h, i) => (
        <mesh
          key={`hill-${i}`}
          position={[h.x, h.y, h.z]}
          scale={[h.sx, h.sy, h.sz]}
        >
          <sphereGeometry args={[1, 18, 12]} />
          <meshStandardMaterial color={h.c} roughness={0.9} />
        </mesh>
      ))}

      {/* Puffy white clouds (clusters of spheres) */}
      {clouds.map((cl, ci) => (
        <group
          key={`cloud-${ci}`}
          position={[cl.x + Math.sin(f * 0.002 + ci) * 0.7, cl.y, cl.z]}
        >
          {cl.puffs.map((pf, pi) => (
            <mesh key={`puff-${ci}-${pi}`} position={[pf[0], pf[1], pf[2]]}>
              <sphereGeometry args={[pf[3], 12, 10]} />
              <meshStandardMaterial
                color="#ffffff"
                emissive="#dff3ff"
                emissiveIntensity={0.28}
                roughness={0.88}
              />
            </mesh>
          ))}
        </group>
      ))}

      {/* Sun glow sphere matching sky elevation 30, azimuth 125 */}
      <mesh position={[-12, 16, -24]}>
        <sphereGeometry args={[2.2, 16, 14]} />
        <meshStandardMaterial
          color="#fff9d6"
          emissive="#ffe28a"
          emissiveIntensity={2.0}
          roughness={0.2}
        />
      </mesh>

      {/* Trees */}
      {trees.map((tr, ti) => (
        <group key={`tree-${ti}`} position={[tr.x, tr.y, tr.z]} scale={[tr.s, tr.s, tr.s]}>
          <mesh position={[0, 0.75, 0]}>
            <cylinderGeometry args={[0.14, 0.22, 1.5, 8]} />
            <meshStandardMaterial color="#6e472b" roughness={0.85} />
          </mesh>
          {tr.kind === "cone" ? (
            <>
              <mesh position={[0, 1.85, 0]}>
                <coneGeometry args={[0.92, 1.75, 10]} />
                <meshStandardMaterial color="#238c3e" roughness={0.72} />
              </mesh>
              <mesh position={[0, 2.55, 0]}>
                <coneGeometry args={[0.7, 1.35, 10]} />
                <meshStandardMaterial color="#31b552" roughness={0.68} />
              </mesh>
            </>
          ) : (
            <>
              <mesh position={[0, 1.95, 0]}>
                <sphereGeometry args={[0.88, 12, 10]} />
                <meshStandardMaterial color="#2aa349" roughness={0.7} />
              </mesh>
              <mesh position={[0.45, 2.22, 0.25]}>
                <sphereGeometry args={[0.56, 10, 8]} />
                <meshStandardMaterial color="#38c25b" roughness={0.68} />
              </mesh>
              <mesh position={[-0.4, 1.8, -0.2]}>
                <sphereGeometry args={[0.52, 10, 8]} />
                <meshStandardMaterial color="#1f8539" roughness={0.72} />
              </mesh>
            </>
          )}
        </group>
      ))}

      {/* Tiny lock-keeper cottage on far upper bank (x=7.2, z=-4.6, base y=3.55) */}
      <group position={[7.2, 3.55, -4.6]}>
        {/* Cream walls */}
        <mesh position={[0, 0.72, 0]}>
          <boxGeometry args={[2.1, 1.44, 1.55]} />
          <meshStandardMaterial color="#fff3d9" roughness={0.6} />
        </mesh>
        {/* Pitched red roof */}
        <mesh position={[0, 1.72, -0.36]} rotation={[0.58, 0, 0]}>
          <boxGeometry args={[2.32, 0.14, 1.2]} />
          <meshPhysicalMaterial color="#d43d2c" roughness={0.42} clearcoat={0.25} />
        </mesh>
        <mesh position={[0, 1.72, 0.36]} rotation={[-0.58, 0, 0]}>
          <boxGeometry args={[2.32, 0.14, 1.2]} />
          <meshPhysicalMaterial color="#c43525" roughness={0.42} clearcoat={0.25} />
        </mesh>
        {/* Roof gable fill */}
        <mesh position={[0, 1.66, 0]} rotation={[Math.PI / 4, 0, 0]}>
          <boxGeometry args={[2.06, 0.92, 0.92]} />
          <meshStandardMaterial color="#fff0cf" roughness={0.65} />
        </mesh>
        {/* Chimney */}
        <mesh position={[-0.55, 2.25, -0.2]}>
          <boxGeometry args={[0.28, 0.65, 0.28]} />
          <meshStandardMaterial color="#8c4232" roughness={0.75} />
        </mesh>
        {/* Dark door & windows */}
        <mesh position={[0, 0.44, 0.79]}>
          <boxGeometry args={[0.38, 0.84, 0.04]} />
          <meshStandardMaterial color="#2a3946" roughness={0.5} />
        </mesh>
        <mesh position={[-0.58, 0.78, 0.79]}>
          <boxGeometry args={[0.38, 0.42, 0.04]} />
          <meshStandardMaterial color="#223544" emissive="#ffd885" emissiveIntensity={0.35} roughness={0.3} />
        </mesh>
        <mesh position={[0.58, 0.78, 0.79]}>
          <boxGeometry args={[0.38, 0.42, 0.04]} />
          <meshStandardMaterial color="#223544" emissive="#ffd885" emissiveIntensity={0.35} roughness={0.3} />
        </mesh>
      </group>
    </group>
  );
};

// Level dashed lines, height-difference double arrow, boat upward arrows, match pulse ring, finale sparkles
const GuidesAndEffects: React.FC<{ f: number }> = ({ f }) => {
  const yellowAlpha = envWindow(f, 286, 808, 22, 16);
  const cyanAlpha = envWindow(f, 286, 792, 22, 24) * (f > 720 ? 0.45 : 0.92);
  const matchBoost = envWindow(f, 725, 778, 8, 16);
  const diffAlpha = envWindow(f, 326, 412, 12, 16) * (0.72 + 0.28 * Math.sin(f * 0.28));
  const liftAlpha = envWindow(f, 629, 705, 12, 14);
  const liftCycle = ((f - 629) * 0.035) % 1;
  const L = chamberLevel(f);

  const dashes = useMemo(() => {
    const arr: number[] = [];
    for (let x = -3.3; x <= 3.35; x += 0.52) arr.push(x);
    return arr;
  }, []);

  const sparkles = useMemo(
    () =>
      Array.from({ length: 24 }, (_, i) => ({
        ox: (hash(i * 5.1 + 3) - 0.5) * 4.4,
        oy: 1.9 + hash(i * 7.7 + 9) * 2.2,
        oz: (hash(i * 3.9 + 13) - 0.5) * 2.0,
        phase: hash(i * 11.1) * Math.PI * 2,
        color: ["#ffe14d", "#ff5e8e", "#38e8ff", "#65ff8b", "#ffffff"][i % 5],
      })),
    []
  );

  const bx = boatXAt(f);
  const finaleAlpha = envWindow(f, 903, END, 18, 1);

  return (
    <group>
      {/* Dashed yellow upper-level reference line at y=3.0 across chamber front */}
      {yellowAlpha > 0.02 &&
        dashes.map((x, idx) => (
          <mesh key={`ydash-${idx}`} position={[x, 3.0, 1.72]}>
            <boxGeometry args={[0.3, 0.07 + matchBoost * 0.04, 0.05]} />
            <meshStandardMaterial
              color={matchBoost > 0.15 ? "#7bff9b" : "#ffe673"}
              emissive={matchBoost > 0.15 ? "#38ff6c" : "#ffd236"}
              emissiveIntensity={1.15 + matchBoost * 0.85}
              transparent
              opacity={yellowAlpha}
            />
          </mesh>
        ))}

      {/* Dashed cyan lower-level reference line at y=0.0 across chamber front */}
      {cyanAlpha > 0.02 &&
        dashes.map((x, idx) => (
          <mesh key={`cdash-${idx}`} position={[x, 0.0, 1.72]}>
            <boxGeometry args={[0.3, 0.065, 0.05]} />
            <meshStandardMaterial
              color="#7cf3ff"
              emissive="#19d4f5"
              emissiveIntensity={1.05}
              transparent
              opacity={cyanAlpha}
            />
          </mesh>
        ))}

      {/* Red vertical double-headed arrow showing 3m height difference (f=326..412) */}
      <Arrow3D
        position={[4.9, 1.5, 2.2]}
        length={2.95}
        radius={0.095}
        color="#ff3b30"
        opacity={diffAlpha}
        doubleHead
      />

      {/* Two green upward arrows beside boat while chamber lifts it (f=629..705) */}
      {liftAlpha > 0.02 && (
        <>
          <Arrow3D
            position={[-1.8, L + 0.55 + liftCycle * 1.15, 1.9]}
            length={1.35}
            radius={0.095}
            color="#30e862"
            opacity={liftAlpha * (1 - liftCycle * 0.45)}
          />
          <Arrow3D
            position={[1.8, L + 0.55 + liftCycle * 1.15, 1.9]}
            length={1.35}
            radius={0.095}
            color="#30e862"
            opacity={liftAlpha * (1 - liftCycle * 0.45)}
          />
        </>
      )}

      {/* Green match pulse ring expanding at water surface when levels equalize (f=725..778) */}
      {matchBoost > 0.02 && (
        <mesh
          position={[0, 3.06, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[
            1 + prog(f, 725, 778) * 1.9,
            1 + prog(f, 725, 778) * 0.85,
            1,
          ]}
        >
          <torusGeometry args={[1.45, 0.065, 10, 36]} />
          <meshStandardMaterial
            color="#65ff92"
            emissive="#2eff6a"
            emissiveIntensity={1.6}
            transparent
            opacity={matchBoost * 0.92}
          />
        </mesh>
      )}

      {/* Finale celebratory sparkle spheres floating gently above the boat */}
      {finaleAlpha > 0.02 &&
        sparkles.map((sp, si) => {
          const rise = ((f * 0.025 + sp.phase) % 1.4);
          return (
            <mesh
              key={`spark-${si}`}
              position={[
                bx + sp.ox + Math.sin(f * 0.09 + sp.phase) * 0.25,
                3.0 + sp.oy + rise * 0.85,
                sp.oz,
              ]}
            >
              <sphereGeometry args={[0.085 + 0.04 * Math.sin(f * 0.28 + sp.phase), 8, 8]} />
              <meshStandardMaterial
                color={sp.color}
                emissive={sp.color}
                emissiveIntensity={1.65}
                transparent
                opacity={finaleAlpha * (0.65 + 0.35 * Math.sin(f * 0.24 + sp.phase))}
              />
            </mesh>
          );
        })}
    </group>
  );
};

export const World: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <group>
      <LockStructure f={f} />
      <CanalWater f={f} />
      <GatesAndJets f={f} />
      <Narrowboat f={f} />
      <Landscape f={f} />
      <GuidesAndEffects f={f} />
    </group>
  );
};

export const S = (
  n: number,
  next: number | null,
  cam: Cam,
  over?: React.ReactNode,
  punches?: number[]
): ShotDef => {
  const start = n === 0 ? 0 : w(n);
  const end = next === null ? END : w(next);
  return {
    start,
    render: () => (
      <AbsoluteFill>
        <ThreeCanvas
          width={1080}
          height={1920}
          camera={{
            fov: cam.from.fov ?? 42,
            near: 0.1,
            far: 240,
            position: cam.from.pos,
          }}
        >
          <RealStage
            elevation={30}
            azimuth={125}
            zenith="#0b4fc0"
            horizon="#8fd8f2"
            skyBright={1.12}
            env={0.9}
            fog={null}
            center={[0, 1.4, 0]}
            span={42}
            far={150}
            sun={2.7}
          />
          <hemisphereLight args={["#eaf6ff", "#2e7a5a", 1.2]} />
          <directionalLight position={[10, 16, 12]} intensity={1.8} color="#fff7e8" />
          <directionalLight position={[-6, -6, 10]} intensity={0.75} color="#47e0ec" />
          <pointLight position={[0, 4, 10]} intensity={55} distance={36} color="#fff3dc" />
          <CameraRig
            {...cam}
            start={Math.max(0, start - 6)}
            end={end}
            punches={punches}
          />
          <World />
        </ThreeCanvas>
        {over}
      </AbsoluteFill>
    ),
  };
};
