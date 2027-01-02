import * as THREE from "three";
import React, { useMemo } from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { CameraRig, type Ease, type Shot } from "../../kit/Camera";
import type { ShotDef } from "../../kit/Shots";
import { RealStage } from "../../kit/real/Stage";

const WORD_FRAMES: readonly number[] = [
  13, 17, 23, 26, 31, 38, 54, 62, 68, 76, 82, 94, 105, 121, 130, 135, 139, 149,
  179, 190, 208, 221, 233, 239, 251, 259, 266, 271, 281, 290, 293, 301, 309,
  316, 325, 331, 337, 353, 364, 371, 385, 391, 397, 405, 428, 442, 467, 474,
  488, 496, 500, 506, 512, 521, 528, 533, 541, 564, 571, 580, 585, 592, 599,
  605, 611, 616, 638, 647, 655, 662, 670, 677, 687, 705, 712, 728, 735, 752,
  760, 764, 781, 790, 803, 813, 822, 829, 835, 843, 859, 877, 880, 892, 901,
  907, 913, 919, 929, 946, 955, 962, 973,
];

export const w = (n: number): number =>
  WORD_FRAMES[Math.min(Math.max(0, n), WORD_FRAMES.length - 1)];

export const END = 1040;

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

const pulseBeat = (f: number, freq = 0.25): number =>
  0.55 + 0.45 * Math.sin(f * freq);

const DEG = Math.PI / 180;
const RAIL_HALF_Z = 0.55;
const LOOP_SEGS = 80;

// Teardrop/clothoid loop path in XY plane, z=0.
// a = -PI/2 is bottom (0, 0.50, 0), a = 0 is right (3.55, 4.35, 0),
// a = PI/2 is top (0, 7.65, 0), a = PI is left (-3.55, 4.35, 0).
const loopPoint = (a: number): { x: number; y: number; z: number } => {
  const s = Math.max(0, Math.sin(a));
  return {
    x: 3.55 * Math.cos(a) * (1 - 0.2 * s),
    y: 4.35 + 3.85 * Math.sin(a) - 0.55 * s * s,
    z: 0,
  };
};

// Unit tangent T, inward normal N (points toward loop interior), outward normal O.
const loopFrame = (a: number) => {
  const eps = 0.005;
  const p0 = loopPoint(a - eps);
  const p1 = loopPoint(a + eps);
  const p = loopPoint(a);
  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  const len = Math.hypot(dx, dy) || 1;
  const tx = dx / len;
  const ty = dy / len;
  // Counter-clockwise travel: rotating T by +90deg gives inward normal (-ty, tx).
  const nx = -ty;
  const ny = tx;
  return {
    p,
    tx,
    ty,
    nx,
    ny,
    ox: -nx,
    oy: -ny,
    angle: Math.atan2(ty, tx),
  };
};

// Lead car angle theta(f) in degrees, monotonic increasing with smoothstep easing.
const THETA_KEYS: readonly [number, number][] = [
  [0, 52],
  [70, 90],
  [170, 101],
  [337, 432],
  [467, 461],
  [620, 600],
  [760, 790],
  [860, 822],
  [1040, 905],
];

const thetaDegAt = (f: number): number => {
  if (f <= THETA_KEYS[0][0]) return THETA_KEYS[0][1];
  const last = THETA_KEYS[THETA_KEYS.length - 1];
  if (f >= last[0]) return last[1];
  for (let i = 0; i < THETA_KEYS.length - 1; i++) {
    const [f0, a0] = THETA_KEYS[i];
    const [f1, a1] = THETA_KEYS[i + 1];
    if (f >= f0 && f <= f1) {
      const t = smoothstep((f - f0) / (f1 - f0));
      return a0 + (a1 - a0) * t;
    }
  }
  return last[1];
};

// Helper to orient a cylinder of length L between two 3D points.
const strutTransform = (a: V3, b: V3): { pos: V3; rot: V3; len: number } => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  const len = Math.hypot(dx, dy, dz) || 0.001;
  const dir = new THREE.Vector3(dx / len, dy / len, dz / len);
  const q = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir
  );
  const e = new THREE.Euler().setFromQuaternion(q, "XYZ");
  return {
    pos: [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5],
    rot: [e.x, e.y, e.z],
    len,
  };
};

// ---- Arrow3D helper (local +Y is arrow direction) ----
const Arrow3D: React.FC<{
  pos: V3;
  length: number;
  color: string;
  opacity: number;
  rotZ?: number;
  rotX?: number;
  rotY?: number;
  shaftR?: number;
  headR?: number;
  headH?: number;
  emissiveIntensity?: number;
}> = ({
  pos,
  length,
  color,
  opacity,
  rotZ = 0,
  rotX = 0,
  rotY = 0,
  shaftR = 0.11,
  headR = 0.25,
  headH = 0.42,
  emissiveIntensity = 1.4,
}) => {
  if (opacity <= 0.01 || length <= 0.05) return null;
  const h = Math.min(headH, length * 0.55);
  const shaftLen = Math.max(0.05, length - h);
  return (
    <group position={pos} rotation={[rotX, rotY, rotZ]}>
      <mesh position={[0, shaftLen * 0.5, 0]} userData={{ noShadow: true }}>
        <cylinderGeometry args={[shaftR, shaftR, shaftLen, 14]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={emissiveIntensity}
          roughness={0.3}
          metalness={0.1}
          transparent
          opacity={opacity}
        />
      </mesh>
      <mesh position={[0, shaftLen + h * 0.5, 0]} userData={{ noShadow: true }}>
        <coneGeometry args={[headR, h, 16]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={emissiveIntensity * 1.1}
          roughness={0.28}
          metalness={0.1}
          transparent
          opacity={opacity}
        />
      </mesh>
    </group>
  );
};

// ---- Loop, Entry & Exit Track ----
type TrackSeg = {
  pos: V3;
  rot: V3;
  len: number;
  hasTie: boolean;
};

const TrackSystem: React.FC<{ f: number }> = ({ f }) => {
  const hookPulse = envWindow(f, 38, 105, 10, 14) * pulseBeat(f, 0.28);
  const pressPulse = envWindow(f, 251, 337, 10, 14) * pulseBeat(f, 0.36);
  const finalePulse = envWindow(f, 892, 1040, 18, 8) * pulseBeat(f, 0.2);

  const railEmissive =
    hookPulse * 0.65 + pressPulse * 1.25 + finalePulse * 0.72;
  const railEmissiveColor =
    pressPulse > 0.2 ? "#ff7a1f" : finalePulse > 0.2 ? "#ffbe3b" : "#ff5522";

  const { loopSegs, straightSegs } = useMemo(() => {
    const loop: TrackSeg[] = [];
    const da = (Math.PI * 2) / LOOP_SEGS;
    for (let i = 0; i < LOOP_SEGS; i++) {
      const a0 = -Math.PI * 0.5 + i * da;
      const a1 = a0 + da;
      const p0 = loopPoint(a0);
      const p1 = loopPoint(a1);
      const mx = (p0.x + p1.x) * 0.5;
      const my = (p0.y + p1.y) * 0.5;
      const segLen = Math.hypot(p1.x - p0.x, p1.y - p0.y);
      const rotZ = Math.atan2(p1.y - p0.y, p1.x - p0.x);
      loop.push({
        pos: [mx, my, 0],
        rot: [0, 0, rotZ],
        len: segLen,
        hasTie: i % 2 === 0,
      });
    }

    const buildLine = (start: V3, end: V3, count: number): TrackSeg[] => {
      const out: TrackSeg[] = [];
      for (let i = 0; i < count; i++) {
        const t0 = i / count;
        const t1 = (i + 1) / count;
        const tm = (t0 + t1) * 0.5;
        const x0 = start[0] + (end[0] - start[0]) * t0;
        const y0 = start[1] + (end[1] - start[1]) * t0;
        const z0 = start[2] + (end[2] - start[2]) * t0;
        const x1 = start[0] + (end[0] - start[0]) * t1;
        const y1 = start[1] + (end[1] - start[1]) * t1;
        const z1 = start[2] + (end[2] - start[2]) * t1;
        const dx = x1 - x0;
        const dy = y1 - y0;
        const dz = z1 - z0;
        const segLen = Math.hypot(dx, dy, dz);
        const rotY = Math.atan2(-dz, Math.hypot(dx, dy));
        const rotZ = Math.atan2(dy, dx);
        out.push({
          pos: [
            start[0] + (end[0] - start[0]) * tm,
            start[1] + (end[1] - start[1]) * tm,
            start[2] + (end[2] - start[2]) * tm,
          ],
          rot: [0, rotY, rotZ],
          len: segLen,
          hasTie: i % 2 === 0,
        });
      }
      return out;
    };

    const entry = buildLine([-11, 0.72, 0.95], [0, 0.5, 0], 13);
    const exit = buildLine([0, 0.5, 0], [11, 0.3, -0.95], 13);
    return { loopSegs: loop, straightSegs: [...entry, ...exit] };
  }, []);

  const mats = useMemo(() => {
    const spine = new THREE.MeshStandardMaterial({
      color: "#8f1d10",
      roughness: 0.42,
      metalness: 0.35,
    });
    const tie = new THREE.MeshStandardMaterial({
      color: "#6b7684",
      roughness: 0.45,
      metalness: 0.55,
    });
    return { spine, tie };
  }, []);

  return (
    <group>
      {/* Main teardrop loop (80 segments) */}
      {loopSegs.map((s, i) => (
        <group key={`l${i}`} position={s.pos} rotation={s.rot}>
          <mesh position={[0, 0, RAIL_HALF_Z]}>
            <boxGeometry args={[s.len + 0.06, 0.17, 0.17]} />
            <meshPhysicalMaterial
              color="#e83a1e"
              emissive={railEmissiveColor}
              emissiveIntensity={railEmissive}
              roughness={0.22}
              metalness={0.2}
              clearcoat={0.88}
              clearcoatRoughness={0.14}
            />
          </mesh>
          <mesh position={[0, 0, -RAIL_HALF_Z]}>
            <boxGeometry args={[s.len + 0.06, 0.17, 0.17]} />
            <meshPhysicalMaterial
              color="#e83a1e"
              emissive={railEmissiveColor}
              emissiveIntensity={railEmissive}
              roughness={0.22}
              metalness={0.2}
              clearcoat={0.88}
              clearcoatRoughness={0.14}
            />
          </mesh>
          <mesh position={[0, -0.38, 0]} material={mats.spine}>
            <boxGeometry args={[s.len + 0.04, 0.3, 0.36]} />
          </mesh>
          {s.hasTie && (
            <mesh position={[0, -0.2, 0]} material={mats.tie}>
              <boxGeometry args={[0.2, 0.12, 1.55]} />
            </mesh>
          )}
        </group>
      ))}

      {/* Straight entry & exit tracks offset in Z */}
      {straightSegs.map((s, i) => (
        <group key={`s${i}`} position={s.pos} rotation={s.rot}>
          <mesh position={[0, 0, RAIL_HALF_Z]}>
            <boxGeometry args={[s.len + 0.05, 0.17, 0.17]} />
            <meshPhysicalMaterial
              color="#e83a1e"
              emissive={railEmissiveColor}
              emissiveIntensity={finalePulse * 0.55}
              roughness={0.24}
              metalness={0.2}
              clearcoat={0.82}
              clearcoatRoughness={0.16}
            />
          </mesh>
          <mesh position={[0, 0, -RAIL_HALF_Z]}>
            <boxGeometry args={[s.len + 0.05, 0.17, 0.17]} />
            <meshPhysicalMaterial
              color="#e83a1e"
              emissive={railEmissiveColor}
              emissiveIntensity={finalePulse * 0.55}
              roughness={0.24}
              metalness={0.2}
              clearcoat={0.82}
              clearcoatRoughness={0.16}
            />
          </mesh>
          <mesh position={[0, -0.38, 0]} material={mats.spine}>
            <boxGeometry args={[s.len + 0.04, 0.3, 0.36]} />
          </mesh>
          {s.hasTie && (
            <mesh position={[0, -0.2, 0]} material={mats.tie}>
              <boxGeometry args={[0.2, 0.12, 1.55]} />
            </mesh>
          )}
        </group>
      ))}
    </group>
  );
};

// ---- Steel Supports (strictly outside loop path, z=0 plane) ----
const Supports: React.FC = () => {
  const { members, bases } = useMemo(() => {
    const out: { pos: V3; rot: V3; len: number; r: number }[] = [];
    const concreteBases: V3[] = [];
    const addPipe = (a: V3, b: V3, r = 0.13) => {
      out.push({ ...strutTransform(a, b), r });
    };

    const spineAt = (deg: number): V3 => {
      const fr = loopFrame(deg * DEG);
      return [fr.p.x + fr.ox * 0.42, fr.p.y + fr.oy * 0.42, 0];
    };

    // Right side loop arch: outside x = 3.55 so train interior stays 100% clear.
    const rLow = spineAt(-20);
    const rMid = spineAt(25);
    const rHigh = spineAt(70);
    const rElbow: V3 = [4.35, 6.18, 0];
    const rFootOuter: V3 = [4.75, -0.6, 0];
    const rFootInner: V3 = [4.02, -0.6, 0];
    addPipe(rFootOuter, rElbow, 0.135);
    addPipe(rElbow, rHigh, 0.125);
    addPipe(rMid, rElbow, 0.095);
    addPipe(rMid, [4.54, 2.8, 0], 0.09);
    addPipe(rFootInner, rLow, 0.13);
    addPipe(rLow, [4.56, 2.55, 0], 0.085);
    concreteBases.push([rFootOuter[0], -0.52, 0], [rFootInner[0], -0.52, 0]);

    // Left side loop arch (mirrored): 110, 155, 200 deg.
    const lLow = spineAt(200);
    const lMid = spineAt(155);
    const lHigh = spineAt(110);
    const lElbow: V3 = [-4.35, 6.18, 0];
    const lFootOuter: V3 = [-4.75, -0.6, 0];
    const lFootInner: V3 = [-4.02, -0.6, 0];
    addPipe(lFootOuter, lElbow, 0.135);
    addPipe(lElbow, lHigh, 0.125);
    addPipe(lMid, lElbow, 0.095);
    addPipe(lMid, [-4.54, 2.8, 0], 0.09);
    addPipe(lFootInner, lLow, 0.13);
    addPipe(lLow, [-4.56, 2.55, 0], 0.085);
    concreteBases.push([lFootOuter[0], -0.52, 0], [lFootInner[0], -0.52, 0]);

    // Entry track columns (every ~2.7 units along X).
    for (const t of [0.16, 0.42, 0.68]) {
      const x = -11 * (1 - t);
      const yTop = 0.72 + (0.5 - 0.72) * t - 0.42;
      const z = 0.95 * (1 - t);
      if (yTop > -0.52) {
        addPipe([x, -0.6, z], [x, yTop, z], 0.11);
        concreteBases.push([x, -0.54, z]);
      }
    }

    // Exit track columns.
    for (const t of [0.32, 0.58, 0.84]) {
      const x = 11 * t;
      const yTop = 0.5 + (0.3 - 0.5) * t - 0.42;
      const z = -0.95 * t;
      if (yTop > -0.52) {
        addPipe([x, -0.6, z], [x, yTop, z], 0.11);
        concreteBases.push([x, -0.54, z]);
      }
    }

    return { members: out, bases: concreteBases };
  }, []);

  const steelMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#9fb6c9",
        roughness: 0.36,
        metalness: 0.52,
      }),
    []
  );
  const concreteMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#c8c5bc",
        roughness: 0.88,
        metalness: 0.05,
      }),
    []
  );

  return (
    <group>
      {members.map((m, i) => (
        <mesh key={i} position={m.pos} rotation={m.rot} material={steelMat}>
          <cylinderGeometry args={[m.r, m.r, m.len, 12]} />
        </mesh>
      ))}
      {bases.map((b, i) => (
        <mesh key={`b${i}`} position={b} material={concreteMat}>
          <cylinderGeometry args={[0.3, 0.34, 0.18, 12]} />
        </mesh>
      ))}
    </group>
  );
};

// ---- Coaster Train (3 cars inside loop, wrapping both rails) ----
const RIDER_SKINS = ["#f1c27d", "#c68642", "#ffdbac", "#8d5524"];
const RIDER_SHIRTS = ["#2563eb", "#16a34a", "#e11d48", "#7c3aed"];
const RIDER_HAIRS = ["#1f1b18", "#5c3a21", "#d4a24c", "#2d241e"];

const CoasterCar: React.FC<{
  angleDeg: number;
  isLead: boolean;
  armsUp: number;
  glow: number;
  carIdx: number;
}> = ({ angleDeg, isLead, armsUp, glow, carIdx }) => {
  const fr = loopFrame(angleDeg * DEG);
  // Arm angle in local XY plane (local +Y points toward loop centre).
  // Down = arms along torso (-0.25 rad outward), Up = raised high (+2.45 rad? Wait: rotated from -Y to +Y).
  // Arms are children hanging from shoulder: rotation Z swings from side/down to straight up along +Y.
  const leftArmZ = 0.25 + (2.75 - 0.25) * armsUp;
  const rightArmZ = -(0.25 + (2.75 - 0.25) * armsUp);

  return (
    <group position={[fr.p.x, fr.p.y, 0]} rotation={[0, 0, fr.angle]}>
      {/* Bogies & wheels wrapping BOTH rails at z = ±0.55 (rail box is 0.17x0.17) */}
      {([RAIL_HALF_Z, -RAIL_HALF_Z] as const).map((rz, side) => {
        const sgn = rz > 0 ? 1 : -1;
        return (
          <group key={side}>
            {/* Dark bogie side frame connecting road & up-stop axles around rail */}
            <mesh position={[0, 0.08, rz + sgn * 0.13]}>
              <boxGeometry args={[1.18, 0.72, 0.09]} />
              <meshStandardMaterial
                color="#262c34"
                roughness={0.4}
                metalness={0.7}
              />
            </mesh>
            {/* Front & rear wheel clusters along car X */}
            {([-0.42, 0.42] as const).map((wx, wi) => (
              <group key={wi} position={[wx, 0, rz]}>
                {/* Road wheel on centre-facing side (+Y), touching rail face y=+0.085 */}
                <mesh
                  position={[0, 0.085 + 0.21, 0]}
                  rotation={[Math.PI * 0.5, 0, 0]}
                >
                  <cylinderGeometry args={[0.21, 0.21, 0.12, 16]} />
                  <meshStandardMaterial
                    color="#1c2026"
                    roughness={0.62}
                    metalness={0.25}
                  />
                </mesh>
                {/* Guide wheel pressing outer side face of rail (axis local Y) */}
                <mesh position={[0, 0, sgn * (0.085 + 0.15)]}>
                  <cylinderGeometry args={[0.15, 0.15, 0.1, 14]} />
                  <meshStandardMaterial
                    color="#1f2a33"
                    roughness={0.55}
                    metalness={0.35}
                  />
                </mesh>
                {/* Up-stop wheel on outward side (-Y), touching rail face y=-0.085 */}
                <mesh
                  position={[0, -0.085 - 0.17, 0]}
                  rotation={[Math.PI * 0.5, 0, 0]}
                >
                  <cylinderGeometry args={[0.17, 0.17, 0.11, 16]} />
                  <meshStandardMaterial
                    color="#1c2026"
                    roughness={0.62}
                    metalness={0.25}
                  />
                </mesh>
              </group>
            ))}
          </group>
        );
      })}

      {/* Car body centred at local +Y = 0.62 (toward loop centre) */}
      <group position={[0, 0.62, 0]}>
        {/* Main glossy yellow body */}
        <mesh>
          <boxGeometry args={[1.55, 0.55, 1.25]} />
          <meshPhysicalMaterial
            color="#ffc21c"
            emissive="#ffaa00"
            emissiveIntensity={glow}
            roughness={0.22}
            metalness={0.18}
            clearcoat={0.85}
            clearcoatRoughness={0.14}
          />
        </mesh>
        {/* Rounded upper rim */}
        <mesh position={[0, 0.29, 0]}>
          <boxGeometry args={[1.42, 0.14, 1.14]} />
          <meshPhysicalMaterial
            color="#ffd147"
            emissive="#ffaa00"
            emissiveIntensity={glow * 0.9}
            roughness={0.24}
            metalness={0.15}
            clearcoat={0.8}
          />
        </mesh>
        {/* Orange racing stripe wrapping sides */}
        <mesh position={[0, 0.02, 0]}>
          <boxGeometry args={[1.58, 0.14, 1.28]} />
          <meshStandardMaterial
            color="#f25c19"
            emissive="#ff6619"
            emissiveIntensity={glow * 0.5}
            roughness={0.3}
            metalness={0.2}
          />
        </mesh>
        {/* Side skirts dipping down to frame the bogies */}
        <mesh position={[0, -0.26, 0.62]}>
          <boxGeometry args={[1.38, 0.16, 0.08]} />
          <meshStandardMaterial color="#e09a0b" roughness={0.32} metalness={0.25} />
        </mesh>
        <mesh position={[0, -0.26, -0.62]}>
          <boxGeometry args={[1.38, 0.16, 0.08]} />
          <meshStandardMaterial color="#e09a0b" roughness={0.32} metalness={0.25} />
        </mesh>

        {/* Lead car aerodynamic nose wedge */}
        {isLead && (
          <mesh position={[0.84, -0.02, 0]} rotation={[0, 0, -0.35]}>
            <boxGeometry args={[0.42, 0.44, 1.12]} />
            <meshPhysicalMaterial
              color="#ffc21c"
              emissive="#ffaa00"
              emissiveIntensity={glow}
              roughness={0.2}
              metalness={0.18}
              clearcoat={0.9}
            />
          </mesh>
        )}

        {/* 2 rows of dark seat backs & steel lap bars */}
        {([-0.34, 0.3] as const).map((rx, ri) => (
          <group key={ri}>
            <mesh position={[rx - 0.18, 0.48, 0]}>
              <boxGeometry args={[0.1, 0.46, 0.98]} />
              <meshStandardMaterial color="#232830" roughness={0.65} />
            </mesh>
            {/* Horizontal lap bar restraint across each row */}
            <mesh
              position={[rx + 0.16, 0.46, 0]}
              rotation={[Math.PI * 0.5, 0, 0]}
            >
              <cylinderGeometry args={[0.045, 0.045, 1.08, 10]} />
              <meshStandardMaterial
                color="#495361"
                roughness={0.3}
                metalness={0.78}
              />
            </mesh>
            {/* 2 stylised riders per row (heads point toward loop centre) */}
            {([-0.28, 0.28] as const).map((rz, rj) => {
              const id = (carIdx * 4 + ri * 2 + rj) % 4;
              return (
                <group key={rj} position={[rx + 0.02, 0.48, rz]}>
                  {/* Torso */}
                  <mesh position={[0, 0.12, 0]}>
                    <cylinderGeometry args={[0.11, 0.12, 0.34, 10]} />
                    <meshStandardMaterial
                      color={RIDER_SHIRTS[id]}
                      roughness={0.55}
                    />
                  </mesh>
                  {/* Head */}
                  <mesh position={[0, 0.42, 0]}>
                    <sphereGeometry args={[0.13, 12, 10]} />
                    <meshStandardMaterial
                      color={RIDER_SKINS[id]}
                      roughness={0.6}
                    />
                  </mesh>
                  {/* Hair cap half-sphere */}
                  <mesh position={[-0.02, 0.46, 0]}>
                    <sphereGeometry
                      args={[0.135, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58]}
                    />
                    <meshStandardMaterial
                      color={RIDER_HAIRS[id]}
                      roughness={0.75}
                    />
                  </mesh>
                  {/* Arms (raise high during fast sections) */}
                  <group position={[0.04, 0.22, 0.13]} rotation={[0.15, 0, leftArmZ]}>
                    <mesh position={[0, -0.14, 0]}>
                      <cylinderGeometry args={[0.032, 0.032, 0.28, 8]} />
                      <meshStandardMaterial
                        color={RIDER_SHIRTS[id]}
                        roughness={0.55}
                      />
                    </mesh>
                  </group>
                  <group position={[0.04, 0.22, -0.13]} rotation={[-0.15, 0, rightArmZ]}>
                    <mesh position={[0, -0.14, 0]}>
                      <cylinderGeometry args={[0.032, 0.032, 0.28, 8]} />
                      <meshStandardMaterial
                        color={RIDER_SHIRTS[id]}
                        roughness={0.55}
                      />
                    </mesh>
                  </group>
                </group>
              );
            })}
          </group>
        ))}
      </group>
    </group>
  );
};

const Train: React.FC<{ f: number }> = ({ f }) => {
  const lead = thetaDegAt(f);
  const armsA = envWindow(f, 179, 342, 12, 14);
  const armsB = envWindow(f, 855, 1040, 14, 1);
  const armsUp = Math.max(armsA, armsB);

  const topGlow = envWindow(f, 82, 170, 10, 16) * pulseBeat(f, 0.28) * 0.65;
  const finaleGlow =
    envWindow(f, 892, 1040, 18, 1) * pulseBeat(f, 0.22) * 0.55;
  const glow = Math.max(topGlow, finaleGlow);

  return (
    <group>
      {[0, 1, 2].map((i) => (
        <CoasterCar
          key={i}
          carIdx={i}
          angleDeg={lead - i * 17}
          isLead={i === 0}
          armsUp={armsUp}
          glow={glow}
        />
      ))}
    </group>
  );
};

// ---- Giant Cutaway Bogie Model (Hero Mechanism, f=428..825) ----
const BogieCutaway: React.FC<{ f: number }> = ({ f }) => {
  if (f < 424 || f > 830) return null;

  const env = envWindow(f, 428, 825, 46, 45);
  const s = 0.01 + 0.99 * smoothstep(env);
  const opacity = smoothstep(env);

  const roadHi = envWindow(f, 564, 638, 10, 12) * pulseBeat(f, 0.3);
  const guideHi = envWindow(f, 638, 705, 10, 12) * pulseBeat(f, 0.3);
  const upHi = envWindow(f, 712, 780, 10, 12) * pulseBeat(f, 0.3);

  const weightArrow = envWindow(f, 599, 638, 8, 10);
  const guideArrow = envWindow(f, 655, 705, 8, 10);
  const upArrow = envWindow(f, 735, 780, 8, 10);

  const rollZ = -f * 0.03;
  const rollY = f * 0.03;

  // Front rail bounds: height 0.85 (y in [-0.425, +0.425]), depth 0.95 (z in [-0.475, +0.475]).
  const railTop = 0.425;
  const railBottom = -0.425;
  const railFront = 0.475;
  const railBack = -0.475;

  return (
    <group position={[0, 2.35, 5.6]} scale={[s, s, s]}>
      {/* Soft shadow disc underneath floating cutaway */}
      <mesh
        position={[0, -2.15, -0.55]}
        rotation={[-Math.PI * 0.5, 0, 0]}
        userData={{ noShadow: true }}
      >
        <cylinderGeometry args={[3.4, 3.4, 0.04, 32]} />
        <meshBasicMaterial
          color="#13221a"
          transparent
          opacity={0.22 * opacity}
          depthWrite={false}
        />
      </mesh>

      {/* FRONT RAIL (hero cutaway beam) */}
      <group>
        <mesh>
          <boxGeometry args={[6.4, 0.85, 0.95]} />
          <meshPhysicalMaterial
            color="#e83a1e"
            roughness={0.22}
            metalness={0.22}
            clearcoat={0.9}
            clearcoatRoughness={0.12}
            transparent={opacity < 0.99}
            opacity={opacity}
          />
        </mesh>
        {/* Paler top running surface strip */}
        <mesh position={[0, railTop - 0.015, 0]}>
          <boxGeometry args={[6.42, 0.05, 0.72]} />
          <meshStandardMaterial
            color="#ffd1c4"
            roughness={0.25}
            metalness={0.45}
            transparent={opacity < 0.99}
            opacity={opacity}
          />
        </mesh>
        {/* Darker bottom running strip */}
        <mesh position={[0, railBottom + 0.015, 0]}>
          <boxGeometry args={[6.42, 0.05, 0.72]} />
          <meshStandardMaterial
            color="#6e160a"
            roughness={0.35}
            metalness={0.45}
            transparent={opacity < 0.99}
            opacity={opacity}
          />
        </mesh>
        {/* End caps showing rail cross-section */}
        {([-3.21, 3.21] as const).map((ex, i) => (
          <mesh key={i} position={[ex, 0, 0]}>
            <boxGeometry args={[0.05, 0.89, 0.99]} />
            <meshStandardMaterial
              color="#7a1b10"
              roughness={0.32}
              metalness={0.62}
              transparent={opacity < 0.99}
              opacity={opacity}
            />
          </mesh>
        ))}
      </group>

      {/* REAR RAIL (depth context) */}
      <mesh position={[0, 0, -1.9]}>
        <boxGeometry args={[6.4, 0.85, 0.95]} />
        <meshPhysicalMaterial
          color="#c73018"
          roughness={0.26}
          metalness={0.24}
          clearcoat={0.78}
          transparent={opacity < 0.99}
          opacity={opacity}
        />
      </mesh>

      {/* 3 cross ties underneath connecting front & rear rail */}
      {([-2.3, 0, 2.3] as const).map((tx, i) => (
        <mesh key={i} position={[tx, -0.56, -0.95]}>
          <boxGeometry args={[0.38, 0.24, 2.65]} />
          <meshStandardMaterial
            color="#6b7684"
            roughness={0.42}
            metalness={0.58}
            transparent={opacity < 0.99}
            opacity={opacity}
          />
        </mesh>
      ))}

      {/* CAR FLOOR / BODY SLAB sitting above the rails */}
      <group position={[0, 1.85, -0.78]}>
        <mesh>
          <boxGeometry args={[4.6, 0.5, 2.6]} />
          <meshPhysicalMaterial
            color="#ffc21c"
            roughness={0.22}
            metalness={0.18}
            clearcoat={0.85}
            transparent={opacity < 0.99}
            opacity={opacity}
          />
        </mesh>
        {/* Orange front stripe */}
        <mesh position={[0, 0.02, 1.31]}>
          <boxGeometry args={[4.62, 0.14, 0.04]} />
          <meshStandardMaterial
            color="#f25c19"
            roughness={0.3}
            transparent={opacity < 0.99}
            opacity={opacity}
          />
        </mesh>
        {/* Seat-back hint on top */}
        <mesh position={[-0.9, 0.55, 0.1]}>
          <boxGeometry args={[0.35, 0.65, 2.05]} />
          <meshStandardMaterial
            color="#262c34"
            roughness={0.62}
            transparent={opacity < 0.99}
            opacity={opacity}
          />
        </mesh>
      </group>

      {/* HEAVY STEEL WRAP-AROUND SIDE PLATES (car floor -> past rail sides -> up-stop axle) */}
      {([-2.05, 2.05] as const).map((px, i) => (
        <group key={i}>
          {([0.74, -0.74] as const).map((pz, j) => (
            <mesh key={j} position={[px, 0.34, pz]}>
              <boxGeometry args={[0.18, 2.75, 0.16]} />
              <meshStandardMaterial
                color="#3e4957"
                roughness={0.34}
                metalness={0.72}
                transparent={opacity < 0.99}
                opacity={opacity}
              />
            </mesh>
          ))}
          {/* Horizontal cross-bridge below rail linking side plate to up-stop axle */}
          <mesh position={[px + (px > 0 ? -0.35 : 0.35), railBottom - 0.52, 0]}>
            <boxGeometry args={[0.88, 0.2, 1.64]} />
            <meshStandardMaterial
              color="#3e4957"
              roughness={0.34}
              metalness={0.72}
              transparent={opacity < 0.99}
              opacity={opacity}
            />
          </mesh>
          {/* Upper cross-bridge linking side plate to road axle */}
          <mesh position={[px + (px > 0 ? -0.35 : 0.35), railTop + 0.62, 0]}>
            <boxGeometry args={[0.88, 0.2, 1.64]} />
            <meshStandardMaterial
              color="#3e4957"
              roughness={0.34}
              metalness={0.72}
              transparent={opacity < 0.99}
              opacity={opacity}
            />
          </mesh>
        </group>
      ))}

      {/* ROAD WHEELS (yellow rims, ON TOP of front rail, touching y=+0.425 exactly) */}
      {([-1.35, 1.35] as const).map((wx, i) => (
        <group key={`rd${i}`} position={[wx, railTop + 0.62, 0]}>
          <group rotation={[0, 0, rollZ]}>
            <mesh rotation={[Math.PI * 0.5, 0, 0]}>
              <cylinderGeometry args={[0.62, 0.62, 0.34, 24]} />
              <meshStandardMaterial
                color="#20242a"
                emissive="#ffd426"
                emissiveIntensity={roadHi * 0.35}
                roughness={0.62}
                metalness={0.2}
                transparent={opacity < 0.99}
                opacity={opacity}
              />
            </mesh>
            <mesh rotation={[Math.PI * 0.5, 0, 0]}>
              <cylinderGeometry args={[0.45, 0.45, 0.36, 20]} />
              <meshStandardMaterial
                color="#ffd426"
                emissive="#ffbb00"
                emissiveIntensity={roadHi * 1.3}
                roughness={0.28}
                metalness={0.48}
                transparent={opacity < 0.99}
                opacity={opacity}
              />
            </mesh>
            <mesh rotation={[Math.PI * 0.5, 0, 0]}>
              <cylinderGeometry args={[0.18, 0.18, 0.39, 14]} />
              <meshStandardMaterial
                color="#e5eaf0"
                roughness={0.32}
                metalness={0.6}
                transparent={opacity < 0.99}
                opacity={opacity}
              />
            </mesh>
            {/* Spoke bar so wheel roll is clearly readable */}
            <mesh>
              <boxGeometry args={[0.72, 0.08, 0.38]} />
              <meshStandardMaterial
                color="#fff3b0"
                emissive="#ffd426"
                emissiveIntensity={roadHi * 0.9}
                roughness={0.35}
                transparent={opacity < 0.99}
                opacity={opacity}
              />
            </mesh>
          </group>
          {/* Axle cylinder extending back toward car frame */}
          <mesh position={[0, 0, -0.35]} rotation={[Math.PI * 0.5, 0, 0]}>
            <cylinderGeometry args={[0.1, 0.1, 1.35, 12]} />
            <meshStandardMaterial
              color="#7b8794"
              roughness={0.32}
              metalness={0.76}
              transparent={opacity < 0.99}
              opacity={opacity}
            />
          </mesh>
        </group>
      ))}

      {/* GUIDE WHEELS (cyan rims, vertical axis Y, pressed against BOTH sides of front rail) */}
      {([-1.35, 1.35] as const).map((wx, i) => (
        <group key={`gd${i}`}>
          {([railFront + 0.45, railBack - 0.45] as const).map((gz, j) => (
            <group key={j} position={[wx, 0, gz]}>
              <group rotation={[0, rollY, 0]}>
                <mesh>
                  <cylinderGeometry args={[0.45, 0.45, 0.3, 22]} />
                  <meshStandardMaterial
                    color="#1f252c"
                    emissive="#1ee8ff"
                    emissiveIntensity={guideHi * 0.35}
                    roughness={0.58}
                    metalness={0.22}
                    transparent={opacity < 0.99}
                    opacity={opacity}
                  />
                </mesh>
                <mesh>
                  <cylinderGeometry args={[0.32, 0.32, 0.32, 18]} />
                  <meshStandardMaterial
                    color="#1ee8ff"
                    emissive="#00d8ff"
                    emissiveIntensity={guideHi * 1.4}
                    roughness={0.26}
                    metalness={0.45}
                    transparent={opacity < 0.99}
                    opacity={opacity}
                  />
                </mesh>
                <mesh>
                  <boxGeometry args={[0.56, 0.34, 0.08]} />
                  <meshStandardMaterial
                    color="#d6fbff"
                    emissive="#1ee8ff"
                    emissiveIntensity={guideHi * 0.8}
                    roughness={0.32}
                    transparent={opacity < 0.99}
                    opacity={opacity}
                  />
                </mesh>
              </group>
              {/* Vertical bracket arm connecting guide axle up to car floor */}
              <mesh position={[0, 0.82, 0]}>
                <cylinderGeometry args={[0.085, 0.085, 1.66, 10]} />
                <meshStandardMaterial
                  color="#5b6673"
                  roughness={0.34}
                  metalness={0.75}
                  transparent={opacity < 0.99}
                  opacity={opacity}
                />
              </mesh>
            </group>
          ))}
        </group>
      ))}

      {/* UP-STOP WHEELS (green rims, UNDERNEATH front rail, touching y=-0.425 exactly) */}
      {([-1.35, 1.35] as const).map((wx, i) => (
        <group key={`up${i}`} position={[wx, railBottom - 0.52, 0]}>
          <group rotation={[0, 0, rollZ]}>
            <mesh rotation={[Math.PI * 0.5, 0, 0]}>
              <cylinderGeometry args={[0.52, 0.52, 0.32, 22]} />
              <meshStandardMaterial
                color="#20242a"
                emissive="#22e564"
                emissiveIntensity={upHi * 0.35}
                roughness={0.62}
                metalness={0.2}
                transparent={opacity < 0.99}
                opacity={opacity}
              />
            </mesh>
            <mesh rotation={[Math.PI * 0.5, 0, 0]}>
              <cylinderGeometry args={[0.37, 0.37, 0.34, 18]} />
              <meshStandardMaterial
                color="#22e564"
                emissive="#10e052"
                emissiveIntensity={upHi * 1.4}
                roughness={0.26}
                metalness={0.45}
                transparent={opacity < 0.99}
                opacity={opacity}
              />
            </mesh>
            <mesh rotation={[Math.PI * 0.5, 0, 0]}>
              <cylinderGeometry args={[0.15, 0.15, 0.37, 14]} />
              <meshStandardMaterial
                color="#e5eaf0"
                roughness={0.32}
                metalness={0.6}
                transparent={opacity < 0.99}
                opacity={opacity}
              />
            </mesh>
            <mesh>
              <boxGeometry args={[0.62, 0.07, 0.36]} />
              <meshStandardMaterial
                color="#d8ffe3"
                emissive="#22e564"
                emissiveIntensity={upHi * 0.9}
                roughness={0.35}
                transparent={opacity < 0.99}
                opacity={opacity}
              />
            </mesh>
          </group>
          {/* Axle cylinder */}
          <mesh position={[0, 0, -0.22]} rotation={[Math.PI * 0.5, 0, 0]}>
            <cylinderGeometry args={[0.09, 0.09, 1.12, 12]} />
            <meshStandardMaterial
              color="#7b8794"
              roughness={0.32}
              metalness={0.76}
              transparent={opacity < 0.99}
              opacity={opacity}
            />
          </mesh>
        </group>
      ))}

      {/* Educational Force Arrows on Cutaway */}
      <Arrow3D
        pos={[0, 3.25, 0.1]}
        length={1.08}
        color="#ffd426"
        rotZ={Math.PI}
        opacity={weightArrow * opacity}
        shaftR={0.12}
        headR={0.28}
        headH={0.4}
      />
      {/* Inward side arrows at guide wheels */}
      <Arrow3D
        pos={[-1.35, 0, 2.05]}
        length={0.72}
        color="#1ee8ff"
        rotX={-Math.PI * 0.5}
        opacity={guideArrow * opacity}
        shaftR={0.09}
        headR={0.22}
        headH={0.34}
      />
      <Arrow3D
        pos={[1.35, 0, 2.05]}
        length={0.72}
        color="#1ee8ff"
        rotX={-Math.PI * 0.5}
        opacity={guideArrow * opacity}
        shaftR={0.09}
        headR={0.22}
        headH={0.34}
      />
      {/* Upward arrow under up-stop wheel */}
      <Arrow3D
        pos={[0, -2.18, 0.1]}
        length={1.05}
        color="#22e564"
        rotZ={0}
        opacity={upArrow * opacity}
        shaftR={0.11}
        headR={0.26}
        headH={0.38}
      />
    </group>
  );
};

// ---- Dynamic Force Arrows, Speed Streaks & Sparkles ----
const Effects: React.FC<{ f: number }> = ({ f }) => {
  const lead = thetaDegAt(f);
  const leadFr = loopFrame(lead * DEG);

  // Gravity arrow beside lead car at top (f=54..175), strictly straight DOWN.
  const gravOp = envWindow(f, 54, 175, 10, 14);
  const gravLen = 1.4 + 0.16 * Math.sin(f * 0.25);

  // Speed streaks during fast runs (f=179..337 and f=860..1000).
  const speedOp = Math.max(
    envWindow(f, 179, 337, 10, 14),
    envWindow(f, 860, 1000, 12, 16)
  );

  // Inward push arrows (f=309..353): "track pushes it around" -> strictly INWARD.
  const pushOp = envWindow(f, 309, 353, 8, 10);

  // Finale sparkle spheres above loop (f=946..1040).
  const sparkOp = envWindow(f, 946, 1040, 16, 1);

  const sparkles = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => ({
        x: (hash(i * 3 + 1) - 0.5) * 8.2,
        y: 8.1 + hash(i * 3 + 2) * 3.1,
        z: (hash(i * 3 + 3) - 0.5) * 2.2,
        r: 0.08 + hash(i * 5 + 7) * 0.08,
        phase: hash(i * 7 + 11) * Math.PI * 2,
        color: i % 3 === 0 ? "#fff49e" : i % 3 === 1 ? "#ffffff" : "#7ff0ff",
      })),
    []
  );

  return (
    <group>
      {/* Gravity arrow straight DOWN beside lead car at top */}
      {gravOp > 0.01 && (
        <Arrow3D
          pos={[leadFr.p.x + 1.6, 9.3, 0.7]}
          length={gravLen}
          color="#ff3b30"
          rotZ={Math.PI}
          opacity={gravOp}
          shaftR={0.14}
          headR={0.34}
          headH={0.5}
          emissiveIntensity={1.6}
        />
      )}

      {/* White speed streaks trailing behind train along -tangent */}
      {speedOp > 0.01 &&
        Array.from({ length: 9 }, (_, i) => {
          const backDeg = 22 + i * 7.5 + ((f * 1.4 + i * 9) % 14);
          const sf = loopFrame((lead - backDeg) * DEG);
          const offN = 0.25 + (hash(i * 11 + 2) - 0.35) * 1.15;
          const offZ = (hash(i * 13 + 5) - 0.5) * 2.1;
          const len = 0.75 + hash(i * 17 + 9) * 0.9;
          return (
            <mesh
              key={i}
              position={[sf.p.x + sf.nx * offN, sf.p.y + sf.ny * offN, offZ]}
              rotation={[0, 0, sf.angle]}
              userData={{ noShadow: true }}
            >
              <boxGeometry args={[len, 0.055, 0.055]} />
              <meshStandardMaterial
                color="#ffffff"
                emissive="#e8f9ff"
                emissiveIntensity={1.35}
                transparent
                opacity={0.78 * speedOp}
                depthWrite={false}
              />
            </mesh>
          );
        })}

      {/* 3 green inward push arrows ("track pushes it around") */}
      {pushOp > 0.01 &&
        ([-22, 4, 30] as const).map((dOff, i) => {
          const pf = loopFrame((lead + dOff) * DEG);
          const arrowLen = 1.15 + 0.12 * Math.sin(f * 0.3 + i);
          const baseX = pf.p.x + pf.ox * 1.48;
          const baseY = pf.p.y + pf.oy * 1.48;
          const rotZ = Math.atan2(-pf.nx, pf.ny);
          return (
            <Arrow3D
              key={i}
              pos={[baseX, baseY, 0.75]}
              length={arrowLen}
              color="#22e564"
              rotZ={rotZ}
              opacity={pushOp}
              shaftR={0.11}
              headR={0.27}
              headH={0.42}
              emissiveIntensity={1.5}
            />
          );
        })}

      {/* Finale sparkle spheres gently floating above loop */}
      {sparkOp > 0.01 &&
        sparkles.map((sp, i) => {
          const bob = Math.sin(f * 0.09 + sp.phase) * 0.25;
          const sc = 0.65 + 0.45 * Math.sin(f * 0.18 + sp.phase * 1.3);
          return (
            <mesh
              key={i}
              position={[sp.x, sp.y + bob, sp.z]}
              scale={[sc, sc, sc]}
              userData={{ noShadow: true }}
            >
              <sphereGeometry args={[sp.r, 10, 8]} />
              <meshStandardMaterial
                color={sp.color}
                emissive={sp.color}
                emissiveIntensity={1.8}
                transparent
                opacity={0.9 * sparkOp}
                depthWrite={false}
              />
            </mesh>
          );
        })}
    </group>
  );
};

// ---- Bright Amusement Park Environment ----
const TREE_POS: readonly [number, number][] = [
  [-8, -3.5],
  [-6.2, -3.5],
  [6.4, -3.5],
  [8.6, -3.5],
  [-9.5, 4.8],
  [9.2, 4.8],
];

const FENCE_COLORS = ["#e83a1e", "#ffc21c", "#1c8be8", "#ffffff"];

const Environment: React.FC<{ f: number }> = ({ f }) => {
  const fencePosts = useMemo(() => {
    const pts: { x: number; z: number; c: string }[] = [];
    const total = 14;
    for (let i = 0; i < total; i++) {
      const a = (i / total) * Math.PI * 2;
      const x = Math.cos(a) * 8.15;
      const z = Math.sin(a) * 8.15;
      // Leave clean gaps where entry/exit tracks cross plaza edge.
      if (Math.abs(z - 0.7) < 1.8 && x < -4) continue;
      if (Math.abs(z + 0.7) < 1.8 && x > 4) continue;
      pts.push({ x, z, c: FENCE_COLORS[i % FENCE_COLORS.length] });
    }
    return pts;
  }, []);

  const clouds = useMemo(
    () => [
      { x: -8.5, y: 11.4, z: -12, s: 1.05 },
      { x: 0.8, y: 13.0, z: -15, s: 1.2 },
      { x: 8.8, y: 10.6, z: -11.5, s: 0.95 },
      { x: -4.2, y: 12.6, z: -17, s: 0.9 },
    ],
    []
  );

  const cloudDrift = f * 0.004;

  return (
    <group>
      {/* Saturated green ground */}
      <mesh position={[0, -1.1, 0]}>
        <boxGeometry args={[100, 1.0, 100]} />
        <meshStandardMaterial color="#35a852" roughness={0.92} metalness={0.0} />
      </mesh>

      {/* Pale sandy plaza disc under loop */}
      <mesh position={[0, -0.59, 0]}>
        <cylinderGeometry args={[8.4, 8.5, 0.08, 40]} />
        <meshStandardMaterial color="#e8d9a8" roughness={0.88} metalness={0.0} />
      </mesh>

      {/* Low colourful fence posts around plaza */}
      {fencePosts.map((fp, i) => (
        <mesh key={i} position={[fp.x, -0.25, fp.z]}>
          <boxGeometry args={[0.18, 0.62, 0.18]} />
          <meshStandardMaterial color={fp.c} roughness={0.5} />
        </mesh>
      ))}

      {/* Rolling saturated green hills behind loop */}
      <mesh position={[-11, -0.9, -15.5]} scale={[9.5, 4.2, 4.8]}>
        <sphereGeometry args={[1, 22, 14]} />
        <meshStandardMaterial color="#2c9948" roughness={0.92} />
      </mesh>
      <mesh position={[2, -1.0, -18.2]} scale={[12.5, 5.2, 5.6]}>
        <sphereGeometry args={[1, 22, 14]} />
        <meshStandardMaterial color="#39b355" roughness={0.92} />
      </mesh>
      <mesh position={[12.5, -0.9, -15]} scale={[8.8, 4.0, 4.5]}>
        <sphereGeometry args={[1, 22, 14]} />
        <meshStandardMaterial color="#258a3f" roughness={0.92} />
      </mesh>

      {/* Puffy white clouds (clusters of 4 spheres, never discs) */}
      {clouds.map((c, i) => (
        <group
          key={i}
          position={[c.x + cloudDrift * (i % 2 === 0 ? 1 : 0.7), c.y, c.z]}
          scale={[c.s, c.s, c.s]}
        >
          <mesh position={[0, 0, 0]} userData={{ noShadow: true }}>
            <sphereGeometry args={[1.05, 14, 10]} />
            <meshStandardMaterial color="#ffffff" roughness={0.92} />
          </mesh>
          <mesh position={[-1.0, -0.22, 0.08]} userData={{ noShadow: true }}>
            <sphereGeometry args={[0.78, 12, 10]} />
            <meshStandardMaterial color="#f5faff" roughness={0.92} />
          </mesh>
          <mesh position={[1.02, -0.18, -0.06]} userData={{ noShadow: true }}>
            <sphereGeometry args={[0.84, 12, 10]} />
            <meshStandardMaterial color="#f5faff" roughness={0.92} />
          </mesh>
          <mesh position={[0.35, 0.52, -0.1]} userData={{ noShadow: true }}>
            <sphereGeometry args={[0.72, 12, 10]} />
            <meshStandardMaterial color="#ffffff" roughness={0.92} />
          </mesh>
        </group>
      ))}

      {/* Trees framing the park wide (never blocking the loop) */}
      {TREE_POS.map(([tx, tz], i) => {
        const sc = 0.88 + hash(i * 9 + 3) * 0.28;
        return (
          <group key={i} position={[tx, -0.6, tz]} scale={[sc, sc, sc]}>
            <mesh position={[0, 0.8, 0]}>
              <cylinderGeometry args={[0.16, 0.22, 1.6, 10]} />
              <meshStandardMaterial color="#7a4c28" roughness={0.85} />
            </mesh>
            <mesh position={[0, 2.0, 0]}>
              <sphereGeometry args={[0.92, 14, 10]} />
              <meshStandardMaterial color="#27963d" roughness={0.82} />
            </mesh>
            <mesh position={[0.42, 1.68, 0.24]}>
              <sphereGeometry args={[0.62, 12, 10]} />
              <meshStandardMaterial color="#38b84e" roughness={0.82} />
            </mesh>
          </group>
        );
      })}

      {/* Two colourful flag poles flanking the loop */}
      {([-5.6, 5.6] as const).map((fx, i) => (
        <group key={i} position={[fx, -0.6, -1.2]}>
          <mesh position={[0, 2.25, 0]}>
            <cylinderGeometry args={[0.055, 0.07, 4.5, 8]} />
            <meshStandardMaterial color="#eef2f6" roughness={0.4} metalness={0.5} />
          </mesh>
          {(["#e83a1e", "#ffc21c", "#1c8be8"] as const).map((fc, j) => (
            <mesh
              key={j}
              position={[0.32, 4.15 - j * 0.62, 0]}
              rotation={[0, Math.sin(f * 0.12 + j + i * 2) * 0.16, 0.22]}
            >
              <boxGeometry args={[0.58, 0.28, 0.04]} />
              <meshStandardMaterial color={fc} roughness={0.55} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Tiny station platform + red canopy on the left, clear of entry track */}
      <group position={[-8.5, -0.55, 2.6]}>
        <mesh position={[0, 0.28, 0]}>
          <boxGeometry args={[3.4, 0.56, 2.1]} />
          <meshStandardMaterial color="#f2e6c8" roughness={0.78} />
        </mesh>
        <mesh position={[-1.35, 1.35, 0.72]}>
          <cylinderGeometry args={[0.07, 0.07, 1.65, 8]} />
          <meshStandardMaterial color="#46505e" roughness={0.4} metalness={0.6} />
        </mesh>
        <mesh position={[1.35, 1.35, 0.72]}>
          <cylinderGeometry args={[0.07, 0.07, 1.65, 8]} />
          <meshStandardMaterial color="#46505e" roughness={0.4} metalness={0.6} />
        </mesh>
        <mesh position={[0, 2.24, 0]} rotation={[0.14, 0, 0]}>
          <boxGeometry args={[3.75, 0.24, 2.55]} />
          <meshStandardMaterial color="#e03424" roughness={0.42} />
        </mesh>
      </group>

      {/* Sun glow sphere high right */}
      <mesh position={[20, 21, -28]} userData={{ noShadow: true }}>
        <sphereGeometry args={[2.2, 16, 12]} />
        <meshBasicMaterial color="#fff3b8" />
      </mesh>
    </group>
  );
};

// ---- Main World & Shot Builder ----
export const World: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <group>
      <Environment f={f} />
      <Supports />
      <TrackSystem f={f} />
      <Train f={f} />
      <Effects f={f} />
      <BogieCutaway f={f} />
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
            elevation={32}
            azimuth={120}
            zenith="#0a4fc4"
            horizon="#9fe0f5"
            skyBright={1.1}
            env={0.9}
            fog={null}
            center={[0, 3.6, 0]}
            span={46}
            far={160}
            sun={2.6}
          />
          <hemisphereLight args={["#eaf6ff", "#3a8a5a", 1.15]} />
          <directionalLight position={[10, 16, 12]} intensity={1.8} color="#fff7e8" />
          <directionalLight position={[-6, -6, 10]} intensity={0.7} color="#e6f4ff" />
          <pointLight position={[0, 5, 11]} intensity={55} distance={38} color="#fff4df" />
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
