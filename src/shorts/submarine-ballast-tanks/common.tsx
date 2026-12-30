import * as THREE from "three";
import React, { useMemo } from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { CameraRig, type Ease, type Shot } from "../../kit/Camera";
import type { ShotDef } from "../../kit/Shots";
import { RealStage } from "../../kit/real/Stage";

const WORD_FRAMES = [
  14, 29, 37, 45, 50, 61, 75, 91, 108, 122, 130, 135, 141, 149, 166, 175, 184, 192, 203, 221,
  245, 252, 257, 265, 277, 287, 300, 311, 316, 322, 335, 340, 350, 356, 362, 366, 371, 377, 388,
  407, 417, 433, 439, 447, 451, 454, 460, 471, 489, 502, 511, 524, 544, 552, 557, 567, 578, 594,
  604, 611, 623, 630, 641, 647, 651, 659, 662, 668, 682, 693, 703, 708, 719, 742, 769, 778, 786,
  797, 805, 809, 815, 829, 833, 845, 856, 866, 869, 874, 884, 905, 910, 916, 922, 934, 941, 950,
  963, 972, 977, 983, 985, 988, 994, 1007, 1014, 1033, 1039, 1042, 1045, 1054,
];

export const w = (n: number) => WORD_FRAMES[Math.min(n, WORD_FRAMES.length - 1)];
export const END = 1092;

export type V3 = [number, number, number];
export type Cam = { from: Shot; to: Shot; ease?: Ease; punches?: number[] };

export const sh = (pos: V3, look: V3, fov = 42): Shot => ({ pos, look, fov });
export const move = (from: Shot, to: Shot, ease: Ease = "inOut", punches?: number[]): Cam => ({
  from,
  to,
  ease,
  punches,
});

export const subYAt = (f: number): number => {
  if (f < 245) {
    return interpolate(f, [0, 245], [1.6, 0.4], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  }
  if (f < 287) {
    return interpolate(f, [245, 287], [0.4, 0.6], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  }
  if (f < 407) {
    return 0.6;
  }
  if (f < 719) {
    return interpolate(f, [407, 719], [0.6, -2.4], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  }
  if (f < 905) {
    return -2.4 + Math.sin(f * 0.05) * 0.08;
  }
  if (f < 1054) {
    return interpolate(f, [905, 1054], [-2.4, 2.6], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  }
  return 2.6 + Math.sin(f * 0.06) * 0.04;
};

export const subPitchAt = (f: number): number => {
  if (f < 180) {
    return interpolate(f, [0, 180], [-0.22, -0.14], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  }
  if (f < 287) {
    return interpolate(f, [180, 287], [-0.14, 0.0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  }
  if (f < 407) {
    return 0.0;
  }
  if (f < 540) {
    return interpolate(f, [407, 540], [0.0, -0.26], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  }
  if (f < 719) {
    return interpolate(f, [540, 719], [-0.26, 0.0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  }
  if (f < 905) {
    return Math.sin(f * 0.04) * 0.02;
  }
  if (f < 970) {
    return interpolate(f, [905, 970], [0.0, 0.28], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  }
  if (f < 1040) {
    return 0.28;
  }
  if (f < 1070) {
    return interpolate(f, [1040, 1070], [0.28, 0.0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  }
  return 0.0;
};

export const floodLevel = (f: number): number => {
  if (f < 471) return 0.06;
  if (f < 650) {
    return interpolate(f, [471, 650], [0.06, 0.94], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  }
  if (f < 963) return 0.94;
  if (f < 1033) {
    return interpolate(f, [963, 1033], [0.94, 0.06], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  }
  return 0.06;
};

const hash = (n: number) => {
  const v = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return v - Math.floor(v);
};

const Arrow3D: React.FC<{
  from: V3;
  to: V3;
  color: string;
  radius?: number;
  headLength?: number;
  headRadius?: number;
  opacity?: number;
}> = ({ from, to, color, radius = 0.1, headLength = 0.5, headRadius = 0.26, opacity = 1 }) => {
  const { dir, len, quat, mid, tipMid, cylLen } = useMemo(() => {
    const d = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
    const l = d.length();
    if (l < 0.01) {
      return {
        dir: d,
        len: 0,
        quat: new THREE.Quaternion(),
        mid: from,
        tipMid: to,
        cylLen: 0,
      };
    }
    const q = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      d.clone().normalize()
    );
    const cl = Math.max(0.01, l - headLength);
    const m: V3 = [
      from[0] + d.x * (cl / 2 / l),
      from[1] + d.y * (cl / 2 / l),
      from[2] + d.z * (cl / 2 / l),
    ];
    const tm: V3 = [
      from[0] + d.x * ((cl + headLength / 2) / l),
      from[1] + d.y * ((cl + headLength / 2) / l),
      from[2] + d.z * ((cl + headLength / 2) / l),
    ];
    return { dir: d, len: l, quat: q, mid: m, tipMid: tm, cylLen: cl };
  }, [from, to, headLength]);

  if (len < 0.01) return null;

  return (
    <group>
      <mesh position={mid} quaternion={quat}>
        <cylinderGeometry args={[radius, radius, cylLen, 16]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.7}
          transparent={opacity < 1}
          opacity={opacity}
        />
      </mesh>
      <mesh position={tipMid} quaternion={quat}>
        <coneGeometry args={[headRadius, headLength, 16]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.9}
          transparent={opacity < 1}
          opacity={opacity}
        />
      </mesh>
    </group>
  );
};

const AmbientBubbles: React.FC<{ f: number }> = ({ f }) => {
  const bubbles = useMemo(() => {
    return Array.from({ length: 48 }).map((_, i) => {
      const bx = (hash(i * 3 + 1) - 0.5) * 18;
      const bz = (hash(i * 3 + 2) - 0.5) * 10;
      const spd = 0.04 + hash(i * 5 + 4) * 0.05;
      const r = 0.035 + hash(i * 7 + 6) * 0.055;
      const phase = hash(i * 9 + 8) * 10;
      return { bx, bz, spd, r, phase };
    });
  }, []);

  return (
    <group>
      {bubbles.map((b, i) => {
        const y = -6.5 + (((b.phase + f * b.spd) % 10.0) / 10.0) * 9.8;
        const wobbleX = Math.sin(f * 0.08 + i) * 0.12;
        return (
          <mesh key={i} position={[b.bx + wobbleX, y, b.bz]}>
            <sphereGeometry args={[b.r, 8, 8]} />
            <meshPhysicalMaterial
              color="#d0f4ff"
              emissive="#a5f3fc"
              emissiveIntensity={0.5}
              transmission={0.8}
              roughness={0.1}
              transparent
              opacity={0.75}
            />
          </mesh>
        );
      })}
    </group>
  );
};

const SeaEnvironment: React.FC<{ f: number; subY: number }> = ({ f, subY }) => {
  const showSpray = f < 50 || (f >= 1030 && subY > 1.8);

  return (
    <group>
      <mesh position={[0, 3.4, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[45, 45]} />
        <meshBasicMaterial color="#0b9fd8" transparent opacity={0.45} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>


      {f > 900 && (<group position={[11, 9, -10]}>
        <mesh>
          <sphereGeometry args={[1.6, 16, 16]} />
          <meshStandardMaterial color="#fef08a" emissive="#fde047" emissiveIntensity={2.2} />
        </mesh>
      </group>)}

      {f > 900 && [-6, 2, 8].map((cx, idx) => (
        <group key={idx} position={[cx * 1.6, 10.5 + (idx % 2) * 0.8, -16 + idx * 2]}>
          <mesh position={[0, 0, 0]}>
            <sphereGeometry args={[1.4, 12, 12]} />
            <meshStandardMaterial color="#ffffff" roughness={0.9} />
          </mesh>
          <mesh position={[0.9, 0.3, 0]}>
            <sphereGeometry args={[1.0, 10, 10]} />
            <meshStandardMaterial color="#ffffff" roughness={0.9} />
          </mesh>
          <mesh position={[-0.8, -0.1, 0.2]}>
            <sphereGeometry args={[1.1, 10, 10]} />
            <meshStandardMaterial color="#ffffff" roughness={0.9} />
          </mesh>
        </group>
      ))}

      {[-5.6, -4.6, 4.8, 5.9].map((sx, i) => (
        <group key={i} position={[sx, -7.6, 0.5 + (i % 2) * 1.5]}>
          {[0, 0.45, -0.45].map((dx, j) => (
            <mesh key={j} position={[dx, 1.1 + j * 0.35, 0]} rotation={[0, 0, Math.sin(f * 0.05 + i + j) * 0.14]}>
              <coneGeometry args={[0.22, 2.6 + j * 0.7, 8]} />
              <meshStandardMaterial color={j % 2 ? "#17b978" : "#0e9f6e"} roughness={0.6} emissive="#0e9f6e" emissiveIntensity={0.18} />
            </mesh>
          ))}
          <mesh position={[0.3, 0.25, 0.3]}>
            <sphereGeometry args={[0.5, 10, 8]} />
            <meshStandardMaterial color={i % 2 ? "#fb923c" : "#f43f5e"} roughness={0.55} emissive={i % 2 ? "#fb923c" : "#f43f5e"} emissiveIntensity={0.2} />
          </mesh>
        </group>
      ))}

      {showSpray && (
        <group position={[0, 3.4, 0]}>
          {Array.from({ length: 24 }).map((_, i) => {
            const sx = (hash(i * 4 + 1) - 0.5) * 8.5;
            const sz = (hash(i * 4 + 2) - 0.5) * 3.5;
            const sy = 0.15 + hash(i * 4 + 3) * 0.65;
            const sr = 0.09 + hash(i * 4 + 4) * 0.16;
            return (
              <mesh key={i} position={[sx, sy, sz]}>
                <sphereGeometry args={[sr, 8, 8]} />
                <meshStandardMaterial
                  color="#ffffff"
                  transparent
                  opacity={0.85}
                  emissive="#e0f2fe"
                  emissiveIntensity={0.4}
                />
              </mesh>
            );
          })}
        </group>
      )}
    </group>
  );
};

export const World: React.FC = () => {
  const f = useCurrentFrame();
  const subY = subYAt(f);
  const pitch = subPitchAt(f);
  const fl = floodLevel(f);

  const planePitch = useMemo(() => {
    if (f >= 833 && f <= 890) {
      return Math.sin(f * 0.22) * 0.38;
    }
    if (f >= 407 && f <= 719) {
      return -0.28;
    }
    if (f >= 905 && f <= 1040) {
      return 0.32;
    }
    return 0;
  }, [f]);

  const ventLift = useMemo(() => {
    if (f < 433 || f > 611) return 0;
    return interpolate(f, [433, 465, 580, 611], [0, 0.32, 0.32, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  }, [f]);

  const aftTrimLevel = 0.5 + (f >= 742 && f <= 884 ? Math.sin(f * 0.08) * 0.22 : 0);
  const foreTrimLevel = 0.5 - (f >= 742 && f <= 884 ? Math.sin(f * 0.08) * 0.22 : 0);

  const showSinkArrow = (f >= 166 && f <= 221) || (f >= 623 && f <= 719);
  const showLiftArrow = f >= 1033 && f <= END;
  const isVenting = f >= 471 && f <= 611;
  const isFlooding = f >= 471 && f <= 650;
  const isBlowing = f >= 963 && f <= 1033;

  const tankXList = [-2.5, 0.0, 2.5] as const;

  return (
    <group>
      <SeaEnvironment f={f} subY={subY} />
      <AmbientBubbles f={f} />

      <group position={[0, subY, 0]} rotation={[0, 0, pitch]}>
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[1.35, 1.35, 7.4, 24]} />
          <meshPhysicalMaterial
            color="#3574a8"
            clearcoat={0.7}
            clearcoatRoughness={0.15}
            roughness={0.25}
            metalness={0.2}
          />
        </mesh>

        <mesh position={[3.7, 0, 0]} scale={[1.65, 1.35, 1.35]}>
          <sphereGeometry args={[1.0, 24, 24]} />
          <meshPhysicalMaterial
            color="#3574a8"
            clearcoat={0.7}
            clearcoatRoughness={0.15}
            roughness={0.25}
            metalness={0.2}
          />
        </mesh>


        <mesh position={[4.1, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[1.36, 0.06, 12, 32]} />
          <meshStandardMaterial color="#ff6b1a" roughness={0.25} metalness={0.1} />
        </mesh>

        {[-2.5, 0.0, 2.5].map((rx, idx) => (
          <mesh key={idx} position={[rx, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[1.355, 0.03, 8, 32]} />
            <meshStandardMaterial color="#477ca8" roughness={0.3} />
          </mesh>
        ))}

        {[-1.8, -0.6, 0.6, 1.8].map((px, idx) => (
          <mesh key={idx} position={[px, 0.45, 1.35]}>
            <cylinderGeometry args={[0.11, 0.11, 0.04, 16]} />
            <meshStandardMaterial
              color="#fef08a"
              emissive="#fef08a"
              emissiveIntensity={1.4}
              roughness={0.2}
            />
          </mesh>
        ))}

        <group position={[1.1, 1.35, 0]}>
          <mesh position={[0, 0.55, 0]}>
            <boxGeometry args={[2.0, 1.1, 0.75]} />
            <meshPhysicalMaterial
              color="#2a5d8a"
              clearcoat={0.7}
              roughness={0.25}
              metalness={0.2}
            />
          </mesh>
          <mesh position={[0, 1.1, 0]} scale={[1.0, 0.35, 0.37]}>
            <sphereGeometry args={[1.0, 16, 16]} />
            <meshPhysicalMaterial color="#2a5d8a" clearcoat={0.7} roughness={0.25} />
          </mesh>
          <mesh position={[0, 1.25, 0]}>
            <boxGeometry args={[1.9, 0.08, 0.7]} />
            <meshStandardMaterial color="#ff6b1a" roughness={0.3} />
          </mesh>
          <mesh position={[0.4, 1.6, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 0.9, 12]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.7} roughness={0.2} />
          </mesh>
          <mesh position={[-0.3, 1.45, 0]}>
            <cylinderGeometry args={[0.035, 0.035, 0.7, 12]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.7} roughness={0.2} />
          </mesh>
          {[-0.4, 0.0, 0.4].map((wx, i) => (
            <mesh key={i} position={[wx, 0.8, 0.38]}>
              <boxGeometry args={[0.22, 0.14, 0.04]} />
              <meshStandardMaterial
                color="#fef08a"
                emissive="#fef08a"
                emissiveIntensity={1.2}
              />
            </mesh>
          ))}
        </group>

        <group position={[3.3, 0.1, 0]}>
          <group position={[0, 0, 1.65]} rotation={[planePitch, 0, 0]}>
            <mesh>
              <boxGeometry args={[0.85, 0.09, 1.1]} />
              <meshStandardMaterial color="#3574a8" roughness={0.3} metalness={0.2} />
            </mesh>
            <mesh position={[0, 0, 0.5]}>
              <boxGeometry args={[0.86, 0.1, 0.22]} />
              <meshStandardMaterial color="#ff6b1a" roughness={0.3} />
            </mesh>
          </group>
          <group position={[0, 0, -1.65]} rotation={[planePitch, 0, 0]}>
            <mesh>
              <boxGeometry args={[0.85, 0.09, 1.1]} />
              <meshStandardMaterial color="#3574a8" roughness={0.3} metalness={0.2} />
            </mesh>
            <mesh position={[0, 0, -0.5]}>
              <boxGeometry args={[0.86, 0.1, 0.22]} />
              <meshStandardMaterial color="#ff6b1a" roughness={0.3} />
            </mesh>
          </group>
        </group>

        <mesh position={[-4.55, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.45, 1.35, 1.7, 24]} />
          <meshPhysicalMaterial
            color="#3574a8"
            clearcoat={0.6}
            roughness={0.25}
            metalness={0.2}
          />
        </mesh>
        <mesh position={[-5.5, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.18, 0.45, 0.6, 20]} />
          <meshPhysicalMaterial color="#2a5d8a" roughness={0.3} />
        </mesh>

        <group position={[-5.05, 0, 0]}>
          <mesh position={[0, 0.95, 0]}>
            <boxGeometry args={[0.8, 0.9, 0.08]} />
            <meshStandardMaterial color="#2a5d8a" roughness={0.3} />
          </mesh>
          <mesh position={[0, -0.95, 0]}>
            <boxGeometry args={[0.8, 0.9, 0.08]} />
            <meshStandardMaterial color="#2a5d8a" roughness={0.3} />
          </mesh>
          <mesh position={[0, 0, 0.95]}>
            <boxGeometry args={[0.8, 0.08, 0.9]} />
            <meshStandardMaterial color="#2a5d8a" roughness={0.3} />
          </mesh>
          <mesh position={[0, 0, -0.95]}>
            <boxGeometry args={[0.8, 0.08, 0.9]} />
            <meshStandardMaterial color="#2a5d8a" roughness={0.3} />
          </mesh>
        </group>

        <group position={[-5.82, 0, 0]} rotation={[f * 0.9, 0, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.16, 0.2, 0.35, 16]} />
            <meshStandardMaterial color="#d97706" metalness={0.8} roughness={0.25} />
          </mesh>
          {Array.from({ length: 5 }).map((_, i) => (
            <group key={i} rotation={[(i * Math.PI * 2) / 5, 0, 0]}>
              <mesh position={[0, 0.45, 0]} rotation={[0.35, 0, 0]}>
                <boxGeometry args={[0.07, 0.65, 0.2]} />
                <meshStandardMaterial color="#f59e0b" metalness={0.85} roughness={0.2} />
              </mesh>
            </group>
          ))}
        </group>

        {tankXList.map((tx, idx) => {
          const tankW = 2.05;
          const tankH = 1.3;
          const tankD = 0.8;
          const wH = Math.max(0.04, tankH * fl);
          const aH = Math.max(0.04, tankH * (1 - fl));
          const wY = -tankH / 2 + wH / 2;
          const aY = tankH / 2 - aH / 2;

          return (
            <group key={idx} position={[tx, -0.28, 1.02]}>
              <mesh>
                <boxGeometry args={[tankW + 0.04, tankH + 0.04, tankD + 0.04]} />
                <meshPhysicalMaterial
                  color="#a5f3fc"
                  transmission={0.55}
                  opacity={0.18}
                  transparent
                  roughness={0.08}
                  clearcoat={1}
                  depthWrite={false}
                />
              </mesh>

              <mesh position={[0, 0, tankD / 2]}>
                <boxGeometry args={[tankW + 0.06, 0.06, 0.06]} />
                <meshStandardMaterial
                  color="#0b3d66"
                  emissive="#06b6d4"
                  emissiveIntensity={0.6}
                />
              </mesh>
              <mesh position={[0, tankH / 2, tankD / 2]}>
                <boxGeometry args={[tankW + 0.06, 0.06, 0.06]} />
                <meshStandardMaterial
                  color="#0b3d66"
                  emissive="#06b6d4"
                  emissiveIntensity={0.6}
                />
              </mesh>
              <mesh position={[0, -tankH / 2, tankD / 2]}>
                <boxGeometry args={[tankW + 0.06, 0.06, 0.06]} />
                <meshStandardMaterial
                  color="#0b3d66"
                  emissive="#06b6d4"
                  emissiveIntensity={0.6}
                />
              </mesh>
              <mesh position={[tankW / 2, 0, tankD / 2]}>
                <boxGeometry args={[0.06, tankH + 0.06, 0.06]} />
                <meshStandardMaterial
                  color="#0b3d66"
                  emissive="#06b6d4"
                  emissiveIntensity={0.6}
                />
              </mesh>
              <mesh position={[-tankW / 2, 0, tankD / 2]}>
                <boxGeometry args={[0.06, tankH + 0.06, 0.06]} />
                <meshStandardMaterial
                  color="#0b3d66"
                  emissive="#06b6d4"
                  emissiveIntensity={0.6}
                />
              </mesh>

              <mesh position={[0, wY, 0]}>
                <boxGeometry args={[tankW - 0.04, wH, tankD - 0.04]} />
                <meshPhysicalMaterial
                  color="#0b5fba"
                  emissive="#04326b"
                  emissiveIntensity={0.4}
                  roughness={0.15}
                  clearcoat={0.8}
                  transparent
                  opacity={0.88}
                />
              </mesh>

              <mesh position={[0, aY, 0]}>
                <boxGeometry args={[tankW - 0.04, aH, tankD - 0.04]} />
                <meshStandardMaterial
                  color="#ffcf3f"
                  emissive="#f59e0b"
                  emissiveIntensity={0.38}
                  roughness={0.2}
                />
              </mesh>

              {fl > 0.1 && fl < 0.9 && (
                <group>
                  {Array.from({ length: 6 }).map((_, bi) => {
                    const bubbleProg = ((f * 0.08 + bi * 0.28) % 1.0);
                    const by = -tankH / 2 + bubbleProg * wH;
                    const bx = (hash(bi + idx * 7) - 0.5) * (tankW - 0.4);
                    return (
                      <mesh key={bi} position={[bx, by, 0.1]}>
                        <sphereGeometry args={[0.045, 8, 8]} />
                        <meshStandardMaterial
                          color="#ffffff"
                          emissive="#bae6fd"
                          emissiveIntensity={0.8}
                        />
                      </mesh>
                    );
                  })}
                </group>
              )}

              <group position={[0, tankH / 2 + 0.05, 0]}>
                <mesh position={[0, 0.1, 0]}>
                  <cylinderGeometry args={[0.17, 0.17, 0.22, 16]} />
                  <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.3} />
                </mesh>
                <mesh position={[0, 0.22 + ventLift, 0]}>
                  <cylinderGeometry args={[0.27, 0.27, 0.08, 16]} />
                  <meshStandardMaterial
                    color="#f59e0b"
                    emissive="#d97706"
                    emissiveIntensity={0.5}
                  />
                </mesh>

                {isVenting && (
                  <group>
                    {Array.from({ length: 5 }).map((_, vi) => {
                      const vy = 0.35 + (((f * 0.12 + vi * 0.3) % 1.0) * 1.2);
                      const vx = Math.sin(f * 0.2 + vi) * 0.08;
                      return (
                        <mesh key={vi} position={[vx, vy, 0]}>
                          <sphereGeometry args={[0.05, 8, 8]} />
                          <meshStandardMaterial
                            color="#e0f2fe"
                            emissive="#bae6fd"
                            emissiveIntensity={0.9}
                          />
                        </mesh>
                      );
                    })}
                  </group>
                )}
              </group>

              <group position={[0, -tankH / 2 - 0.05, 0]}>
                <mesh position={[0, -0.06, 0]}>
                  <boxGeometry args={[0.7, 0.12, 0.3]} />
                  <meshStandardMaterial color="#0f172a" roughness={0.5} />
                </mesh>
                {isBlowing && (
                  <group>
                    {Array.from({ length: 8 }).map((_, bi) => {
                      const by = -0.15 - (((f * 0.16 + bi * 0.25) % 1.0) * 1.5);
                      const bx = (hash(bi * 3) - 0.5) * 0.55;
                      const bz = (hash(bi * 5) - 0.5) * 0.3;
                      return (
                        <mesh key={bi} position={[bx, by, bz]}>
                          <sphereGeometry args={[0.07, 8, 8]} />
                          <meshStandardMaterial
                            color="#ffffff"
                            emissive="#bae6fd"
                            emissiveIntensity={1.0}
                          />
                        </mesh>
                      );
                    })}
                  </group>
                )}
              </group>
            </group>
          );
        })}

        <group position={[-3.8, 0.42, 1.18]}>
          <mesh>
            <boxGeometry args={[0.9, 0.6, 0.45]} />
            <meshPhysicalMaterial
              color="#059669"
              transmission={0.4}
              opacity={0.35}
              transparent
              roughness={0.1}
            />
          </mesh>
          <mesh position={[0, -0.3 + (0.55 * aftTrimLevel) / 2, 0]}>
            <boxGeometry args={[0.84, Math.max(0.04, 0.55 * aftTrimLevel), 0.4]} />
            <meshStandardMaterial
              color="#10b981"
              emissive="#047857"
              emissiveIntensity={0.7}
            />
          </mesh>
        </group>

        <group position={[3.8, 0.42, 1.18]}>
          <mesh>
            <boxGeometry args={[0.9, 0.6, 0.45]} />
            <meshPhysicalMaterial
              color="#059669"
              transmission={0.4}
              opacity={0.35}
              transparent
              roughness={0.1}
            />
          </mesh>
          <mesh position={[0, -0.3 + (0.55 * foreTrimLevel) / 2, 0]}>
            <boxGeometry args={[0.84, Math.max(0.04, 0.55 * foreTrimLevel), 0.4]} />
            <meshStandardMaterial
              color="#10b981"
              emissive="#047857"
              emissiveIntensity={0.7}
            />
          </mesh>
        </group>
      </group>

      {showSinkArrow && (
        <Arrow3D
          from={[0.0, subY + 2.7, 2.2]}
          to={[0.0, subY + 0.7, 2.2]}
          color="#ef4444"
          radius={0.14}
          headLength={0.65}
          headRadius={0.38}
        />
      )}

      {showLiftArrow && (
        <Arrow3D
          from={[0.0, subY - 1.2, 2.2]}
          to={[0.0, subY + 1.9, 2.2]}
          color="#22c55e"
          radius={0.14}
          headLength={0.65}
          headRadius={0.38}
        />
      )}

      {isVenting &&
        tankXList.map((tx, idx) => (
          <Arrow3D
            key={idx}
            from={[tx, subY + 1.25, 1.9]}
            to={[tx, subY + 2.05, 1.9]}
            color="#38bdf8"
            radius={0.07}
            headLength={0.35}
            headRadius={0.2}
          />
        ))}

      {isFlooding &&
        tankXList.map((tx, idx) => (
          <Arrow3D
            key={idx}
            from={[tx, subY - 2.1, 1.9]}
            to={[tx, subY - 1.25, 1.9]}
            color="#0284c7"
            radius={0.08}
            headLength={0.36}
            headRadius={0.22}
          />
        ))}

      {isBlowing &&
        tankXList.map((tx, idx) => (
          <Arrow3D
            key={idx}
            from={[tx, subY - 1.05, 1.9]}
            to={[tx, subY - 2.15, 1.9]}
            color="#bae6fd"
            radius={0.09}
            headLength={0.4}
            headRadius={0.24}
          />
        ))}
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
      <AbsoluteFill style={{ backgroundColor: "#0b668f" }}>
        <ThreeCanvas width={1080} height={1920} dpr={1} shadows>
          <RealStage
            elevation={26}
            azimuth={135}
            zenith="#0a6699"
            horizon="#28b5cf"
            skyBright={1.3}
            env={0.8}
            fog={null}
            center={[0, 0, 0]}
            span={35}
            far={120}
            sun={2.6}
          />
          <hemisphereLight args={["#cfefff", "#1b5a6c", 1.15]} />
          <directionalLight position={[9, 14, 11]} intensity={1.8} color="#ffffff" />
          <directionalLight position={[-6, -7, 8]} intensity={0.75} color="#38bdf8" />
          <pointLight position={[0, 2, 7]} intensity={60} distance={30} color="#e0f7fa" />
          <CameraRig
            from={cam.from}
            to={cam.to}
            ease={cam.ease ?? "inOut"}
            start={Math.max(0, start - 6)}
            end={end}
            punches={punches ?? cam.punches}
          />
          <World />
        </ThreeCanvas>
        {over}
      </AbsoluteFill>
    ),
  };
};
