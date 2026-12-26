import { Tag } from "../../../kit/Overlays";
import type { ShotDef } from "../../../kit/Shots";
import { S, move, sh, w } from "../common";

export const part1: ShotDef[] = [
  // 1. "An airplane wing looks flat from your seat."
  // Whole-plane front-quarter view: angled to fit 24-unit span & fuselage in 9:16 frame cleanly.
  S(
    0,
    8,
    move(sh([-14.2, 8.2, -46.5], [-1.5, 0.6, 0.5], 46), sh([-13.0, 7.2, -44.0], [-1.5, 0.6, 0.5], 48)),
    undefined,
    undefined,
    [3.5, 0, 0],
    30,
  ),

  // 2. "But slice it open, and the top is curved"
  // Cutaway with airplane context: fuselage and cabin windows framed in background behind wing chord.
  S(
    8,
    16,
    move(sh([7.5, 6.5, 8.5], [2.2, 0.3, 0.0], 40), sh([6.8, 5.5, 7.5], [2.2, 0.3, 0.0], 38)),
    <Tag text="AIRFOIL" at={w(9)} until={w(16)} x={50} y={15} color="#38bdf8" />,
    undefined,
    [3.8, 0, 0],
    25,
  ),

  // 3. "while the bottom is almost flat."
  // Profile view showing top curve vs flat bottom, pulled back to keep fuselage & wing root visible.
  S(
    16,
    23,
    move(sh([12.5, 4.0, 7.5], [2.2, 0.2, 0.0], 36), sh([11.0, 3.2, 6.5], [2.2, 0.2, 0.0], 34)),
    <Tag text="CURVED TOP" at={w(16)} until={w(23)} x={50} y={15} color="#60a5fa" />,
    undefined,
    [3.8, 0, 0],
    20,
  ),

  // 4. "That curve is the whole trick."
  // Camber view framed with engine nacelle & fuselage wall providing clear airplane scale.
  S(
    23,
    29,
    move(sh([10.5, 5.5, -8.5], [2.4, 0.3, 0.0], 38), sh([9.2, 4.5, -7.5], [2.4, 0.3, 0.0], 38)),
    <Tag text="CAMBER" at={w(24)} until={w(29)} x={50} y={15} color="#a78bfa" />,
    undefined,
    [3.8, 0, 0],
    22,
  ),

  // 5. "As the plane speeds forward, air rushes over the curved top and speeds up."
  // Airflow over upper curve, offset toward fuselage so windows and wing root structure read clearly.
  S(
    29,
    43,
    move(sh([9.8, 6.0, -8.5], [2.2, 0.4, 0.2], 40), sh([8.5, 5.0, -7.2], [2.2, 0.4, 0.2], 38)),
    <Tag text="FASTER AIR" at={w(35)} until={w(43)} x={50} y={15} color="#00f2fe" />,
    undefined,
    [3.8, 0.2, 0],
    25,
  ),

  // 6. "Faster air means lower pressure above the wing."
  // Low pressure zone above orange wing, angled to reveal fuselage top & cabin window row.
  S(
    43,
    51,
    move(sh([7.2, 9.5, 7.0], [2.0, 0.4, -0.1], 38), sh([6.2, 8.0, 5.8], [2.0, 0.4, -0.1], 36)),
    <Tag text="LOW PRESSURE" at={w(46)} until={w(51)} x={50} y={15} color="#00f2fe" />,
    undefined,
    [3.8, 0.3, 0],
    20,
  ),

  // 7. "Underneath, the air stays slower, so its pressure stays higher, pushing the wing up."
  // Underside angle showing high pressure, keeping engine nacelle, fuselage belly & window edge in frame.
  S(
    51,
    65,
    move(sh([8.8, -7.0, 7.5], [1.8, -0.2, 0.0], 40), sh([7.5, -5.8, 6.2], [1.8, -0.2, 0.0], 38)),
    <Tag text="HIGH PRESSURE" at={w(58)} until={w(65)} x={50} y={15} color="#f59e0b" />,
    undefined,
    [3.8, -0.2, 0],
    22,
  ),

  // 8. "The wing also tilts slightly, shoving air downward."
  // Wing pitch tilt with downwash, framed to keep engine mount and fuselage side recognizable.
  S(
    65,
    73,
    move(sh([10.5, 4.5, 6.5], [2.2, 0.2, 0.4], 40), sh([9.0, 3.6, 5.2], [2.2, 0.2, 0.4], 38)),
    <Tag text="AIR PUSHED DOWN" at={w(68)} until={w(73)} x={50} y={15} color="#fb923c" />,
    undefined,
    [3.6, 0.1, 0.5],
    24,
  ),

  // 9. "And when you push air down, the air pushes back up."
  // Newton 3rd law reaction force vector with clear airplane body context behind wing root.
  S(
    73,
    84,
    move(sh([10.0, 4.2, 8.5], [2.0, 0.5, 0.0], 40), sh([8.5, 3.4, 7.0], [2.0, 0.5, 0.0], 38)),
    <Tag text="LIFT" at={w(79)} until={w(84)} x={50} y={15} color="#22c55e" />,
    undefined,
    [3.5, 0.4, 0],
    25,
  ),

  // 10. "Two pushes, one wing."
  // Medium wide shot showing both push mechanisms while anchoring wing to white fuselage.
  S(
    84,
    88,
    move(sh([11.5, 8.5, 11.0], [1.2, 0.4, 0.0], 42), sh([9.8, 7.0, 9.2], [1.2, 0.4, 0.0], 40)),
    <Tag text="TWO PUSHES" at={w(84)} until={w(88)} x={50} y={15} color="#38bdf8" />,
    undefined,
    [2.0, 0.3, 0],
    32,
  ),

  // 11. "Speed up enough, and that lift beats the weight of the whole plane."
  // Full aircraft hero shot: front-quarter angle fitting full wingspan into vertical 9:16 frame.
  S(
    88,
    101,
    move(sh([-14.5, 8.5, -47.0], [-1.5, 0.6, 0.5], 46), sh([-13.2, 7.4, -44.2], [-1.4, 0.7, 0.5], 48)),
    <Tag text="LIFT > WEIGHT" at={w(93)} until={w(101)} x={50} y={15} color="#22c55e" />,
    undefined,
    [0, 0.5, 0],
    45,
  ),

  // 12. "That is why the wing is curved:"
  // Dynamic arc along leading edge showing curve transitioning into airplane fuselage.
  S(
    101,
    108,
    move(sh([8.5, 4.8, -10.5], [1.5, 0.2, -0.5], 38), sh([7.2, 4.0, -9.0], [1.5, 0.2, -0.5], 36)),
    <Tag text="AERODYNAMIC CURVE" at={w(104)} until={w(108)} x={50} y={15} color="#60a5fa" />,
    undefined,
    [2.5, 0, -1],
    28,
  ),

  // 13. "It turns rushing air into a giant invisible hand, holding the plane in the sky."
  // Hero finale: complete airliner cleanly framed within 9:16 vertical view supported by lift.
  S(
    108,
    null,
    move(sh([-14.0, 8.0, -46.0], [-1.5, 0.6, 0.5], 46), sh([-12.8, 7.0, -43.8], [-1.5, 0.6, 0.5], 48)),
    <Tag text="THE CURVE = LIFT" at={w(114)} until={1140} x={50} y={15} color="#38bdf8" />,
    undefined,
    [0, 0.5, 0],
    55,
  ),
];