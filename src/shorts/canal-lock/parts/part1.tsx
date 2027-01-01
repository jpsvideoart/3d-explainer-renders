import { Tag } from "../../../kit/Overlays";
import type { ShotDef } from "../../../kit/Shots";
import { S, move, sh, w } from "../common";

export const part1: ShotDef[] = [
  // 1. Hook: boat in lower canal, upper water towering behind gates, no ramp/crane/pump
  S(0, 16, move(sh([-10.0, 8.0, 22.0], [-1.4, 2.0, 0], 50), sh([-9.3, 7.5, 20.4], [-1.4, 2.0, 0], 50)),
    <>
      <Tag text="CLIMB UPHILL?!" at={w(4)} until={w(16)} x={50} y={10} color="#ef4444" dark={false} size={0.95} />
      <Tag text="LOWER CANAL" at={10} until={w(16)} x={27} y={60} color="#38bdf8" size={0.78} />
    </>, [w(4), w(10), w(15)]),
  // 2. Floats into the stone chamber, heavy gates close behind it
  S(16, 28, move(sh([-3.0, 9.0, 11.0], [-1.8, 0.3, 0], 46), sh([-2.6, 8.4, 10.2], [-1.5, 0.5, 0], 46)),
    <Tag text="CHAMBER" at={w(21)} until={w(28)} x={50} y={11} color="#ffd23f" size={0.95} />, [w(21), w(25)]),
  // 3. Ahead, the canal sits metres higher behind another pair of gates
  S(28, 41, move(sh([10.5, 6.8, 13.5], [2.6, 2.4, 0], 46), sh([9.5, 6.2, 12.2], [2.8, 2.4, 0], 46)),
    <Tag text="UPPER CANAL" at={w(33)} until={w(41)} x={50} y={11} color="#38bdf8" size={0.95} />, [w(33)]),
  // 4. Small sluices, called paddles, open (extreme close-up)
  S(41, 47, move(sh([-2.0, 3.6, 10.5], [3.0, 1.1, 0], 46), sh([-1.3, 3.4, 9.7], [3.0, 1.0, 0], 46)),
    <Tag text="PADDLES" at={w(45)} until={w(47)} x={50} y={11} color="#fb923c" size={0.95} />, [w(45), w(46)]),
  // 5. Water rushes in from the higher canal, driven only by gravity
  S(47, 58, move(sh([6.4, 3.6, 12.5], [1.0, 1.3, 0], 46), sh([5.4, 3.2, 11.2], [0.8, 1.4, 0], 46)),
    <Tag text="GRAVITY ONLY" at={w(54)} until={w(58)} x={50} y={11} color="#2ee66b" size={0.92} />, [w(48), w(57)]),
  // 6. Cutaway hero: chamber fills, boat floats upward with the surface
  S(58, 70, move(sh([0.4, 3.8, 16.5], [0.1, 1.6, 0], 48), sh([-0.6, 3.4, 15.2], [0.1, 1.7, 0], 48)),
    <Tag text="FLOATS UP" at={w(65)} until={w(70)} x={50} y={11} color="#ffd23f" size={0.95} />, [w(61), w(66)]),
  // 7. Both water levels match, the pressure balances
  S(70, 78, move(sh([-6.6, 5.2, 14.5], [1.2, 2.3, 0], 46), sh([-5.6, 4.8, 13.2], [1.4, 2.4, 0], 46)),
    <Tag text="LEVELS MATCH" at={w(73)} until={w(78)} x={50} y={11} color="#2ee66b" size={0.92} />, [w(74), w(77)]),
  // 8. Upper mitre gates swing open, boat sails out uphill
  S(78, 88, move(sh([7.5, 6.2, 13.5], [1.8, 2.6, 0], 46), sh([6.9, 5.8, 12.5], [2.1, 2.6, 0], 46)),
    <Tag text="MITRE GATES" at={w(80)} until={w(88)} x={50} y={11} color="#fb923c" size={0.95} />, [w(81), w(86)]),
  // 9. Finale: lifted by water alone, sailing the upper canal
  S(88, null, move(sh([-2.0, 6.8, 21.0], [3.2, 2.5, 0], 50), sh([-1.5, 6.3, 19.6], [3.3, 2.5, 0], 50)),
    <Tag text="LIFTED BY WATER" at={w(89)} until={1012} x={50} y={10} color="#2ee66b" size={0.9} />, [w(89), w(92)]),
];
