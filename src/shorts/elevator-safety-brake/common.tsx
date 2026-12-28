import * as THREE from "three";
import React, { useMemo } from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { CameraRig, type Ease, type Shot } from "../../kit/Camera";
import type { ShotDef } from "../../kit/Shots";
import { RealStage } from "../../kit/real/Stage";

// Word start frames from words.json (34.2s voice, 30fps, 106 words)
const WORD_FRAMES: number[] = [
  13, 17, 31, 41, 56, 68, 73, 79, 86, 91, 94, 101, 123, 136, 160, 168, 171, 179, 192, 202,
  223, 232, 240, 252, 257, 264, 270, 274, 284, 296, 305, 320, 328, 333, 338, 348, 358, 364, 374,
  391, 404, 413, 424, 433, 442, 447, 454, 465, 472, 479, 485, 488, 494, 508, 514, 523, 540, 545, 554,
  563, 574, 591, 596, 603, 613, 619, 625, 641, 650, 659, 670, 680, 686, 691, 700, 715, 729, 738,
  750, 757, 770, 778, 783, 789, 812, 829, 835, 840, 847, 858, 864, 872, 884, 889, 897, 911, 926, 933,
  940, 960, 967, 971, 974, 986, 1001, 1013,
];
export const w = (n: number) => WORD_FRAMES[Math.min(n, WORD_FRAMES.length - 1)];
export const END = 1052; // last word ends f1022 + 1s payoff

export type V3 = [number, number, number];
export type Cam = { from: Shot; to: Shot; ease: Ease };
export const move = (from: Shot, to: Shot, ease: Ease = "inOut"): Cam => ({ from, to, ease });
export const sh = (pos: V3, look: V3, fov = 42): Shot => ({ pos, look, fov });

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const lerp = (f: number, a: number, b: number, v0 = 0, v1 = 1) => interpolate(f, [a, b], [v0, v1], clamp);
const smooth = (t: number) => t * t * (3 - 2 * t);
const elerp = (f: number, a: number, b: number, v0: number, v1: number) => v0 + (v1 - v0) * smooth(lerp(f, a, b));

// Car centre height over time. Hypothetical drop in the hook, reset at the
// "Almost never" cut, then the real overspeed drop that the brake stops.
export const carYAt = (f: number): number => {
  if (f < 50) return elerp(f, 0, 50, 2.7, 2.45);
  if (f < 123) { const t = lerp(f, 50, 123); return 2.45 - 3.6 * t * t; } // accelerating fall
  if (f < 320) return 2.45 + Math.sin(f / 22) * 0.03;
  if (f < 391) { const t = lerp(f, 320, 391); return 2.45 - 1.7 * t * t; }
  if (f < 540) return elerp(f, 391, 540, 0.75, -2.1);
  if (f < 641) return elerp(f, 540, 641, -2.1, -3.35);
  if (f < 789) return elerp(f, 641, 789, -3.35, -4.35);
  if (f < 884) return elerp(f, 789, 884, -4.35, -4.78); // friction stop
  return -4.78 + Math.sin(Math.min(1, (f - 884) / 40) * Math.PI) * 0.05; // settle
};
const dropSpeed = (f: number) =>
  Math.max(lerp(f, 56, 90) * (1 - lerp(f, 108, 123)), lerp(f, 330, 391) * (1 - lerp(f, 789, 884)));

export const Canvas: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { width, height } = useVideoConfig();
  return (
    <AbsoluteFill style={{ background: "#0a1e38" }}>
      <ThreeCanvas width={width} height={height} dpr={1} shadows>
        {children}
      </ThreeCanvas>
    </AbsoluteFill>
  );
};

type Mat = { color: string; rough?: number; metal?: number; emissive?: string; ei?: number; opacity?: number };
const M: React.FC<Mat> = ({ color, rough = 0.45, metal = 0.15, emissive, ei = 0, opacity }) => (
  <meshPhysicalMaterial
    color={color} roughness={rough} metalness={metal} clearcoat={0.35} clearcoatRoughness={0.35}
    emissive={emissive ?? color} emissiveIntensity={ei}
    transparent={opacity !== undefined} opacity={opacity ?? 1}
  />
);
const Box: React.FC<{ p: V3; s: V3; r?: V3 } & Mat> = ({ p, s, r, ...m }) => (
  <mesh position={p} rotation={r}><boxGeometry args={s} /><M {...m} /></mesh>
);
const Cyl: React.FC<{ p: V3; r: number; h: number; rot?: V3; seg?: number } & Mat> = ({ p, r, h, rot, seg = 20, ...m }) => (
  <mesh position={p} rotation={rot}><cylinderGeometry args={[r, r, h, seg]} /><M {...m} /></mesh>
);
const Sph: React.FC<{ p: V3; r: number; scale?: V3 } & Mat> = ({ p, r, scale, ...m }) => (
  <mesh position={p} scale={scale}><sphereGeometry args={[r, 24, 18]} /><M {...m} /></mesh>
);

// Vertical rope/rod between two heights at (x,z)
const Rope: React.FC<{ x: number; z: number; y0: number; y1: number; r?: number } & Mat> = ({ x, z, y0, y1, r = 0.035, ...m }) => (
  <Cyl p={[x, (y0 + y1) / 2, z]} r={r} h={Math.abs(y1 - y0)} seg={10} {...m} />
);

const Arrow3D: React.FC<{ start: V3; dir: V3; length: number; color: string; opacity?: number }> = ({ start, dir, length, color, opacity = 1 }) => {
  const quat = useMemo(() => {
    const q = new THREE.Quaternion();
    q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize());
    return q;
  }, [dir]);
  const head = Math.min(0.42, length * 0.4), body = Math.max(0.08, length - head);
  return (
    <group position={start} quaternion={quat}>
      <mesh position={[0, body / 2, 0]}><cylinderGeometry args={[0.055, 0.055, body, 12]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.8} transparent opacity={opacity} /></mesh>
      <mesh position={[0, body + head / 2, 0]}><coneGeometry args={[0.15, head, 16]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.9} transparent opacity={opacity} /></mesh>
    </group>
  );
};

const Sparks: React.FC<{ at: V3; active: number; seed?: number }> = ({ at, active, seed = 0 }) => {
  const f = useCurrentFrame();
  if (active <= 0.02) return null;
  return (
    <group position={at}>
      {Array.from({ length: 22 }, (_, i) => {
        const ph = ((f * 0.09 + i * 0.37 + seed) % 1);
        const ang = i * 2.4 + seed;
        const d = ph * 0.85;
        return (
          <Sph key={i} p={[Math.cos(ang) * d, Math.sin(ang) * d * 0.7 - ph * ph * 0.5, Math.sin(ang * 1.7) * d * 0.4]}
            r={0.06 * (1 - ph) + 0.02} color="#ffd23f" emissive="#ff8a00" ei={2.2} opacity={active * (1 - ph)} />
        );
      })}
    </group>
  );
};

// ---- Shaft: cutaway tower interior -------------------------------------------
const Shaft: React.FC = () => (
  <group>
    {/* back wall, deep blue panels */}
    <Box p={[0, 0, -2.6]} s={[7.6, 19.5, 0.4]} color="#17456e" rough={0.8} metal={0.05} />
    {[-2.85, -0.95, 0.95, 2.85].map((x) => (
      <Box key={x} p={[x, 0, -2.38]} s={[0.07, 19.5, 0.05]} color="#0d2c49" rough={0.8} />
    ))}
    {/* floor slabs + warm landing light strips */}
    {[-6, -3, 0, 3, 6].map((y) => (
      <group key={y}>
        <Box p={[-3.15, y, -0.9]} s={[1.1, 0.28, 3.4]} color="#2a5d8a" rough={0.7} />
        <Box p={[3.15, y, -0.9]} s={[1.1, 0.28, 3.4]} color="#2a5d8a" rough={0.7} />
        <Box p={[-2.62, y - 0.22, 0.6]} s={[0.06, 0.09, 2.6]} color="#ffd9a0" emissive="#ffb84d" ei={1.6} />
        <Box p={[2.62, y - 0.22, 0.6]} s={[0.06, 0.09, 2.6]} color="#ffd9a0" emissive="#ffb84d" ei={1.6} />
      </group>
    ))}
    {/* side columns */}
    <Box p={[-3.55, 0, -0.6]} s={[0.5, 19.5, 3.8]} color="#1d527e" rough={0.75} />
    <Box p={[3.55, 0, -0.6]} s={[0.5, 19.5, 3.8]} color="#1d527e" rough={0.75} />
    {/* machine beams at top */}
    <Box p={[0, 9.15, -0.4]} s={[7.4, 0.55, 2.6]} color="#33506e" rough={0.55} metal={0.5} />
    <Box p={[0, 8.78, 0.75]} s={[7.4, 0.22, 0.3]} color="#f4a63a" rough={0.5} metal={0.3} />
    {/* pit floor + buffers */}
    <Box p={[0, -9.35, -0.6]} s={[7.6, 0.5, 4.2]} color="#123453" rough={0.9} />
    {[-1.1, 1.1].map((x) => (
      <group key={x} position={[x, -9.1, 0]}>
        <Cyl p={[0, 0.25, 0]} r={0.3} h={0.5} color="#e5534b" rough={0.5} metal={0.3} />
        <Cyl p={[0, 0.62, 0]} r={0.2} h={0.28} color="#ffd23f" rough={0.4} metal={0.4} />
      </group>
    ))}
    {/* guide rails (bright T-rails beside the car) */}
    {[-2.08, 2.08].map((x) => (
      <group key={x}>
        <Box p={[x, 0, 0.35]} s={[0.3, 18.6, 0.1]} color="#8fa6ba" rough={0.35} metal={0.85} />
        <Box p={[x, 0, 0.55]} s={[0.13, 18.6, 0.32]} color="#d9e6f2" rough={0.18} metal={0.95} />
        {[-7.5, -4.5, -1.5, 1.5, 4.5, 7.5].map((y) => (
          <Box key={y} p={[x * 1.18, y, 0.1]} s={[0.5, 0.16, 0.5]} color="#33506e" rough={0.6} metal={0.5} />
        ))}
      </group>
    ))}
  </group>
);

// ---- Elevator car -------------------------------------------------------------
const Car: React.FC<{ y: number }> = ({ y }) => {
  const f = useCurrentFrame();
  const doorOpen = elerp(f, 975, 1025, 0, 1);
  const danger = f < 123 ? lerp(f, 40, 56) : dropSpeed(f);
  const safe = elerp(f, 884, 930, 0, 1);
  const lamp = safe > 0.5 ? "#2ee66b" : danger > 0.4 ? "#ff3b30" : "#ffb84d";
  return (
    <group position={[0, y, 0]}>
      {/* body: glossy orange shell, glass sides, steel doors */}
      <Box p={[0, 0, -0.85]} s={[3.4, 3.6, 0.5]} color="#c2410c" rough={0.4} metal={0.2} />
      <Box p={[-1.62, 0, 0.1]} s={[0.18, 3.6, 2.0]} color="#f97316" rough={0.28} metal={0.15} />
      <Box p={[1.62, 0, 0.1]} s={[0.18, 3.6, 2.0]} color="#f97316" rough={0.28} metal={0.15} />
      <Box p={[0, 1.82, 0.1]} s={[3.45, 0.22, 2.1]} color="#9a3412" rough={0.45} metal={0.3} />
      <Box p={[0, -1.82, 0.1]} s={[3.45, 0.22, 2.1]} color="#7c2d12" rough={0.5} metal={0.3} />
      {/* interior glow + passenger silhouette behind glass */}
      <Box p={[0, 0, -0.45]} s={[3.0, 3.2, 0.1]} color="#ffe3b3" emissive="#ffbe78" ei={0.55} />
      <group position={[0.95, -0.55, -0.1]}>
        <Sph p={[0, 0.95, 0]} r={0.27} color="#e8b98d" rough={0.65} />
        <Sph p={[0, 1.04, -0.05]} r={0.28} scale={[1, 0.72, 1]} color="#26324a" rough={0.8} />
        <Cyl p={[0, 0.12, 0]} r={0.32} h={1.3} color="#2e4a7a" rough={0.7} />
        <Cyl p={[-0.4, 0.25, 0.08]} r={0.1} h={0.95} rot={[0.25, 0, 0.28]} color="#2e4a7a" rough={0.7} />
        <Cyl p={[0.4, 0.25, 0.08]} r={0.1} h={0.95} rot={[0.25, 0, -0.28]} color="#2e4a7a" rough={0.7} />
      </group>
      <group position={[-1.05, -0.72, -0.05]}>
        <Sph p={[0, 0.8, 0]} r={0.24} color="#c98a5e" rough={0.65} />
        <Sph p={[0, 0.88, -0.05]} r={0.26} scale={[1, 0.85, 1]} color="#3a2a20" rough={0.8} />
        <Cyl p={[0, 0.02, 0]} r={0.29} h={1.15} color="#7a2e4a" rough={0.7} />
        <Cyl p={[-0.36, 0.15, 0.08]} r={0.09} h={0.85} rot={[0.25, 0, 0.28]} color="#7a2e4a" rough={0.7} />
        <Cyl p={[0.36, 0.15, 0.08]} r={0.09} h={0.85} rot={[0.25, 0, -0.28]} color="#7a2e4a" rough={0.7} />
      </group>
      {/* front glass panels */}
      {[-1.18, 1.18].map((x) => (
        <mesh key={x} position={[x, 0, 1.08]}>
          <boxGeometry args={[0.82, 3.3, 0.06]} />
          <meshPhysicalMaterial color="#7dd3fc" roughness={0.08} metalness={0.1} transparent opacity={0.38} clearcoat={1} />
        </mesh>
      ))}
      {/* steel doors (slide open in the payoff) */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * (0.42 + doorOpen * 0.72), 0, 1.1]}>
          <Box p={[0, 0, 0]} s={[0.82, 3.3, 0.1]} color="#c8d6e4" rough={0.22} metal={0.9} />
          <Box p={[-s * 0.36, 0, 0.07]} s={[0.07, 3.3, 0.05]} color="#5b7186" rough={0.3} metal={0.9} />
          {[-1.1, 0, 1.1].map((dy) => (
            <Box key={dy} p={[0, dy, 0.06]} s={[0.7, 0.05, 0.03]} color="#93a9bd" rough={0.3} metal={0.9} />
          ))}
        </group>
      ))}
      {/* header panel + direction lamp */}
      <Box p={[0, 1.98, 0.95]} s={[1.7, 0.34, 0.18]} color="#1e293b" rough={0.4} metal={0.5} />
      <Sph p={[0, 1.98, 1.08]} r={0.13} color={lamp} emissive={lamp} ei={2.0} />
      {[-0.45, 0.45].map((x) => (
        <mesh key={x} position={[x, 1.98, 1.06]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.11, 0.2, 3]} />
          <M color={lamp} emissive={lamp} ei={1.4} />
        </mesh>
      ))}
      {/* crosshead beam where ropes attach */}
      <Box p={[0, 2.12, 0.1]} s={[3.7, 0.24, 0.5]} color="#475569" rough={0.35} metal={0.8} />
      {[-0.72, -0.36, 0, 0.36, 0.72].map((x) => (
        <Cyl key={x} p={[x, 2.38, 0.1]} r={0.09} h={0.3} color="#f4a63a" rough={0.35} metal={0.7} />
      ))}
    </group>
  );
};

// ---- Safety gear: tapered guide + wedge beside each rail ----------------------
const SafetyGear: React.FC<{ side: 1 | -1; carY: number }> = ({ side, carY }) => {
  const f = useCurrentFrame();
  const engage = elerp(f, 690, 800, 0, 1);           // wedge dragged up into taper
  const grip = elerp(f, 800, 860, 0, 1) * (1 - elerp(f, 960, 1030, 0, 0.55));
  const x = side * 1.86, y = carY - 1.95, z = 0.55;
  const wedgeShape = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.16, -0.42); s.lineTo(0.16, -0.42); s.lineTo(0.05, 0.42); s.lineTo(-0.16, 0.42); s.closePath();
    return s;
  }, []);
  return (
    <group position={[x, y, z]}>
      {/* housing fixed to car frame */}
      <Box p={[-side * 0.3, 0.1, 0]} s={[0.4, 1.7, 0.62]} color="#334155" rough={0.4} metal={0.7} />
      {/* tapered guide: slanted block narrowing toward the rail at the top */}
      <Box p={[side * 0.02, 0.32, 0]} s={[0.3, 0.85, 0.5]} r={[0, 0, side * 0.16]} color="#64748b" rough={0.3} metal={0.85} />
      {/* steel wedge: rises and bites toward the rail */}
      <group position={[side * (0.1 + engage * 0.09), -0.28 + engage * 0.5, 0]} scale={[side * 1.45, 1.45, 1.3]}>
        <mesh>
          <extrudeGeometry args={[wedgeShape, { depth: 0.4, bevelEnabled: false }]} />
          <M color="#ffd23f" rough={0.28} metal={0.75} emissive="#ff8a00" ei={grip * 0.9} />
        </mesh>
      </group>
      {/* friction glow + sparks at wedge/rail contact */}
      {grip > 0.02 && (
        <Box p={[side * 0.32, 0.25, 0.05]} s={[0.16, 1.05, 0.5]} color="#ffb84d" emissive="#ff6a00" ei={2.4 * grip} opacity={0.75 * grip} />
      )}
      <Sparks at={[side * 0.34, 0.3, 0.1]} active={grip * (f < 900 ? 1 : 0.25)} seed={side} />
    </group>
  );
};

export const World: React.FC = () => {
  const f = useCurrentFrame();
  const carY = carYAt(f);
  const speed = dropSpeed(f);
  const snap = lerp(f, 50, 62);                        // hook: one rope snaps
  const snapped = f >= 50 && f < 123;
  const ropeGlow = elerp(f, 223, 280, 0, 1) * (1 - elerp(f, 320, 380, 0, 1));
  const govGlow = elerp(f, 391, 450, 0, 1);
  const flyOut = elerp(f, 563, 620, 0, 1);             // flyweights swing out
  const clampJaw = elerp(f, 603, 650, 0, 1);           // jaws clamp governor rope
  const held = elerp(f, 641, 700, 0, 1);
  const govAngle = f * 0.035 + Math.max(0, f - 320) * 0.06 * lerp(f, 320, 420) - Math.max(0, f - 650) * 0.085 * lerp(f, 650, 760);
  const cwY = 5.2 - (carY - 2.45) * 0.55;              // counterweight moves opposite
  const ropeXs = [-0.72, -0.36, 0, 0.36, 0.72];

  return (
    <group>
      <Shaft />

      {/* traction machine: grooved drum + motor at top */}
      <group position={[0, 8.55, 0.1]}>
        <Cyl p={[0, 0, 0]} r={0.62} h={2.3} rot={[0, 0, Math.PI / 2]} color="#b45309" rough={0.3} metal={0.8} seg={36} />
        {ropeXs.map((x) => (
          <mesh key={x} position={[x, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.63, 0.045, 10, 36]} />
            <M color="#78350f" rough={0.35} metal={0.8} />
          </mesh>
        ))}
        <Box p={[1.75, 0, -0.2]} s={[1.1, 1.15, 1.15]} color="#0e7490" rough={0.35} metal={0.6} />
        <Cyl p={[1.75, 0, 0.45]} r={0.34} h={0.25} rot={[Math.PI / 2, 0, 0]} color="#164e63" rough={0.4} metal={0.7} />
        <Box p={[-1.55, -0.1, -0.2]} s={[0.7, 0.9, 0.9]} color="#475569" rough={0.4} metal={0.7} />
      </group>

      {/* counterweight stack, right side */}
      <group position={[2.78, cwY, -0.7]}>
        <Box p={[0, 1.65, 0]} s={[0.75, 0.25, 0.6]} color="#475569" rough={0.4} metal={0.7} />
        {[0, 1, 2, 3, 4].map((i) => (
          <Box key={i} p={[0, 1.25 - i * 0.52, 0]} s={[0.68, 0.46, 0.52]} color={i % 2 ? "#5b7186" : "#42566b"} rough={0.5} metal={0.6} />
        ))}
      </group>
      <Rope x={2.78} z={-0.7} y0={cwY + 1.8} y1={8.9} r={0.045} color="#cbd5e1" rough={0.3} metal={0.9} />

      {/* hoist ropes: five steel ropes share the load */}
      {ropeXs.map((x, i) => {
        const isSnapped = snapped && i === 2;
        const glowI = ropeGlow * (0.4 + 0.6 * lerp(f, 223 + i * 14, 245 + i * 14));
        if (isSnapped) {
          const breakY = carY + 4.15 - snap * 0.45;
          return (
            <group key={x}>
              <Rope x={x} z={0.1} y0={breakY + 0.9} y1={8.55} r={0.05} color="#ef4444" emissive="#ef4444" ei={0.7} rough={0.3} metal={0.8} />
              <Rope x={x + snap * 0.25} z={0.1} y0={carY + 2.5} y1={breakY} r={0.05} color="#ef4444" emissive="#ef4444" ei={0.7} rough={0.3} metal={0.8} />
              <Sparks at={[x, breakY + 0.4, 0.25]} active={snap * (1 - lerp(f, 95, 120))} seed={3} />
            </group>
          );
        }
        return (
          <Rope key={x} x={x} z={0.1} y0={carY + 2.5} y1={8.55} r={0.045}
            color={ropeGlow > 0.05 ? "#7dd3fc" : "#dbe7f3"} emissive="#38bdf8" ei={glowI * 1.1} rough={0.25} metal={0.9} />
        );
      })}
      {/* load arrows splitting across the ropes */}
      {ropeGlow > 0.05 && ropeXs.map((x, i) => (
        <Arrow3D key={x} start={[x, carY + 4.5, 0.55]} dir={[0, -1, 0]} length={0.85}
          color="#38bdf8" opacity={ropeGlow * lerp(f, 240 + i * 14, 262 + i * 14)} />
      ))}

      <Car y={carY} />
      <SafetyGear side={-1} carY={carY} />
      <SafetyGear side={1} carY={carY} />

      {/* linkage rod: governor-rope bracket down to the safety gear */}
      <Rope x={-1.86} z={0.95} y0={carY - 1.6} y1={carY + 2.0} r={0.04}
        color="#ffd23f" emissive="#f59e0b" ei={held * 0.9} rough={0.3} metal={0.8} />
      <Box p={[-2.12, carY + 2.0, 0.95]} s={[0.62, 0.16, 0.16]} color="#f59e0b" rough={0.35} metal={0.7} emissive="#f59e0b" ei={held * 0.6} />

      {/* governor rope loop: governor (top) -> tension sheave (pit), attached to car */}
      <Rope x={-2.72} z={0.95} y0={-8.15} y1={7.55} r={0.04} color="#22d3ee" emissive="#06b6d4" ei={0.35 + govGlow * 1.0} rough={0.3} metal={0.6} />
      <Rope x={-2.38} z={0.95} y0={-8.15} y1={7.55} r={0.04} color="#22d3ee" emissive="#06b6d4" ei={0.35 + govGlow * 1.0 + held * 0.8} rough={0.3} metal={0.6} />
      {/* attachment clamp on the car-side strand */}
      <Box p={[-2.38, carY + 2.0, 0.95]} s={[0.2, 0.34, 0.2]} color="#f59e0b" rough={0.3} metal={0.8} emissive="#f59e0b" ei={govGlow * 0.7} />
      {/* moving pulses on the loop while it tracks speed */}
      {govGlow > 0.05 && Array.from({ length: 7 }, (_, i) => {
        const t = ((f * 0.012 * (1 + speed * 2.2) + i / 7) % 1);
        const y = -8.15 + t * 15.7;
        return <Sph key={i} p={[-2.38, y, 0.95]} r={0.085} color="#ffffff" emissive="#22d3ee" ei={1.8} opacity={govGlow * (1 - held * 0.7)} />;
      })}

      {/* governor: spinning wheel + flyweights + rope clamp jaws */}
      <group position={[-2.55, 7.55, 0.95]}>
        <Box p={[0, 0.85, -0.35]} s={[0.9, 0.5, 0.5]} color="#475569" rough={0.4} metal={0.7} />
        <group rotation={[0, 0, govAngle]}>
          <mesh><torusGeometry args={[0.42, 0.09, 14, 40]} /><M color="#b45309" rough={0.28} metal={0.85} /></mesh>
          {[0, 1, 2].map((i) => (
            <Cyl key={i} p={[0, 0, 0]} r={0.045} h={0.8} rot={[0, 0, (i * Math.PI) / 3]} color="#92400e" rough={0.3} metal={0.85} />
          ))}
        </group>
        <Cyl p={[0, 0, 0.12]} r={0.14} h={0.3} rot={[Math.PI / 2, 0, 0]} color="#334155" rough={0.3} metal={0.85} />
        {/* flyweights: arms + red balls swing out with overspeed */}
        {[-1, 1].map((s) => {
          const ang = s * (0.35 + flyOut * 0.95);
          const bx = Math.sin(ang) * 0.78, by = -Math.cos(ang) * 0.78 + 0.1;
          return (
            <group key={s}>
              <Cyl p={[bx / 2, (by + 0.1) / 2, 0.22]} r={0.04} h={0.8} rot={[0, 0, -ang]} color="#d9e6f2" rough={0.25} metal={0.9} />
              <Sph p={[bx, by, 0.22]} r={0.21} color="#ef4444" rough={0.25} metal={0.4} emissive="#ef4444" ei={flyOut * 0.55} />
            </group>
          );
        })}
        {/* clamp jaws closing on the governor rope strand */}
        {[-1, 1].map((s) => (
          <Box key={s} p={[0.17 + s * (0.3 - clampJaw * 0.19), -0.95, 0]} s={[0.16, 0.55, 0.3]}
            color="#ffd23f" rough={0.3} metal={0.8} emissive="#f59e0b" ei={clampJaw * 0.8} />
        ))}
        <Box p={[0.17, -0.62, -0.1]} s={[0.75, 0.14, 0.2]} color="#64748b" rough={0.35} metal={0.8} />
      </group>

      {/* tension sheave in the pit */}
      <group position={[-2.55, -8.15, 0.95]}>
        <mesh rotation={[0, 0, -govAngle * 0.7]}><torusGeometry args={[0.34, 0.08, 12, 36]} /><M color="#b45309" rough={0.3} metal={0.85} /></mesh>
        <Cyl p={[0, 0, 0]} r={0.11} h={0.26} rot={[Math.PI / 2, 0, 0]} color="#334155" rough={0.3} metal={0.85} />
        <Box p={[0, -0.55, -0.15]} s={[0.5, 0.5, 0.4]} color="#475569" rough={0.45} metal={0.7} />
      </group>

      {/* speed streaks while falling fast */}
      {speed > 0.05 && Array.from({ length: 26 }, (_, i) => {
        const x = -3 + ((i * 47) % 60) / 10;
        const y = 8 - (((f * (0.55 + speed * 0.7) + i * 3.7) % 17));
        return (
          <Box key={i} p={[x, y, 1.5]} s={[0.045, 1.1 + speed, 0.045]}
            color="#bae6fd" emissive="#7dd3fc" ei={1.2} opacity={0.8 * speed} />
        );
      })}
    </group>
  );
};

export const S = (n: number, next: number | null, cam: Cam, over?: React.ReactNode, punches?: number[]): ShotDef => {
  const start = n === 0 ? 0 : w(n);
  const end = next === null ? END : w(next);
  return {
    start,
    render: () => (
      <>
        <Canvas>
          <RealStage elevation={42} azimuth={-30} zenith="#0b2a52" horizon="#1d5fa8" skyBright={1.15}
            env={0.75} fog={null} center={[0, 0, 0]} span={16} far={300} />
          <hemisphereLight args={["#bcd9ff", "#7a4a21", 0.95]} />
          <directionalLight position={[8, 6, 14]} intensity={1.5} color="#fff1dc" />
          <directionalLight position={[-9, -8, 10]} intensity={0.65} color="#ffd9a0" />
          <pointLight position={[0, carYAt(start) + 1, 5]} intensity={55} distance={22} color="#ffe3b3" />
          <CameraRig {...cam} start={Math.max(0, start - 6)} end={end} punches={punches} />
          <World />
        </Canvas>
        {over}
      </>
    ),
  };
};
