import * as THREE from "three";
import React, { useMemo } from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { CameraRig, type Ease, type Shot } from "../../kit/Camera";
import type { ShotDef } from "../../kit/Shots";
import { RealStage } from "../../kit/real/Stage";

const WORD_FRAMES = [
  16, 26, 34, 41, 52, 62, 71, 92, 105, 118, 124, 132, 138, 145, 166, 179,
  190, 195, 199, 205, 220, 226, 238, 250, 258, 269, 275, 295, 304, 313, 325, 343,
  348, 365, 372, 378, 383, 392, 406, 416, 429, 440, 449, 459, 464, 470, 475, 478,
  487, 503, 515, 524, 531, 547, 563, 569, 575, 592, 601, 607, 611, 625, 642, 647,
  656, 671, 682, 701, 718, 737, 742, 748, 753, 759, 766, 777, 785, 800, 815, 824,
  835, 841, 849, 871, 879, 897, 907, 922, 935, 950, 970, 980, 984, 992, 1009,
  1024, 1034, 1039, 1047,
];

export const w = (n: number) => WORD_FRAMES[Math.min(n, WORD_FRAMES.length - 1)];
export const END = 1095;

export type V3 = [number, number, number];
export type Cam = { from: Shot; to: Shot; ease?: Ease; punches?: number[] };

export const sh = (pos: V3, look: V3, fov = 42): Shot => ({ pos, look, fov });
export const move = (from: Shot, to: Shot, ease: Ease = "inOut", punches?: number[]): Cam => ({
  from,
  to,
  ease,
  punches,
});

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
      <AbsoluteFill style={{ backgroundColor: "#4aa8d8" }}>
        <ThreeCanvas width={1080} height={1920} dpr={1} shadows>
          <RealStage
            elevation={28}
            azimuth={130}
            zenith="#0d56b8"
            horizon="#7cc7ea"
            skyBright={1.08}
            env={0.85}
            fog={null}
            center={[0, 0.5, 0]}
            span={40}
            far={140}
            sun={2.6}
          />
          <hemisphereLight args={["#eaf6ff", "#3a7a6a", 1.15]} />
          <directionalLight position={[10, 15, 12]} intensity={1.7} />
          <directionalLight position={[-6, -6, 10]} intensity={0.7} color="#40e0d0" />
          <pointLight position={[0, 3, 9]} intensity={50} distance={34} />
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

const getCableY = (x: number): number => {
  const absX = Math.abs(x);
  if (absX <= 6.5) {
    return 1.15 + 4.5 * Math.pow(absX / 6.5, 2);
  } else {
    const t = (absX - 6.5) / (10.9 - 6.5);
    return 5.65 * (1 - t) + -0.7 * t - 0.4 * Math.sin(t * Math.PI);
  }
};

const HANGER_X_MAIN = Array.from({ length: 12 }, (_, i) => -5.94 + i * 1.08);
const HANGER_X_SIDE = [-9.8, -8.7, -7.6, 7.6, 8.7, 9.8];
const HANGER_X_ALL = [...HANGER_X_SIDE.slice(0, 3), ...HANGER_X_MAIN, ...HANGER_X_SIDE.slice(3)];

const CAR_DEFS = [
  { color: "#e74c3c", z: -0.72, dir: 1, speed: 0.055, offset: 0 },
  { color: "#f1c40f", z: -0.72, dir: 1, speed: 0.052, offset: 6.5 },
  { color: "#1abc9c", z: -0.72, dir: 1, speed: 0.058, offset: 13.0 },
  { color: "#3498db", z: -0.72, dir: 1, speed: 0.054, offset: 19.5 },
  { color: "#ecf0f1", z: 0.72, dir: -1, speed: 0.055, offset: 3.2 },
  { color: "#e67e22", z: 0.72, dir: -1, speed: 0.053, offset: 9.8 },
  { color: "#9b59b6", z: 0.72, dir: -1, speed: 0.057, offset: 16.2 },
];

const Arrow3D: React.FC<{
  position: V3;
  rotation?: V3;
  scale?: number;
  color?: string;
  opacity?: number;
}> = ({ position, rotation = [0, 0, 0], scale = 1, color = "#ff2200", opacity = 1 }) => {
  if (opacity <= 0.01) return null;
  return (
    <group position={position} rotation={rotation} scale={[scale, scale, scale]}>
      <mesh position={[0, -0.35, 0]}>
        <cylinderGeometry args={[0.07, 0.07, 0.7, 12]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.8}
          transparent
          opacity={opacity}
        />
      </mesh>
      <mesh position={[0, 0.15, 0]}>
        <coneGeometry args={[0.18, 0.35, 12]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={1.0}
          transparent
          opacity={opacity}
        />
      </mesh>
    </group>
  );
};

export const World: React.FC = () => {
  const frame = useCurrentFrame();

  const bounceAmp =
    0.015 +
    interpolate(frame, [166, 195, 226], [0, 0.03, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  const deckYOffset = Math.sin(frame * 0.18) * bounceAmp;

  const hDeck = interpolate(frame, [166, 179, 210, 226], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const hCarsArrow = interpolate(frame, [179, 190, 220, 226], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const hHangers =
    interpolate(frame, [258, 269, 335, 348], [0, 1, 1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }) +
    interpolate(frame, [835, 841, 860, 871], [0, 1, 1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  const hHangerArrow = interpolate(frame, [226, 250, 335, 348], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const hCable =
    interpolate(frame, [416, 429, 490, 503], [0, 1, 1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }) +
    interpolate(frame, [849, 855, 885, 897], [0, 1, 1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  const hTower =
    interpolate(frame, [503, 524, 600, 611], [0, 1, 1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }) +
    interpolate(frame, [879, 885, 910, 922], [0, 1, 1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  const hFoundation = interpolate(frame, [601, 607, 635, 642], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const hInward = interpolate(frame, [625, 642, 682, 701], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const hAnchor =
    interpolate(frame, [748, 759, 825, 835], [0, 1, 1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }) +
    interpolate(frame, [907, 915, 950, 970], [0, 1, 1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });

  const anchorCutawayOpacity = interpolate(frame, [737, 748, 815, 840], [1, 0.25, 0.25, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const hFinale = interpolate(frame, [970, 992, 1095], [0, 0.8, 0.8], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const curvePointsLeft = useMemo(
    () => [
      new THREE.Vector3(-10.9, -0.7, -1.55),
      new THREE.Vector3(-8.7, 2.1, -1.55),
      new THREE.Vector3(-6.5, 5.65, -1.55),
      new THREE.Vector3(-4.33, 3.6, -1.55),
      new THREE.Vector3(-2.16, 1.9, -1.55),
      new THREE.Vector3(0, 1.15, -1.55),
      new THREE.Vector3(2.16, 1.9, -1.55),
      new THREE.Vector3(4.33, 3.6, -1.55),
      new THREE.Vector3(6.5, 5.65, -1.55),
      new THREE.Vector3(8.7, 2.1, -1.55),
      new THREE.Vector3(10.9, -0.7, -1.55),
    ],
    []
  );

  const curvePointsRight = useMemo(
    () => curvePointsLeft.map((p) => new THREE.Vector3(p.x, p.y, 1.55)),
    [curvePointsLeft]
  );

  const curveLeft = useMemo(
    () => new THREE.CatmullRomCurve3(curvePointsLeft),
    [curvePointsLeft]
  );
  const curveRight = useMemo(
    () => new THREE.CatmullRomCurve3(curvePointsRight),
    [curvePointsRight]
  );

  const tubeGeoLeft = useMemo(
    () => new THREE.TubeGeometry(curveLeft, 64, 0.14, 12, false),
    [curveLeft]
  );
  const tubeGeoRight = useMemo(
    () => new THREE.TubeGeometry(curveRight, 64, 0.14, 12, false),
    [curveRight]
  );

  const pulseT = ((frame * 0.015) % 1);
  const pulsePosLeft = curveLeft.getPoint(pulseT);
  const pulsePosRight = curveRight.getPoint(pulseT);
  const showCablePulse = hCable > 0.1 || hFinale > 0.1;

  return (
    <group>
      {/* 1. DECK STRUCTURE */}
      <group position={[0, deckYOffset, 0]}>
        {/* Asphalt Deck Surface */}
        <mesh position={[0, -0.02, 0]}>
          <boxGeometry args={[23.0, 0.06, 3.0]} />
          <meshStandardMaterial color="#2b3440" roughness={0.8} />
        </mesh>

        {/* Steel Edge / Truss Beams */}
        <mesh position={[0, -0.22, -1.48]}>
          <boxGeometry args={[23.0, 0.44, 0.12]} />
          <meshStandardMaterial
            color="#e8490f"
            emissive="#ff5500"
            emissiveIntensity={hDeck * 0.8 + hFinale * 0.4}
            metalness={0.4}
            roughness={0.3}
          />
        </mesh>
        <mesh position={[0, -0.22, 1.48]}>
          <boxGeometry args={[23.0, 0.44, 0.12]} />
          <meshStandardMaterial
            color="#e8490f"
            emissive="#ff5500"
            emissiveIntensity={hDeck * 0.8 + hFinale * 0.4}
            metalness={0.4}
            roughness={0.3}
          />
        </mesh>

        {/* Deck Bottom Plate */}
        <mesh position={[0, -0.42, 0]}>
          <boxGeometry args={[23.0, 0.06, 2.9]} />
          <meshStandardMaterial color="#3a4555" metalness={0.5} />
        </mesh>

        {/* Lane Lines */}
        {Array.from({ length: 19 }, (_, i) => -10.8 + i * 1.2).map((x, i) => (
          <mesh key={`dash-${i}`} position={[x, 0.01, 0]}>
            <boxGeometry args={[0.6, 0.01, 0.1]} />
            <meshStandardMaterial color="#ffffff" />
          </mesh>
        ))}
        <mesh position={[0, 0.01, -1.25]}>
          <boxGeometry args={[23.0, 0.01, 0.08]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
        <mesh position={[0, 0.01, 1.25]}>
          <boxGeometry args={[23.0, 0.01, 0.08]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>

        {/* Guard Rails */}
        {[-1.42, 1.42].map((z, zi) => (
          <group key={`rail-side-${zi}`}>
            <mesh position={[0, 0.25, z]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.03, 0.03, 23.0, 8]} />
              <meshStandardMaterial color="#d7dee8" metalness={0.8} roughness={0.2} />
            </mesh>
            {Array.from({ length: 24 }, (_, i) => -11.0 + i * 0.95).map((px, pi) => (
              <mesh key={`post-${zi}-${pi}`} position={[px, 0.125, z]}>
                <cylinderGeometry args={[0.02, 0.02, 0.25, 8]} />
                <meshStandardMaterial color="#a0acba" metalness={0.7} />
              </mesh>
            ))}
          </group>
        ))}

        {/* CARS ON DECK */}
        {CAR_DEFS.map((car, i) => {
          const span = 21.0;
          const dist = (car.offset + car.dir * frame * car.speed) % span;
          const carX = dist < 0 ? dist + span - 10.5 : dist - 10.5;
          const rotY = car.dir === 1 ? 0 : Math.PI;

          return (
            <group key={`car-${i}`} position={[carX, 0.3, car.z]} rotation={[0, rotY, 0]} scale={1.3}>
              {/* Car Body */}
              <mesh position={[0, 0.08, 0]}>
                <boxGeometry args={[0.85, 0.22, 0.46]} />
                <meshStandardMaterial color={car.color} roughness={0.2} metalness={0.3} />
              </mesh>
              {/* Cabin */}
              <mesh position={[-0.06, 0.25, 0]}>
                <boxGeometry args={[0.45, 0.2, 0.42]} />
                <meshStandardMaterial color="#1a2530" roughness={0.1} metalness={0.8} />
              </mesh>
              {/* Wheels */}
              {[-0.26, 0.26].map((wx, wxi) =>
                [-0.22, 0.22].map((wz, wzi) => (
                  <mesh
                    key={`wh-${wxi}-${wzi}`}
                    position={[wx, 0.05, wz]}
                    rotation={[Math.PI / 2, 0, 0]}
                  >
                    <cylinderGeometry args={[0.09, 0.09, 0.06, 12]} />
                    <meshStandardMaterial color="#111111" roughness={0.9} />
                  </mesh>
                ))
              )}
              {/* Headlights */}
              <mesh position={[0.43, 0.1, -0.15]}>
                <sphereGeometry args={[0.035, 8, 8]} />
                <meshStandardMaterial color="#ffffaa" emissive="#ffffcc" emissiveIntensity={1.2} />
              </mesh>
              <mesh position={[0.43, 0.1, 0.15]}>
                <sphereGeometry args={[0.035, 8, 8]} />
                <meshStandardMaterial color="#ffffaa" emissive="#ffffcc" emissiveIntensity={1.2} />
              </mesh>
            </group>
          );
        })}
      </group>

      {/* 2. TOWERS AT X = -6.5 AND X = +6.5 */}
      {[-6.5, 6.5].map((tx, ti) => (
        <group key={`tower-${ti}`} position={[tx, 0, 0]}>
          {/* Vertical Legs */}
          {[-1.55, 1.55].map((tz, tzi) => (
            <group key={`leg-${ti}-${tzi}`} position={[0, 0.7, tz]}>
              {/* Main Leg Body */}
              <mesh>
                <boxGeometry args={[0.85, 9.4, 0.85]} />
                <meshStandardMaterial
                  color="#e8490f"
                  emissive="#ff5500"
                  emissiveIntensity={hTower * 0.7 + hFinale * 0.3}
                  roughness={0.35}
                  metalness={0.3}
                />
              </mesh>
              {/* Decorative Banding Seams */}
              {[-2.8, -0.9, 1.0, 2.9].map((sy, si) => (
                <mesh key={`seam-${si}`} position={[0, sy, 0]}>
                  <boxGeometry args={[0.89, 0.08, 0.89]} />
                  <meshStandardMaterial color="#b83404" metalness={0.5} />
                </mesh>
              ))}
              {/* Saddle Blocks at Top */}
              <mesh position={[0, 4.8, 0]}>
                <boxGeometry args={[1.1, 0.35, 1.0]} />
                <meshStandardMaterial color="#2c3540" metalness={0.8} roughness={0.2} />
              </mesh>
            </group>
          ))}

          {/* Horizontal Cross Beams */}
          {[1.6, 3.2, 4.8].map((by, bi) => (
            <mesh key={`beam-${bi}`} position={[0, by, 0]}>
              <boxGeometry args={[0.7, 0.55, 3.95]} />
              <meshStandardMaterial
                color="#e8490f"
                emissive="#ff5500"
                emissiveIntensity={hTower * 0.7 + hFinale * 0.3}
                roughness={0.35}
                metalness={0.3}
              />
            </mesh>
          ))}
        </group>
      ))}

      {/* 3. CONCRETE FOUNDATIONS / PIERS (Towers Only) */}
      {[-6.5, 6.5].map((fx, fi) => (
        <group key={`pier-${fi}`} position={[fx, -4.3, 0]}>
          {/* Upper Pier Block */}
          <mesh>
            <boxGeometry args={[2.6, 1.6, 4.6]} />
            <meshStandardMaterial
              color="#b3a284"
              emissive="#ffddaa"
              emissiveIntensity={hFoundation * 0.8 + hFinale * 0.3}
              roughness={0.85}
            />
          </mesh>
          {/* Lower Footing Slab */}
          <mesh position={[0, -0.9, 0]}>
            <boxGeometry args={[3.2, 0.6, 5.2]} />
            <meshStandardMaterial color="#b5a993" roughness={0.9} />
          </mesh>
        </group>
      ))}

      {/* 4. MAIN CABLES */}
      <mesh geometry={tubeGeoLeft}>
        <meshStandardMaterial
          color={hInward > 0.1 ? "#ff3322" : "#e8490f"}
          emissive={hInward > 0.1 ? "#ff1100" : "#ffbb00"}
          emissiveIntensity={hCable * 0.9 + hInward * 0.7 + hFinale * 0.4}
          roughness={0.25}
          metalness={0.5}
        />
      </mesh>
      <mesh geometry={tubeGeoRight}>
        <meshStandardMaterial
          color={hInward > 0.1 ? "#ff3322" : "#e8490f"}
          emissive={hInward > 0.1 ? "#ff1100" : "#ffbb00"}
          emissiveIntensity={hCable * 0.9 + hInward * 0.7 + hFinale * 0.4}
          roughness={0.25}
          metalness={0.5}
        />
      </mesh>

      {/* Cable Bands at Hanger Attachments */}
      {HANGER_X_ALL.map((hx, hi) => {
        const cy = getCableY(hx);
        return (
          <React.Fragment key={`band-wrap-${hi}`}>
            {[-1.55, 1.55].map((z, zi) => (
              <mesh key={`band-${hi}-${zi}`} position={[hx, cy, z]} rotation={[0, Math.PI / 2, 0]}>
                <torusGeometry args={[0.165, 0.028, 8, 16]} />
                <meshStandardMaterial color="#2c3540" metalness={0.8} />
              </mesh>
            ))}
          </React.Fragment>
        );
      })}

      {/* 5. HANGERS / SUSPENDERS */}
      {HANGER_X_ALL.map((hx, hi) => {
        const cy = getCableY(hx);
        const deckY = deckYOffset;
        const hangerHeight = cy - deckY;
        const centerY = deckY + hangerHeight / 2;

        return (
          <React.Fragment key={`hanger-pair-${hi}`}>
            {[-1.55, 1.55].map((z, zi) => (
              <group key={`hanger-${hi}-${zi}`}>
                {/* Hanger Vertical Cylinder */}
                <mesh position={[hx, centerY, z]}>
                  <cylinderGeometry args={[0.045, 0.045, hangerHeight, 8]} />
                  <meshStandardMaterial
                    color={hHangers > 0.1 ? "#fff5aa" : "#d7dee8"}
                    emissive="#ffee00"
                    emissiveIntensity={hHangers * 1.2 + hFinale * 0.4}
                    metalness={0.8}
                    roughness={0.2}
                  />
                </mesh>
                {/* Deck Connection Clamp */}
                <mesh position={[hx, deckY + 0.04, z]}>
                  <boxGeometry args={[0.14, 0.08, 0.14]} />
                  <meshStandardMaterial color="#3a4555" metalness={0.7} />
                </mesh>
              </group>
            ))}
          </React.Fragment>
        );
      })}

      {/* 6. ANCHORAGES AT X = -11.0 AND X = +11.0 */}
      {[-11.0, 11.0].map((ax, ai) => {
        const sign = ax > 0 ? 1 : -1;
        return (
          <group key={`anch-group-${ai}`} position={[ax, -1.1, 0]}>
            {/* Stepped Concrete Tiers */}
            <mesh position={[0, -0.6, 0]}>
              <boxGeometry args={[2.8, 1.4, 4.8]} />
              <meshStandardMaterial color="#9d8a6d" roughness={0.85} />
            </mesh>
            <mesh position={[0, 0.3, 0]}>
              <boxGeometry args={[2.4, 1.2, 4.4]} />
              <meshStandardMaterial
                color="#b3a284"
                emissive="#ffddaa"
                emissiveIntensity={hAnchor * 0.7 + hFinale * 0.3}
                roughness={0.85}
                transparent
                opacity={anchorCutawayOpacity}
              />
            </mesh>

            {/* Inner Glowing Cable Strands (Cutaway view) */}
            {[-1.55, 1.55].map((z, zi) =>
              Array.from({ length: 4 }).map((_, si) => {
                const sOffset = (si - 1.5) * 0.3;
                return (
                  <mesh
                    key={`strand-${zi}-${si}`}
                    position={[-sign * 0.4, 0.2 + sOffset * 0.2, z + sOffset * 0.4]}
                    rotation={[0, 0, sign * (0.3 + si * 0.08)]}
                  >
                    <cylinderGeometry args={[0.03, 0.03, 1.2, 8]} />
                    <meshStandardMaterial
                      color="#ffaa00"
                      emissive="#ffbb00"
                      emissiveIntensity={1.5}
                    />
                  </mesh>
                );
              })
            )}

            {/* Splay Plate at Cable Entry */}
            {[-1.55, 1.55].map((z, zi) => (
              <mesh key={`splay-${zi}`} position={[-sign * 1.1, 0.85, z]}>
                <boxGeometry args={[0.4, 0.3, 0.4]} />
                <meshStandardMaterial color="#2c3540" metalness={0.8} />
              </mesh>
            ))}
          </group>
        );
      })}

      {/* 7. ANIMATED OVERLAYS & ARROW HIGHLIGHTS */}
      {/* Deck Downward Load Arrows (w15-w22) */}
      {[-4.0, 0, 4.0].map((ax, i) => (
        <Arrow3D
          key={`arrow-car-${i}`}
          position={[ax, 2.2 + deckYOffset, 0]}
          rotation={[Math.PI, 0, 0]}
          scale={1.2}
          color="#ff3322"
          opacity={hCarsArrow}
        />
      ))}

      {/* Hangers Upward Tension Arrows (w22-w32) */}
      {[-1.08, 1.08].map((hx, i) => (
        <Arrow3D
          key={`arrow-hanger-${i}`}
          position={[hx, 1.8 + Math.sin(frame * 0.1 + i) * 0.2, 1.8]}
          rotation={[0, 0, 0]}
          scale={1.1}
          color="#ffea00"
          opacity={hHangerArrow}
        />
      ))}

      {/* Inward Cable Pull Horizontal Arrows (w61-w68) */}
      <Arrow3D
        position={[-3.1, 3.15, 2.2]}
        rotation={[0, 0, -Math.PI / 2]}
        scale={2.0}
        color="#ff2200"
        opacity={hInward}
      />
      <Arrow3D
        position={[3.1, 3.15, 2.2]}
        rotation={[0, 0, Math.PI / 2]}
        scale={2.0}
        color="#ff2200"
        opacity={hInward}
      />

      {/* Tower Compression Arrows (w51-w60) */}
      {[-6.5, 6.5].map((tx, i) => (
        <Arrow3D
          key={`arrow-tower-${i}`}
          position={[tx, 4.2, 2.2]}
          rotation={[Math.PI, 0, 0]}
          scale={1.8}
          color="#ff5500"
          opacity={interpolate(frame, [524, 547, 600, 611], [0, 1, 1, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          })}
        />
      ))}

      {/* Pulse Spheres Travelling Along Cables */}
      {showCablePulse && (
        <>
          <mesh position={[pulsePosLeft.x, pulsePosLeft.y, pulsePosLeft.z]}>
            <sphereGeometry args={[0.22, 16, 16]} />
            <meshStandardMaterial color="#ffee00" emissive="#ffee00" emissiveIntensity={2.0} />
          </mesh>
          <mesh position={[pulsePosRight.x, pulsePosRight.y, pulsePosRight.z]}>
            <sphereGeometry args={[0.22, 16, 16]} />
            <meshStandardMaterial color="#ffee00" emissive="#ffee00" emissiveIntensity={2.0} />
          </mesh>
        </>
      )}

      {/* 8. ENVIRONMENT & BACKGROUND */}
      {/* Water Body */}
      <mesh position={[0, -4.6, 0]}>
        <boxGeometry args={[65, 0.5, 45]} />
        <meshStandardMaterial color="#07779e" roughness={0.15} metalness={0.2} />
      </mesh>

      {/* Animated Foam Bumps */}
      {Array.from({ length: 16 }).map((_, i) => {
        const wx = -25 + (i * 3.7) % 50;
        const wz = -15 + ((i * 7.3) % 30);
        const wy = -4.33 + Math.sin(frame * 0.08 + i) * 0.03;
        return (
          <mesh key={`foam-${i}`} position={[wx, wy, wz]}>
            <sphereGeometry args={[0.45, 8, 8]} />
            <meshStandardMaterial color="#ffffff" transparent opacity={0.6} />
          </mesh>
        );
      })}

      {/* Drifting Sailboat */}
      <group
        position={[
          1.5 + Math.sin(frame * 0.015) * 0.6,
          -4.3,
          -6.0 + Math.cos(frame * 0.01) * 0.4,
        ]}
      >
        <mesh position={[0, 0.08, 0]}>
          <boxGeometry args={[0.9, 0.2, 0.35]} />
          <meshStandardMaterial color="#ffffff" roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.6, 0]}>
          <cylinderGeometry args={[0.02, 0.02, 1.0, 8]} />
          <meshStandardMaterial color="#554433" />
        </mesh>
        <mesh position={[0.15, 0.65, 0]} rotation={[0.1, 0, -0.1]}>
          <coneGeometry args={[0.3, 0.8, 3]} />
          <meshStandardMaterial color="#f8f9fa" roughness={0.2} />
        </mesh>
      </group>

      {/* Shoreline Hills */}
      <mesh position={[-16, -3.2, -6]} scale={[1.3, 0.7, 1.3]}>
        <sphereGeometry args={[6, 16, 16]} />
        <meshStandardMaterial color="#2e9e4f" roughness={0.9} />
      </mesh>
      <mesh position={[16, -3.2, -6]} scale={[1.3, 0.7, 1.3]}>
        <sphereGeometry args={[6, 16, 16]} />
        <meshStandardMaterial color="#2e9e4f" roughness={0.9} />
      </mesh>
      {/* Sandy Shores */}
      <mesh position={[-13.5, -4.3, 0]}>
        <boxGeometry args={[4.0, 0.45, 30]} />
        <meshStandardMaterial color="#e0cfab" roughness={0.95} />
      </mesh>
      <mesh position={[13.5, -4.3, 0]}>
        <boxGeometry args={[4.0, 0.45, 30]} />
        <meshStandardMaterial color="#e0cfab" roughness={0.95} />
      </mesh>

      {/* Background Clouds */}
      {[
        [-12, 10, -14],
        [-2, 11, -16],
        [10, 9.5, -13],
      ].map((cp, ci) => (
        <group key={`cloud-${ci}`} position={[cp[0] + Math.sin(frame * 0.005 + ci) * 0.5, cp[1], cp[2]]}>
          <mesh position={[0, 0, 0]}><sphereGeometry args={[1.2, 12, 12]} /><meshStandardMaterial color="#ffffff" roughness={0.9} /></mesh>
          <mesh position={[0.9, -0.2, 0]}><sphereGeometry args={[0.9, 12, 12]} /><meshStandardMaterial color="#ffffff" roughness={0.9} /></mesh>
          <mesh position={[-0.9, -0.2, 0]}><sphereGeometry args={[0.9, 12, 12]} /><meshStandardMaterial color="#ffffff" roughness={0.9} /></mesh>
        </group>
      ))}

      {/* Sun Glow */}
      <mesh position={[18, 20, -18]}>
        <sphereGeometry args={[2.5, 16, 16]} />
        <meshStandardMaterial color="#fff3cc" emissive="#ffddaa" emissiveIntensity={2.5} />
      </mesh>
    </group>
  );
};