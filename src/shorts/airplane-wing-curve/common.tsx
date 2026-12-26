import * as THREE from "three";
import React, { useMemo } from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { CameraRig, type Ease, type Shot } from "../../kit/Camera";
import type { ShotDef } from "../../kit/Shots";
import { RealStage } from "../../kit/real/Stage";

// Word timing map from 37.1s voice transcription (30 fps)
// Total 123 words, word 0 @ f13, word 122 @ f1100
const WORD_FRAMES: number[] = [
  13, 26, 34, 42, 52, 59, 65, 73, 82, 94, 99, 104, 113, 117, 123, 130, 140, 149, 154, 161, 167, 178, 188,
  208, 219, 226, 230, 238, 249, 263, 268, 277, 287, 299, 313, 325, 332, 337, 343, 352, 361, 373, 382,
  401, 410, 416, 426, 438, 449, 454, 460, 478, 493, 499, 506, 520, 528, 534, 543, 551, 564, 578, 583,
  588, 597, 610, 615, 626, 634, 650, 659, 669, 683, 694, 697, 704, 710, 717, 725, 733, 741, 752, 760,
  766, 782, 791, 806, 814, 833, 838, 844, 851, 857, 866, 873, 880, 884, 889, 892, 900, 912, 931, 936,
  941, 946, 951, 958, 969, 981, 988, 1000, 1008, 1014, 1021, 1027, 1043, 1057, 1070, 1075, 1082, 1087,
  1091, 1100,
];

export const w = (n: number) => WORD_FRAMES[n] ?? (n < WORD_FRAMES.length ? WORD_FRAMES[n] : 1100);
export const END = 1145; // ~38.1s: word 122 ends + 1.2s payoff

export type V3 = [number, number, number];
export type Cam = { from: Shot; to: Shot; ease: Ease };
export const move = (from: Shot, to: Shot, ease: Ease = "inOut"): Cam => ({ from, to, ease });
export const sh = (pos: V3, look: V3, fov = 42): Shot => ({ pos, look, fov });

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const lerp = (f: number, a: number, b: number, v0 = 0, v1 = 1) => interpolate(f, [a, b], [v0, v1], clamp);
const smooth = (t: number) => t * t * (3 - 2 * t);
const elerp = (f: number, a: number, b: number, v0: number, v1: number) => v0 + (v1 - v0) * smooth(lerp(f, a, b, 0, 1));

const SUN = { elevation: 38, azimuth: -35 };

export const Canvas: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { width, height } = useVideoConfig();
  return (
    <AbsoluteFill style={{ background: "#061226" }}>
      <ThreeCanvas width={width} height={height} dpr={1}>
        {children}
      </ThreeCanvas>
    </AbsoluteFill>
  );
};

// Asymmetric cambered airfoil profile: curved top, flat bottom
function getAirfoilPoints(chord = 3.2, steps = 36): { top: [number, number][]; bot: [number, number][] } {
  const top: [number, number][] = [];
  const bot: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps; // 0 (lead) to 1 (trail)
    const z = (t - 0.32) * chord;
    const yTop = 0.44 * Math.sin(Math.pow(t, 0.65) * Math.PI);
    const yBot = t < 0.15 ? -0.05 * Math.sin((t / 0.15) * Math.PI) : 0.004 * (1 - t);
    top.push([z, yTop]);
    bot.push([z, yBot]);
  }
  return { top, bot };
}

function makeAirfoilShape(chord = 3.2): THREE.Shape {
  const shape = new THREE.Shape();
  const { top, bot } = getAirfoilPoints(chord, 40);
  shape.moveTo(top[top.length - 1][0], top[top.length - 1][1]);
  for (let i = top.length - 2; i >= 0; i--) {
    shape.lineTo(top[i][0], top[i][1]);
  }
  shape.lineTo(bot[0][0] - 0.04, (top[0][1] + bot[0][1]) * 0.5);
  for (let i = 0; i < bot.length; i++) {
    shape.lineTo(bot[i][0], bot[i][1]);
  }
  shape.closePath();
  return shape;
}

// Procedurally lofted 3D tapered & swept wing geometry
function createWingGeometry(isRight: boolean): THREE.BufferGeometry {
  const geom = new THREE.BufferGeometry();
  const span = 10.5;
  const nSpan = 28;
  const nAirfoil = 32;
  const { top, bot } = getAirfoilPoints(1.0, nAirfoil);

  const perimeter: [number, number][] = [];
  for (let i = top.length - 1; i >= 0; i--) perimeter.push(top[i]);
  for (let i = 1; i < bot.length - 1; i++) perimeter.push(bot[i]);
  const nPerim = perimeter.length;

  const positions: number[] = [];
  const uvs: number[] = [];

  for (let j = 0; j <= nSpan; j++) {
    const u = j / nSpan;
    const xLoc = (isRight ? 1 : -1) * (1.35 + u * span);
    const chord = 3.8 * (1 - u) + 1.5 * u;
    const zSweep = u * 2.3;
    const yDih = u * 0.48;

    for (let k = 0; k < nPerim; k++) {
      const [z2d, y2d] = perimeter[k];
      positions.push(xLoc, yDih + y2d * chord, zSweep + z2d * chord);
      uvs.push(u, k / nPerim);
    }
  }

  const indices: number[] = [];
  for (let j = 0; j < nSpan; j++) {
    for (let k = 0; k < nPerim; k++) {
      const kNext = (k + 1) % nPerim;
      const p00 = j * nPerim + k;
      const p10 = (j + 1) * nPerim + k;
      const p01 = j * nPerim + kNext;
      const p11 = (j + 1) * nPerim + kNext;

      if (isRight) {
        indices.push(p00, p11, p10);
        indices.push(p00, p01, p11);
      } else {
        indices.push(p00, p10, p11);
        indices.push(p00, p11, p01);
      }
    }
  }

  geom.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

// 3D Arrow helper for lift, pressure, downwash forces
const Arrow3D: React.FC<{
  start: V3;
  dir: V3;
  length: number;
  radius?: number;
  color: string;
  opacity?: number;
}> = ({ start, dir, length, radius = 0.06, color, opacity = 1 }) => {
  const dirVec = useMemo(() => new THREE.Vector3(...dir).normalize(), [dir]);
  const quat = useMemo(() => {
    const q = new THREE.Quaternion();
    q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirVec);
    return q;
  }, [dirVec]);

  const headLen = Math.min(0.55, length * 0.38);
  const bodyLen = Math.max(0.08, length - headLen);

  return (
    <group position={start} quaternion={quat}>
      <mesh position={[0, bodyLen * 0.5, 0]}>
        <cylinderGeometry args={[radius, radius, bodyLen, 14]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.65} transparent opacity={opacity} />
      </mesh>
      <mesh position={[0, bodyLen + headLen * 0.5, 0]}>
        <coneGeometry args={[radius * 2.6, headLen, 16]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.85} transparent opacity={opacity} />
      </mesh>
    </group>
  );
};

// Procedural multi-sphere puffy clouds positioned far below the aircraft
type PuffDef = { offset: V3; radius: number };
type CloudCluster = { pos: V3; scale: number; puffs: PuffDef[] };

const CloudLayer: React.FC<{ speed?: number }> = ({ speed = 1 }) => {
  const f = useCurrentFrame();
  const clouds = useMemo(() => {
    const list: CloudCluster[] = [];
    const seeds = [3, 11, 17, 23, 31, 41, 53, 61, 71, 83, 97, 107, 113, 127, 137, 149];
    for (let i = 0; i < seeds.length; i++) {
      const s = seeds[i];
      const x = ((s * 41) % 240) - 120;
      const z = ((s * 67) % 260) - 130;
      const y = -30 - ((s * 7) % 6);
      const scale = (3.6 + (s % 4) * 0.8) * 0.65;

      const puffs: PuffDef[] = [];
      const numPuffs = 6 + (s % 3); // 6 to 8 overlapping spheres
      for (let k = 0; k < numPuffs; k++) {
        const ps = s * 13 + k * 17;
        const px = (((ps * 19) % 30) - 15) * 0.18;
        const py = (((ps * 23) % 18) * 0.08) - 0.15;
        const pz = (((ps * 29) % 24) - 12) * 0.15;
        const pr = 1.15 + ((ps * 31) % 15) * 0.09;
        puffs.push({ offset: [px, py, pz], radius: pr });
      }
      list.push({ pos: [x, y, z], scale, puffs });
    }
    return list;
  }, []);

  const drift = (f * 0.035 * speed) % 260;

  return (
    <group>
      {clouds.map((c, i) => {
        const z = ((c.pos[2] + drift + 130) % 260) - 130;
        return (
          <group key={i} position={[c.pos[0], c.pos[1], z]} scale={c.scale}>
            {c.puffs.map((p, pk) => (
              <mesh key={pk} position={p.offset}>
                <sphereGeometry args={[p.radius, 14, 10]} />
                <meshStandardMaterial
                  color="#eef4fb"
                  roughness={1.0}
                  metalness={0.0}
                  transparent
                  opacity={0.85}
                />
              </mesh>
            ))}
          </group>
        );
      })}
    </group>
  );
};

// Cabin window interior visible during shot 1 (passenger view)
const CabinWindow: React.FC<{ opacity: number }> = ({ opacity }) => {
  if (opacity <= 0.01) return null;
  return (
    <group position={[0.78, 0.38, -1.5]} rotation={[0, -Math.PI / 2, 0]}>
      <mesh position={[0, 0, -0.05]}>
        <boxGeometry args={[2.4, 2.8, 0.08]} />
        <meshStandardMaterial color="#d8dede" roughness={0.7} transparent opacity={opacity} />
      </mesh>
      <mesh position={[0, 0, 0.01]}>
        <torusGeometry args={[0.48, 0.12, 16, 32]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.3} metalness={0.1} transparent opacity={opacity} />
      </mesh>
      <mesh position={[0, 0, 0.02]}>
        <circleGeometry args={[0.42, 28]} />
        <meshPhysicalMaterial
          color="#a5f3fc"
          transparent
          opacity={opacity * 0.35}
          roughness={0.05}
          transmission={0.8}
          thickness={0.05}
        />
      </mesh>
      <mesh position={[0.45, -0.65, 0.25]}>
        <boxGeometry args={[0.2, 0.1, 0.6]} />
        <meshStandardMaterial color="#1e293b" roughness={0.8} transparent opacity={opacity} />
      </mesh>
    </group>
  );
};

// Animated aerodynamic streamlines flowing around the wing
const AirflowLines: React.FC<{
  active: number;
  tiltAngle: number;
  fastSpeed: boolean;
}> = ({ active, tiltAngle, fastSpeed }) => {
  const f = useCurrentFrame();

  const count = 18;
  const lines = useMemo(() => {
    const list: { isTop: boolean; xOff: number; yBase: number; phase: number }[] = [];
    for (let i = 0; i < count; i++) {
      const isTop = i < count * 0.65;
      const xOff = 2.4 + (i % 6) * 0.75;
      const yBase = isTop ? 0.35 + (i % 4) * 0.24 : -0.18 - (i % 3) * 0.22;
      list.push({ isTop, xOff, yBase, phase: (i * 0.37) % 1 });
    }
    return list;
  }, []);

  if (active <= 0.01) return null;

  const speedMult = fastSpeed ? 1.95 : 1.0;

  return (
    <group>
      {lines.map((l, i) => {
        const speed = l.isTop ? 0.085 * speedMult : 0.04;
        const offset = ((f * speed + l.phase) % 1) * 9.5 - 4.8;
        const z = offset;
        let y = l.yBase;
        if (l.isTop) {
          if (z >= -1.2 && z <= 1.8) {
            const t = (z + 1.2) / 3.0;
            y += 0.52 * Math.sin(t * Math.PI);
          }
          if (z > 1.8) {
            y -= Math.tan(tiltAngle) * (z - 1.8) * 1.5;
          }
        } else {
          if (z > 1.8) {
            y -= Math.tan(tiltAngle) * (z - 1.8) * 1.2;
          }
        }

        const color = l.isTop ? (fastSpeed ? "#00f2fe" : "#38bdf8") : "#f59e0b";
        const len = l.isTop && fastSpeed ? 1.45 : 0.95;

        return (
          <group key={i} position={[l.xOff, y, z]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.024, 0.016, len, 8]} />
              <meshStandardMaterial
                color={color}
                emissive={color}
                emissiveIntensity={l.isTop ? 0.95 : 0.55}
                transparent
                opacity={active * (l.isTop ? 0.92 : 0.72)}
              />
            </mesh>
            <mesh position={[0, 0, len * 0.45]}>
              <sphereGeometry args={[0.048, 8, 8]} />
              <meshStandardMaterial
                color="#ffffff"
                emissive={color}
                emissiveIntensity={1.3}
                transparent
                opacity={active * 0.95}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

export const World: React.FC = () => {
  const f = useCurrentFrame();

  const wingTilt = elerp(f, w(65), w(71), 0, 0.12);
  const planeClimb = elerp(f, w(88), w(101), 0, 3.2);
  const sliceReveal = elerp(f, w(8), w(15), 0, 1);
  const curveHighlight = elerp(f, w(16), w(24), 0, 1);
  const flatHighlight = elerp(f, w(19), w(25), 0, 1);
  const airFlowActive = elerp(f, w(29), w(35), 0, 1);
  const fasterAir = f >= w(38);
  const lowPressureGlow = elerp(f, w(43), w(49), 0, 1);
  const highPressureGlow = elerp(f, w(51), w(59), 0, 1);
  const downwashArrows = elerp(f, w(68), w(75), 0, 1);
  const liftArrows = elerp(f, w(75), w(82), 0, 1);
  const liftBeatsWeight = elerp(f, w(88), w(96), 0, 1);
  const heroAura = elerp(f, w(108), w(116), 0, 1);
  const cabinOpacity = elerp(f, 0, w(8), 1, 0);

  // Smooth Lathe profile for true airliner fuselage (nose at -Z, tail at +Z)
  const fuselagePoints = useMemo(() => {
    const pts: THREE.Vector2[] = [];
    pts.push(new THREE.Vector2(0.02, -7.5));
    pts.push(new THREE.Vector2(0.35, -7.3));
    pts.push(new THREE.Vector2(0.85, -6.8));
    pts.push(new THREE.Vector2(1.28, -5.8));
    pts.push(new THREE.Vector2(1.36, -4.5));
    pts.push(new THREE.Vector2(1.36, 4.0));
    pts.push(new THREE.Vector2(1.18, 6.2));
    pts.push(new THREE.Vector2(0.75, 7.8));
    pts.push(new THREE.Vector2(0.25, 8.8));
    pts.push(new THREE.Vector2(0.02, 9.2));
    return pts;
  }, []);

  const rightWingGeom = useMemo(() => createWingGeometry(true), []);
  const leftWingGeom = useMemo(() => createWingGeometry(false), []);
  const sliceShape = useMemo(() => makeAirfoilShape(3.04), []);

  const windows = useMemo(() => {
    const list: number[] = [];
    for (let z = -4.5; z <= 3.5; z += 0.58) {
      list.push(z);
    }
    return list;
  }, []);

  return (
    <group position={[0, planeClimb, 0]}>
      <CloudLayer speed={fasterAir ? 1.8 : 1.0} />
      <CabinWindow opacity={cabinOpacity} />

      {/* FULL AIRPLANE MODEL */}
      <group rotation={[-wingTilt, 0, 0]}>
        {/* Fuselage via LatheGeometry (semi-realistic clearcoated physical material) */}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <latheGeometry args={[fuselagePoints, 36]} />
          <meshPhysicalMaterial
            color="#f8fafc"
            roughness={0.28}
            metalness={0.05}
            clearcoat={0.3}
            clearcoatRoughness={0.2}
          />
        </mesh>

        {/* Cockpit Windshield Wraparound Band */}
        <mesh position={[0, 0.72, -6.3]} rotation={[0.45, 0, 0]}>
          <boxGeometry args={[1.42, 0.44, 0.75]} />
          <meshStandardMaterial color="#090d16" roughness={0.08} metalness={0.9} />
        </mesh>

        {/* Blue Belly Cheatline Accent */}
        <mesh position={[0, -0.35, -0.2]}>
          <boxGeometry args={[2.74, 0.22, 9.5]} />
          <meshStandardMaterial color="#0284c7" roughness={0.3} metalness={0.2} />
        </mesh>

        {/* Rows of Cabin Windows */}
        {windows.map((zPos, idx) => (
          <React.Fragment key={idx}>
            <mesh position={[1.35, 0.38, zPos]}>
              <boxGeometry args={[0.06, 0.22, 0.16]} />
              <meshStandardMaterial color="#0f172a" roughness={0.1} metalness={0.9} />
            </mesh>
            <mesh position={[-1.35, 0.38, zPos]}>
              <boxGeometry args={[0.06, 0.22, 0.16]} />
              <meshStandardMaterial color="#0f172a" roughness={0.1} metalness={0.9} />
            </mesh>
          </React.Fragment>
        ))}

        {/* Vertical Stabilizer Tail Fin (Deep Blue with Vivid Orange Tip) */}
        <group position={[0, 2.8, 7.8]} rotation={[0.42, 0, 0]}>
          <mesh position={[0, 0, 0]}>
            <boxGeometry args={[0.18, 3.4, 2.4]} />
            <meshStandardMaterial color="#0284c7" roughness={0.25} metalness={0.15} />
          </mesh>
          <mesh position={[0, 1.6, 0]}>
            <boxGeometry args={[0.19, 0.5, 2.1]} />
            <meshStandardMaterial color="#f97316" roughness={0.25} metalness={0.15} />
          </mesh>
        </group>

        {/* Swept Horizontal Stabilizers */}
        <mesh position={[0, 0.65, 8.8]} rotation={[0, 0, 0]}>
          <boxGeometry args={[7.2, 0.14, 1.4]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.3} metalness={0.15} />
        </mesh>

        {/* RIGHT WING (Vivid Orange Subject Wing with soft underside self-emissive so it never goes black) */}
        <group>
          <mesh geometry={rightWingGeom}>
            <meshStandardMaterial
              color="#fb7c1e"
              emissive="#7c2d12"
              emissiveIntensity={0.18}
              roughness={0.32}
              metalness={0.1}
              side={THREE.DoubleSide}
            />
          </mesh>
          {/* Right Winglet */}
          <mesh position={[11.85, 0.62, 2.3]} rotation={[0, 0, -0.42]}>
            <boxGeometry args={[0.1, 1.4, 1.2]} />
            <meshStandardMaterial color="#0284c7" roughness={0.25} metalness={0.15} />
          </mesh>
        </group>

        {/* LEFT WING (Steel Blue/Grey Wing) */}
        <group>
          <mesh geometry={leftWingGeom}>
            <meshStandardMaterial
              color="#64748b"
              roughness={0.35}
              metalness={0.15}
              side={THREE.DoubleSide}
            />
          </mesh>
          {/* Left Winglet */}
          <mesh position={[-11.85, 0.62, 2.3]} rotation={[0, 0, 0.42]}>
            <boxGeometry args={[0.1, 1.4, 1.2]} />
            <meshStandardMaterial color="#f97316" roughness={0.25} metalness={0.15} />
          </mesh>
        </group>

        {/* TWIN UNDER-WING TURBOFAN ENGINES */}
        {[-4.2, 4.2].map((xPos, idx) => (
          <group key={idx} position={[xPos, -0.95, -0.1]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.66, 0.6, 2.8, 32]} />
              <meshStandardMaterial color="#cbd5e1" roughness={0.2} metalness={0.6} />
            </mesh>
            <mesh position={[0, 0, -1.39]}>
              <circleGeometry args={[0.62, 32]} />
              <meshStandardMaterial color="#090d16" roughness={0.1} metalness={0.9} />
            </mesh>
            <mesh position={[0, 0, -1.35]}>
              <coneGeometry args={[0.24, 0.55, 20]} />
              <meshStandardMaterial color="#f1f5f9" roughness={0.15} metalness={0.8} />
            </mesh>
            <mesh position={[0, 0.58, 0.2]}>
              <boxGeometry args={[0.16, 0.68, 1.6]} />
              <meshStandardMaterial color="#475569" roughness={0.3} metalness={0.3} />
            </mesh>
          </group>
        ))}

        {/* AIRFOIL SLICE EXPOSURE SECTION (Right wing at x = 3.8) */}
        {sliceReveal > 0.01 && (
          <group position={[3.8, 0.115, 0.56]} rotation={[0, Math.PI / 2, 0]}>
            <mesh position={[0, 0, 0]}>
              <extrudeGeometry args={[sliceShape, { depth: 0.22, bevelEnabled: false }]} />
              <meshStandardMaterial
                color="#f59e0b"
                emissive="#fbbf24"
                emissiveIntensity={0.85 * sliceReveal}
                roughness={0.2}
                metalness={0.2}
              />
            </mesh>
            <mesh position={[0, 0, 0.23]}>
              <extrudeGeometry args={[sliceShape, { depth: 0.04, bevelEnabled: false }]} />
              <meshStandardMaterial color="#090d16" roughness={0.1} metalness={0.9} />
            </mesh>

            {/* CURVED TOP HIGHLIGHT RIBBON */}
            {curveHighlight > 0.01 && (
              <mesh position={[0, 0.04, 0.12]}>
                <torusGeometry args={[1.5, 0.045, 12, 32, Math.PI * 0.58]} />
                <meshStandardMaterial
                  color="#00f2fe"
                  emissive="#00f2fe"
                  emissiveIntensity={1.4 * curveHighlight}
                  transparent
                  opacity={curveHighlight}
                />
              </mesh>
            )}

            {/* FLAT BOTTOM STRAIGHT REFERENCE LINE */}
            {flatHighlight > 0.01 && (
              <mesh position={[0.2, -0.04, 0.12]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.04, 0.04, 2.5, 8]} />
                <meshStandardMaterial
                  color="#fbbf24"
                  emissive="#fbbf24"
                  emissiveIntensity={1.3 * flatHighlight}
                  transparent
                  opacity={flatHighlight}
                />
              </mesh>
            )}
          </group>
        )}

        {/* LOW PRESSURE SUCTION ZONE (Cyan zone & upward suction arrows) */}
        {lowPressureGlow > 0.01 && (
          <group position={[3.8, 0.72, 0.2]}>
            <mesh>
              <boxGeometry args={[3.2, 0.7, 2.6]} />
              <meshStandardMaterial
                color="#00f2fe"
                emissive="#00f2fe"
                emissiveIntensity={0.65 * lowPressureGlow}
                transparent
                opacity={0.4 * lowPressureGlow}
                roughness={0.9}
              />
            </mesh>
            {[-1.0, 0, 1.0].map((dx, i) => (
              <Arrow3D
                key={i}
                start={[dx, 0.3, 0]}
                dir={[0, 1, 0]}
                length={0.8}
                radius={0.04}
                color="#00f2fe"
                opacity={lowPressureGlow}
              />
            ))}
          </group>
        )}

        {/* HIGH PRESSURE ZONE (Warm orange zone & upward pushing arrows) */}
        {highPressureGlow > 0.01 && (
          <group position={[3.8, -0.72, 0.4]}>
            <mesh>
              <boxGeometry args={[3.2, 0.5, 2.6]} />
              <meshStandardMaterial
                color="#f97316"
                emissive="#f97316"
                emissiveIntensity={0.55 * highPressureGlow}
                transparent
                opacity={0.35 * highPressureGlow}
                roughness={0.9}
              />
            </mesh>
            {[-1.0, -0.3, 0.4, 1.1].map((dx, i) => (
              <Arrow3D
                key={i}
                start={[dx, -0.3, 0]}
                dir={[0, 1, 0]}
                length={0.85}
                radius={0.045}
                color="#f97316"
                opacity={highPressureGlow}
              />
            ))}
          </group>
        )}

        {/* DOWNWASH ARROWS */}
        {downwashArrows > 0.01 && (
          <group position={[3.8, -0.35, 2.5]}>
            {[-0.8, 0, 0.8].map((dx, i) => (
              <Arrow3D
                key={i}
                start={[dx, 0.2, 0]}
                dir={[0, -0.7, 0.7]}
                length={1.25}
                radius={0.05}
                color="#ea580c"
                opacity={downwashArrows}
              />
            ))}
          </group>
        )}

        {/* NEWTON LIFT ARROWS */}
        {liftArrows > 0.01 && (
          <group position={[3.8, 0.45, 0.2]}>
            <Arrow3D
              start={[0, 0.1, 0]}
              dir={[0, 1, 0]}
              length={1.75}
              radius={0.075}
              color="#22c55e"
              opacity={liftArrows}
            />
          </group>
        )}

        {/* LIFT > WEIGHT FORCE VECTORS */}
        {liftBeatsWeight > 0.01 && (
          <group position={[0, 0.2, 0]}>
            <Arrow3D
              start={[0, 1.5, 0]}
              dir={[0, 1, 0]}
              length={2.8 * liftBeatsWeight}
              radius={0.095}
              color="#22c55e"
              opacity={liftBeatsWeight}
            />
            <Arrow3D
              start={[0, -1.3, 0]}
              dir={[0, -1, 0]}
              length={1.5}
              radius={0.07}
              color="#ef4444"
              opacity={liftBeatsWeight * 0.9}
            />
          </group>
        )}

        {/* HERO AURA ENERGY CRADLE */}
        {heroAura > 0.01 && (
          <group position={[0, -0.2, 0]}>
            <mesh position={[0, -0.4, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[12.0, 10.0, 3.4, 32, 1, true, 0, Math.PI]} />
              <meshStandardMaterial
                color="#00f2fe"
                emissive="#00f2fe"
                emissiveIntensity={1.2 * heroAura}
                transparent
                opacity={0.36 * heroAura}
                side={THREE.DoubleSide}
              />
            </mesh>
            {[-8, -4, 0, 4, 8].map((xp, idx) => (
              <mesh key={idx} position={[xp, -0.5, 0.2]} rotation={[0, 0, Math.PI / 2]}>
                <torusGeometry args={[0.95, 0.035, 8, 24, Math.PI]} />
                <meshStandardMaterial
                  color="#ffffff"
                  emissive="#00f2fe"
                  emissiveIntensity={1.5}
                  transparent
                  opacity={0.6 * heroAura}
                />
              </mesh>
            ))}
          </group>
        )}

        {/* STREAMLINES */}
        <AirflowLines active={airFlowActive} tiltAngle={wingTilt} fastSpeed={fasterAir} />
      </group>
    </group>
  );
};

export const S = (
  n: number,
  next: number | null,
  cam: Cam,
  over?: React.ReactNode,
  punches?: number[],
  center: V3 = [0, 0, 0],
  span = 45,
): ShotDef => {
  const start = n === 0 ? 0 : w(n);
  const end = next === null ? END : w(next);
  return {
    start,
    render: () => (
      <>
        <Canvas>
          <RealStage
            {...SUN}
            zenith="#092552"
            horizon="#2b7fff"
            skyBright={1.7}
            env={1.05}
            fog={["#1d4ed8", 90, 420]}
            center={center}
            span={span}
            far={1400}
          />
          <hemisphereLight args={["#93c5fd", "#fdba74", 0.9]} />
          <directionalLight position={[10, -14, -10]} intensity={0.7} />
          <CameraRig {...cam} start={Math.max(0, start - 6)} end={end} punches={punches} />
          <World />
        </Canvas>
        {over}
      </>
    ),
  };
};