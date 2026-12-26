import { Tag } from "../../../kit/Overlays";
import type { ShotDef } from "../../../kit/Shots";
import { S, move, sh, w } from "../common";

export const part1: ShotDef[] = [
  // 1. "An airplane wing looks flat from your seat."
  // Cabin window POV looking out across the right wing; looks deceptively flat from passenger perspective.
  S(
    0,
    8,
    move(sh([0.65, 0.44, -1.8], [4.5, 0.2, 0.8], 46), sh([0.76, 0.42, -1.6], [4.8, 0.2, 0.8], 46)),
    undefined,
    undefined,
    [3.5, 0, 0],
    30,
  ),

  // 2. "But slice it open, and the top is curved"
  // Laser cutaway slices across the wing chord, revealing the true teardrop airfoil shape.
  S(
    8,
    16,
    move(sh([4.0, 2.6, 5.8], [3.8, 0.1, 0], 40), sh([3.9, 1.8, 4.8], [3.8, 0.1, 0], 38)),
    <Tag text="AIRFOIL" at={w(9)} until={w(16)} x={50} y={15} color="#38bdf8" />,
    undefined,
    [3.8, 0, 0],
    25,
  ),

  // 3. "while the bottom is almost flat."
  // Profile side view down the wing span highlighting the arched curved top vs flat bottom baseline.
  S(
    16,
    23,
    move(sh([7.2, 0.6, 0.0], [3.8, 0.1, 0.0], 36), sh([6.2, 0.4, 0.0], [3.8, 0.1, 0.0], 34)),
    <Tag text="CURVED TOP" at={w(16)} until={w(23)} x={50} y={15} color="#60a5fa" />,
    undefined,
    [3.8, 0, 0],
    20,
  ),

  // 4. "That curve is the whole trick."
  // Dynamic orbital pan around the cross-section airfoil profile aligning with aerodynamic flow axis.
  S(
    23,
    29,
    move(sh([6.2, 1.6, -2.8], [3.8, 0.2, 0.1], 38), sh([5.4, 1.2, -2.4], [3.8, 0.2, 0.1], 38)),
    <Tag text="CAMBER" at={w(24)} until={w(29)} x={50} y={15} color="#a78bfa" />,
    undefined,
    [3.8, 0, 0],
    22,
  ),

  // 5. "As the plane speeds forward, air rushes over the curved top and speeds up."
  // Streamlines activate: air flowing over the curved crest squeezes and speeds up significantly.
  S(
    29,
    43,
    move(sh([6.8, 2.2, -3.8], [3.5, 0.4, 0.4], 42), sh([5.8, 1.7, -3.2], [3.6, 0.4, 0.4], 40)),
    <Tag text="FASTER AIR" at={w(35)} until={w(43)} x={50} y={15} color="#00f2fe" />,
    undefined,
    [3.8, 0.2, 0],
    25,
  ),

  // 6. "Faster air means lower pressure above the wing."
  // Bernoulli low-pressure zone emerges as a glowing cyan suction cloud above the curve.
  S(
    43,
    51,
    move(sh([3.6, 3.4, 2.6], [3.8, 0.4, -0.1], 38), sh([3.7, 2.6, 2.2], [3.8, 0.4, -0.1], 36)),
    <Tag text="LOW PRESSURE" at={w(46)} until={w(51)} x={50} y={15} color="#00f2fe" />,
    undefined,
    [3.8, 0.3, 0],
    20,
  ),

  // 7. "Underneath, the air stays slower, so its pressure stays higher, pushing the wing up."
  // Low angle looking up at the flat wing underside: warm high pressure glow and upward push arrows.
  S(
    51,
    65,
    move(sh([5.4, -2.2, 2.4], [3.8, -0.1, 0.0], 40), sh([4.6, -1.8, 2.0], [3.8, -0.1, 0.0], 38)),
    <Tag text="HIGH PRESSURE" at={w(58)} until={w(65)} x={50} y={15} color="#f59e0b" />,
    undefined,
    [3.8, -0.2, 0],
    22,
  ),

  // 8. "The wing also tilts slightly, shoving air downward."
  // Wing pitch tilts ~6 degrees; streamlines striking underside deflect sharply downward into downwash.
  S(
    65,
    73,
    move(sh([7.2, 0.8, 1.8], [3.5, 0.2, 0.6], 42), sh([6.2, 0.6, 1.6], [3.5, 0.2, 0.6], 40)),
    <Tag text="AIR PUSHED DOWN" at={w(68)} until={w(73)} x={50} y={15} color="#fb923c" />,
    undefined,
    [3.6, 0.1, 0.5],
    24,
  ),

  // 9. "And when you push air down, the air pushes back up."
  // Newton's 3rd law: powerful upward green reaction lift force pushes back on the wing.
  S(
    73,
    84,
    move(sh([6.4, 0.4, 3.8], [3.2, 0.6, 0.0], 40), sh([5.5, 0.6, 3.2], [3.2, 0.6, 0.0], 38)),
    <Tag text="LIFT" at={w(79)} until={w(84)} x={50} y={15} color="#22c55e" />,
    undefined,
    [3.5, 0.4, 0],
    25,
  ),

  // 10. "Two pushes, one wing."
  // Pulling back to 3/4 view: Bernoulli pressure difference + Newtonian downwash reaction visible together.
  S(
    84,
    88,
    move(sh([7.8, 3.8, 5.2], [1.8, 0.4, 0.0], 44), sh([6.8, 3.2, 4.6], [1.8, 0.4, 0.0], 42)),
    <Tag text="TWO PUSHES" at={w(84)} until={w(88)} x={50} y={15} color="#38bdf8" />,
    undefined,
    [2.0, 0.3, 0],
    32,
  ),

  // 11. "Speed up enough, and that lift beats the weight of the whole plane."
  // Full aircraft view: green LIFT vector overtakes red WEIGHT vector; airliner rises gracefully into the clouds.
  S(
    88,
    101,
    move(sh([-8.5, 3.2, -10.5], [0.0, 0.6, 0.0], 44), sh([-7.2, 2.6, -9.2], [0.0, 0.8, 0.5], 42)),
    <Tag text="LIFT > WEIGHT" at={w(93)} until={w(101)} x={50} y={15} color="#22c55e" />,
    undefined,
    [0, 0.5, 0],
    45,
  ),

  // 12. "That is why the wing is curved:"
  // Cinematic arc panning along the gleaming curved leading edge cutting cleanly through the sky.
  S(
    101,
    108,
    move(sh([4.8, 1.4, -5.6], [2.2, 0.1, -0.8], 40), sh([3.6, 1.1, -4.8], [2.2, 0.1, -0.8], 38)),
    <Tag text="AERODYNAMIC CURVE" at={w(104)} until={w(108)} x={50} y={15} color="#60a5fa" />,
    undefined,
    [2.5, 0, -1],
    28,
  ),

  // 13. "It turns rushing air into a giant invisible hand, holding the plane in the sky."
  // Hero finale: glowing aerodynamic lift cradle ("giant invisible hand") holds the airliner in flight.
  S(
    108,
    null,
    move(sh([0.0, -3.8, -18.5], [0.0, 1.2, 1.0], 46), sh([-4.2, 1.8, -14.8], [0.0, 0.6, 2.5], 44)),
    <Tag text="THE CURVE = LIFT" at={w(114)} until={1140} x={50} y={15} color="#38bdf8" />,
    undefined,
    [0, 0.5, 0],
    55,
  ),
];
