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

// High-altitude crisp daylight: sun elevated from right-front to light wing curvature
const SUN = { elevation: 38, azimuth: -35 };

export const Canvas: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { width, height } = useVideoConfig();
  return (
    <AbsoluteFill style={{ background: "#6ba3d6" }}>
      <ThreeCanvas width={width} height={height} dpr={1}>
        {children}
      </ThreeCanvas>
    </AbsoluteFill>
  );
};

// Generates an asymmetric cambered airfoil profile: curved top, almost flat bottom
function getAirfoilPoints(chord = 3.2, steps = 36): { top: [number, number][]; bot: [number, number][] } {
  const top: [number, number][] = [];
  const bot: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps; // 0 (lead) to 1 (trail)
    const z = (t - 0.32) * chord; // centered near quarter-chord
    // Upper camber: pronounced aerodynamic curve peaking at 30% chord
    const yTop = 0.44 * Math.sin(Math.pow(t, 0.65) * Math.PI);
    // Lower surface: slight leading roundness, virtually straight/flat for 80% chord
    const yBot = t < 0.15 ? -0.05 * Math.sin((t / 0.15) * Math.PI) : 0.004 * (1 - t);
    top.push([z, yTop]);
    bot.push([z, yBot]);
  }
  return { top, bot };
}

function makeAirfoilShape(chord = 3.2): THREE.Shape {
  const shape = new THREE.Shape();
  const { top, bot } = getAirfoilPoints(chord, 40);
  // Start at trailing edge
  shape.moveTo(top[top.length - 1][0], top[top.length - 1][1]);
  // Curve along top towards leading edge
  for (let i = top.length - 2; i >= 0; i--) {
    shape.lineTo(top[i][0], top[i][1]);
  }
  // Nose rounding
  shape.lineTo(bot[0][0] - 0.04, (top[0][1] + bot[0][1]) * 0.5);
  // Flat bottom back to trailing edge
  for (let i = 0; i < bot.length; i++) {
    shape.lineTo(bot[i][0], bot[i][1]);
  }
  shape.closePath();
  return shape;
}

// 3D Arrow helper for lift, pressure, downwash forces
const Arrow3D: React.FC<{
  start: V3;
  dir: V3;
  length: number;
  radius?: number;
  color: string;
  opacity?: number;
}> = ({ start, dir, length, radius = 0.05, color, opacity = 1 }) => {
  const dirVec = useMemo(() => new THREE.Vector3(...dir).normalize(), [dir]);
  const quat = useMemo(() => {
    const q = new THREE.Quaternion();
    q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirVec);
    return q;
  }, [dirVec]);

  const headLen = Math.min(0.45, length * 0.35);
  const bodyLen = Math.max(0.05, length - headLen);

  return (
    <group position={start} quaternion={quat}>
      {/* Shaft */}
      <mesh position={[0, bodyLen * 0.5, 0]}>
        <cylinderGeometry args={[radius, radius, bodyLen, 12]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.6} transparent opacity={opacity} />
      </mesh>
      {/* Arrowhead */}
      <mesh position={[0, bodyLen + headLen * 0.5, 0]}>
        <coneGeometry args={[radius * 2.5, headLen, 14]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.8} transparent opacity={opacity} />
      </mesh>
    </group>
  );
};

// Procedural high-altitude drifting clouds
const CloudLayer: React.FC<{ speed?: number }> = ({ speed = 1 }) => {
  const f = useCurrentFrame();
  const clouds = useMemo(() => {
    const list: { pos: V3; scale: V3 }[] = [];
    const seeds = [2, 7, 13, 19, 29, 37, 43, 51, 67, 79, 89, 97];
    for (let i = 0; i < seeds.length; i++) {
      const s = seeds[i];
      const x = ((s * 37) % 80) - 40;
      const z = ((s * 73) % 90) - 45;
      const y = -8 - ((s * 11) % 5);
      const sx = 6 + (s % 6);
      const sy = 1.4 + (s % 3) * 0.4;
      const sz = 5 + (s % 5);
      list.push({ pos: [x, y, z], scale: [sx, sy, sz] });
    }
    return list;
  }, []);

  const drift = (f * 0.04 * speed) % 80;

  return (
    <group>
      {clouds.map((c, i) => {
        const z = ((c.pos[2] + drift + 45) % 90) - 45;
        return (
          <mesh key={i} position={[c.pos[0], c.pos[1], z]} scale={c.scale}>
            <sphereGeometry args={[1, 16, 12]} />
            <meshStandardMaterial
              color="#ffffff"
              roughness={0.95}
              metalness={0.0}
              transparent
              opacity={0.82}
            />
          </mesh>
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
      {/* Interior beige wall */}
      <mesh position={[0, 0, -0.05]}>
        <boxGeometry args={[2.4, 2.8, 0.08]} />
        <meshStandardMaterial color="#d8dede" roughness={0.7} transparent opacity={opacity} />
      </mesh>
      {/* Window bevel oval bezel */}
      <mesh position={[0, 0, 0.01]} rotation={[0, 0, 0]}>
        <torusGeometry args={[0.48, 0.12, 16, 32]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.3} metalness={0.1} transparent opacity={opacity} />
      </mesh>
      {/* Window inner glass pane */}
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
      {/* Seat armrest hint */}
      <mesh position={[0.45, -0.65, 0.25]}>
        <boxGeometry args={[0.2, 0.1, 0.6]} />
        <meshStandardMaterial color="#1e293b" roughness={0.8} transparent opacity={opacity} />
      </mesh>
    </group>
  );
};

// Animated aerodynamic streamlines flowing around the wing
// Animated aerodynamic streamlines flowing around the wing
const AirflowLines: React.FC<{
  active: number; // 0 to 1
  tiltAngle: number;
  fastSpeed: boolean;
}> = ({ active, tiltAngle, fastSpeed }) => {
  const f = useCurrentFrame();

  const count = 16;
  // Streamline paths over top and underneath
  const lines = useMemo(() => {
    const list: { isTop: boolean; xOff: number; yBase: number; phase: number }[] = [];
    for (let i = 0; i < count; i++) {
      const isTop = i < count * 0.65;
      const xOff = 2.0 + (i % 6) * 0.7;
      const yBase = isTop ? 0.35 + (i % 4) * 0.22 : -0.15 - (i % 3) * 0.2;
      list.push({ isTop, xOff, yBase, phase: (i * 0.37) % 1 });
    }
    return list;
  }, []);

  if (active <= 0.01) return null;

  const speedMult = fastSpeed ? 1.9 : 1.0;

  return (
    <group>
      {lines.map((l, i) => {
        // Upper flow rushes faster than lower flow
        const speed = l.isTop ? 0.08 * speedMult : 0.038;
        const offset = ((f * speed + l.phase) % 1) * 9 - 4.5;
        const z = offset;
        // Follow contour
        let y = l.yBase;
        if (l.isTop) {
          if (z >= -1.2 && z <= 1.8) {
            const t = (z + 1.2) / 3.0;
            y += 0.5 * Math.sin(t * Math.PI);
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
        const len = l.isTop && fastSpeed ? 1.4 : 0.9;

        return (
          <group key={i} position={[l.xOff, y, z]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.022, 0.015, len, 8]} />
              <meshStandardMaterial
                color={color}
                emissive={color}
                emissiveIntensity={l.isTop ? 0.9 : 0.5}
                transparent
                opacity={active * (l.isTop ? 0.9 : 0.7)}
              />
            </mesh>
            {/* Speed dot */}
            <mesh position={[0, 0, len * 0.45]}>
              <sphereGeometry args={[0.045, 8, 8]} />
              <meshStandardMaterial
                color="#ffffff"
                emissive={color}
                emissiveIntensity={1.2}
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

  // Dynamic animations driven deterministically by word timeline
  const wingTilt = elerp(f, w(65), w(71), 0, 0.12); // ~6.8 degrees pitch-up downwash tilt
  const planeClimb = elerp(f, w(88), w(101), 0, 3.2); // Lift beats weight plane rises
  const sliceReveal = elerp(f, w(8), w(15), 0, 1); // Laser cutaway slice pops out
  const curveHighlight = elerp(f, w(16), w(24), 0, 1); // Top curve glow highlight
  const flatHighlight = elerp(f, w(19), w(25), 0, 1); // Flat bottom comparison line
  const airFlowActive = elerp(f, w(29), w(35), 0, 1); // Streamlines activate
  const fasterAir = f >= w(38); // Streamlines accelerate
  const lowPressureGlow = elerp(f, w(43), w(49), 0, 1); // Blue suction zone above
  const highPressureGlow = elerp(f, w(51), w(59), 0, 1); // Orange pressure below
  const downwashArrows = elerp(f, w(68), w(75), 0, 1); // Downward air force
  const liftArrows = elerp(f, w(75), w(82), 0, 1); // Newton reaction upward lift
  const liftBeatsWeight = elerp(f, w(88), w(96), 0, 1); // Lift vector > Weight vector
  const heroAura = elerp(f, w(108), w(116), 0, 1); // Invisible giant hand aura
  const cabinOpacity = elerp(f, 0, w(8), 1, 0); // Passenger view fades after shot 1

  // Extruded wing shapes
  const wingShape = useMemo(() => makeAirfoilShape(3.4), []);

  return (
    <group position={[0, planeClimb, 0]}>
      {/* High-altitude drifting clouds below aircraft */}
      <CloudLayer speed={fasterAir ? 1.8 : 1.0} />

      {/* Passenger Cabin Window (shot 1 foreground) */}
      <CabinWindow opacity={cabinOpacity} />

      {/* MAIN AIRPLANE MODEL */}
      <group rotation={[-wingTilt, 0, 0]}>
        {/* Fuselage Cylinder */}
        <mesh position={[0, 0.1, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[1.35, 1.35, 13, 32]} />
          <meshStandardMaterial color="#f1f5f9" roughness={0.22} metalness={0.12} />
        </mesh>

        {/* Nose Dome */}
        <mesh position={[0, 0.1, -6.5]} rotation={[0, 0, 0]}>
          <sphereGeometry args={[1.34, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
          <meshStandardMaterial color="#f1f5f9" roughness={0.22} metalness={0.12} />
        </mesh>
        <mesh position={[0, 0.1, -7.4]}>
          <coneGeometry args={[1.1, 1.8, 32]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.2} metalness={0.15} />
        </mesh>

        {/* Cockpit Windshield Visor */}
        <mesh position={[0, 0.72, -6.6]} rotation={[0.42, 0, 0]}>
          <boxGeometry args={[1.4, 0.45, 0.6]} />
          <meshStandardMaterial color="#090d16" roughness={0.08} metalness={0.85} />
        </mesh>

        {/* Tail Cone */}
        <mesh position={[0, 0.35, 8.2]} rotation={[-Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[1.35, 0.3, 4.0, 32]} />
          <meshStandardMaterial color="#f1f5f9" roughness={0.22} metalness={0.12} />
        </mesh>

        {/* Vertical Stabilizer Tail Fin */}
        <mesh position={[0, 2.7, 8.2]} rotation={[0.4, 0, 0]}>
          <boxGeometry args={[0.18, 3.2, 2.2]} />
          <meshStandardMaterial color="#0284c7" roughness={0.2} metalness={0.15} />
        </mesh>

        {/* Horizontal Tail Stabilizers */}
        <mesh position={[0, 0.6, 9.4]}>
          <boxGeometry args={[6.8, 0.12, 1.3]} />
          <meshStandardMaterial color="#f1f5f9" roughness={0.22} metalness={0.12} />
        </mesh>

        {/* LEFT WING (Extruded Airfoil) */}
        <group position={[-1.2, 0, 0]} rotation={[0, -Math.PI / 2, 0.05]}>
          <mesh>
            <extrudeGeometry args={[wingShape, { depth: 10.5, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, steps: 1 }]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.28} metalness={0.25} />
          </mesh>
          {/* Winglet */}
          <mesh position={[0, 0.6, 10.5]} rotation={[0, 0, 0.3]}>
            <boxGeometry args={[1.2, 1.2, 0.08]} />
            <meshStandardMaterial color="#0284c7" roughness={0.2} metalness={0.2} />
          </mesh>
        </group>

        {/* RIGHT WING (Main Explainer Focus) */}
        <group position={[1.2, 0, 0]} rotation={[0, Math.PI / 2, -0.05]}>
          <mesh>
            <extrudeGeometry args={[wingShape, { depth: 10.5, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, steps: 1 }]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.28} metalness={0.25} />
          </mesh>
          {/* Winglet */}
          <mesh position={[0, 0.6, 10.5]} rotation={[0, 0, -0.3]}>
            <boxGeometry args={[1.2, 1.2, 0.08]} />
            <meshStandardMaterial color="#0284c7" roughness={0.2} metalness={0.2} />
          </mesh>
        </group>

        {/* JET ENGINES (Twin Turbofans on pylons) */}
        {[-4.2, 4.2].map((xPos, idx) => (
          <group key={idx} position={[xPos, -0.95, -0.4]}>
            {/* Engine Nacelle */}
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.62, 0.58, 2.8, 24]} />
              <meshStandardMaterial color="#cbd5e1" roughness={0.2} metalness={0.4} />
            </mesh>
            {/* Engine Fan Cowl Inner / Spinner */}
            <mesh position={[0, 0, -1.35]}>
              <coneGeometry args={[0.22, 0.5, 16]} />
              <meshStandardMaterial color="#0f172a" roughness={0.1} metalness={0.9} />
            </mesh>
            {/* Pylon mount */}
            <mesh position={[0, 0.55, 0.2]}>
              <boxGeometry args={[0.14, 0.65, 1.4]} />
              <meshStandardMaterial color="#94a3b8" roughness={0.3} metalness={0.2} />
            </mesh>
          </group>
        ))}

        {/* SLICE CUTAWAY / EXPOSURE SECTION (at x = 3.8 on right wing) */}
        {sliceReveal > 0.01 && (
          <group position={[3.8, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
            {/* Glowing cut plane border */}
            <mesh position={[0, 0, 0]}>
              <extrudeGeometry args={[wingShape, { depth: 0.18, bevelEnabled: false }]} />
              <meshStandardMaterial
                color="#38bdf8"
                emissive="#0284c7"
                emissiveIntensity={0.85 * sliceReveal}
                roughness={0.2}
                metalness={0.3}
              />
            </mesh>

            {/* CURVED TOP HIGHLIGHT RIBBON */}
            {curveHighlight > 0.01 && (
              <mesh position={[0, 0.04, 0.09]}>
                <torusGeometry args={[1.55, 0.04, 12, 32, Math.PI * 0.58]} />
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
              <mesh position={[0.2, -0.04, 0.09]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.035, 0.035, 2.5, 8]} />
                <meshStandardMaterial
                  color="#fbbf24"
                  emissive="#fbbf24"
                  emissiveIntensity={1.2 * flatHighlight}
                  transparent
                  opacity={flatHighlight}
                />
              </mesh>
            )}
          </group>
        )}

        {/* LOW PRESSURE SUCTION ZONE (Blue cloud above upper curved surface) */}
        {lowPressureGlow > 0.01 && (
          <group position={[3.8, 0.65, -0.2]}>
            <mesh>
              <boxGeometry args={[2.8, 0.65, 2.4]} />
              <meshStandardMaterial
                color="#00f2fe"
                emissive="#00f2fe"
                emissiveIntensity={0.6 * lowPressureGlow}
                transparent
                opacity={0.38 * lowPressureGlow}
                roughness={0.9}
              />
            </mesh>
            {/* Suction pull arrows pointing up/out */}
            {[ -0.8, 0, 0.8 ].map((dx, i) => (
              <Arrow3D
                key={i}
                start={[dx, 0.25, 0]}
                dir={[0, 1, 0]}
                length={0.7}
                radius={0.035}
                color="#00f2fe"
                opacity={lowPressureGlow}
              />
            ))}
          </group>
        )}

        {/* HIGH PRESSURE ZONE (Warm orange zone & upward push arrows underneath) */}
        {highPressureGlow > 0.01 && (
          <group position={[3.8, -0.65, 0.1]}>
            <mesh>
              <boxGeometry args={[2.8, 0.45, 2.4]} />
              <meshStandardMaterial
                color="#f59e0b"
                emissive="#f59e0b"
                emissiveIntensity={0.5 * highPressureGlow}
                transparent
                opacity={0.32 * highPressureGlow}
                roughness={0.9}
              />
            </mesh>
            {/* Upward pushing pressure arrows */}
            {[-0.8, -0.2, 0.4, 1.0].map((dx, i) => (
              <Arrow3D
                key={i}
                start={[dx, -0.25, 0]}
                dir={[0, 1, 0]}
                length={0.75}
                radius={0.04}
                color="#f59e0b"
                opacity={highPressureGlow}
              />
            ))}
          </group>
        )}

        {/* DOWNWASH ARROWS (Shoving air downward behind wing) */}
        {downwashArrows > 0.01 && (
          <group position={[3.8, -0.3, 2.4]}>
            {[-0.7, 0, 0.7].map((dx, i) => (
              <Arrow3D
                key={i}
                start={[dx, 0.2, 0]}
                dir={[0, -0.7, 0.7]}
                length={1.1}
                radius={0.045}
                color="#fb923c"
                opacity={downwashArrows}
              />
            ))}
          </group>
        )}

        {/* NEWTONIAN REACTION LIFT ARROWS (Upward push on wing) */}
        {liftArrows > 0.01 && (
          <group position={[3.8, 0.4, 0]}>
            <Arrow3D
              start={[0, 0.1, 0]}
              dir={[0, 1, 0]}
              length={1.6}
              radius={0.07}
              color="#22c55e"
              opacity={liftArrows}
            />
          </group>
        )}

        {/* LIFT > WEIGHT SYSTEM VECTORS (Whole airplane force comparison) */}
        {liftBeatsWeight > 0.01 && (
          <group position={[0, 0.2, 0]}>
            {/* Green Total Lift Vector */}
            <Arrow3D
              start={[0, 1.4, 0]}
              dir={[0, 1, 0]}
              length={2.6 * liftBeatsWeight}
              radius={0.09}
              color="#22c55e"
              opacity={liftBeatsWeight}
            />
            {/* Red Weight Vector (Constant gravity downward) */}
            <Arrow3D
              start={[0, -1.2, 0]}
              dir={[0, -1, 0]}
              length={1.4}
              radius={0.065}
              color="#ef4444"
              opacity={liftBeatsWeight * 0.9}
            />
          </group>
        )}

        {/* HERO "GIANT INVISIBLE HAND" ENERGY ENVELOPE */}
        {heroAura > 0.01 && (
          <group position={[0, -0.2, 0]}>
            {/* Luminous protective cradle beneath wings and fuselage */}
            <mesh position={[0, -0.4, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[11.5, 9.5, 3.2, 32, 1, true, 0, Math.PI]} />
              <meshStandardMaterial
                color="#38bdf8"
                emissive="#00f2fe"
                emissiveIntensity={1.2 * heroAura}
                transparent
                opacity={0.35 * heroAura}
                side={THREE.DoubleSide}
              />
            </mesh>
            {/* Subtle sparkling energy lines */}
            {[-8, -4, 0, 4, 8].map((xp, idx) => (
              <mesh key={idx} position={[xp, -0.5, 0.2]} rotation={[0, 0, Math.PI / 2]}>
                <torusGeometry args={[0.9, 0.03, 8, 24, Math.PI]} />
                <meshStandardMaterial
                  color="#ffffff"
                  emissive="#38bdf8"
                  emissiveIntensity={1.5}
                  transparent
                  opacity={0.6 * heroAura}
                />
              </mesh>
            ))}
          </group>
        )}

        {/* AIRFLOW STREAMLINES */}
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
          <RealStage {...SUN} center={center} span={span} env={1.15} skyBright={1.85} far={1400} />
          <CameraRig {...cam} start={Math.max(0, start - 6)} end={end} punches={punches} />
          <World />
        </Canvas>
        {over}
      </>
    ),
  };
};
