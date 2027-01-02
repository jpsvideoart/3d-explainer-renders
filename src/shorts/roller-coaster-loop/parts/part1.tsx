import { Tag } from "../../../kit/Overlays";
import type { ShotDef } from "../../../kit/Shots";
import { S, move, sh, w } from "../common";

export const part1: ShotDef[] = [
  // 1. Hook: train upside down at the top of the teardrop loop, gravity pulling down
  S(0, 18, move(sh([-6.0, 6.8, 13.8], [0, 4.7, 0], 50), sh([-5.4, 6.5, 12.8], [0, 4.9, 0], 50)),
    <Tag text="WHY NO FALL?" at={w(13)} until={w(18)} x={50} y={10} color="#ef4444" dark={false} size={0.95} />, [w(6), w(12)]),
  // 2. Speed helps: train presses into the curved track, track pushes it around
  S(18, 37, move(sh([8.2, 4.9, 13.6], [0, 4.1, 0], 50), sh([7.5, 4.6, 12.6], [0, 4.1, 0], 50)),
    <Tag text="SPEED HELPS" at={w(18)} until={w(37)} x={50} y={10} color="#ffd23f" size={0.95} />, [w(24), w(32)]),
  // 3. But that is not the whole secret. Look closer.
  S(37, 46, move(sh([-4.5, 8.4, 12.5], [0, 6.9, 0], 46), sh([-3.8, 8.1, 11.2], [0, 7.0, 0], 46)),
    <Tag text="NOT THE SECRET" at={w(40)} until={w(46)} x={50} y={11} color="#fb923c" size={0.92} />, [w(43), w(45)]),
  // 4. Cutaway hero: giant bogie model wraps the rail, three sets of wheels
  S(46, 57, move(sh([4.8, 4.4, 14.5], [0, 2.4, 5.6], 46), sh([4.2, 4.1, 13.4], [0, 2.4, 5.6], 46)),
    <Tag text="THREE WHEEL SETS" at={w(53)} until={w(57)} x={50} y={11} color="#ffd23f" size={0.92} />, [w(48), w(53)]),
  // 5. Road wheels roll on top and carry the weight
  S(57, 66, move(sh([4.4, 5.2, 13.2], [0, 2.9, 5.6], 46), sh([3.9, 4.9, 12.3], [0, 2.9, 5.6], 46)),
    <Tag text="ROAD WHEELS" at={w(57)} until={w(66)} x={50} y={11} color="#ffd23f" size={0.95} />, [w(61), w(65)]),
  // 6. Guide wheels press the sides and steer
  S(66, 73, move(sh([6.4, 3.2, 13.0], [0.6, 2.4, 5.6], 46), sh([5.8, 3.0, 12.2], [0.6, 2.4, 5.6], 46)),
    <Tag text="GUIDE WHEELS" at={w(66)} until={w(73)} x={50} y={11} color="#38bdf8" size={0.95} />, [w(70), w(72)]),
  // 7. Up-stop wheels run underneath the rail
  S(73, 80, move(sh([4.2, 0.1, 13.5], [0, 1.5, 5.6], 46), sh([3.7, 0.4, 12.6], [0, 1.5, 5.6], 46)),
    <Tag text="UP-STOP WHEELS" at={w(74)} until={w(80)} x={50} y={11} color="#2ee66b" size={0.92} />, [w(77)]),
  // 8. Even upside down, the train is not balancing
  S(80, 89, move(sh([6.2, 6.7, 13.2], [0, 5.0, 0], 50), sh([5.6, 6.4, 12.3], [0, 5.1, 0], 50)),
    <Tag text="NOT BALANCING" at={w(86)} until={w(89)} x={50} y={10} color="#fb923c" size={0.92} />, [w(82)]),
  // 9. Finale: locked onto the track from above, below, and both sides
  S(89, null, move(sh([-1.8, 5.0, 16.8], [0, 4.2, 0], 50), sh([-1.4, 4.8, 15.8], [0, 4.2, 0], 50)),
    <Tag text="LOCKED ON" at={w(91)} until={1032} x={50} y={10} color="#2ee66b" size={0.95} />, [w(91), w(96), w(100)]),
];
