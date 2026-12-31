import { Tag } from "../../../kit/Overlays";
import type { ShotDef } from "../../../kit/Shots";
import { S, move, sh, w } from "../common";

export const part1: ShotDef[] = [
  // 1. Hook: whole bridge hanging over water, nothing underneath
  S(0, 14, move(sh([6.5, 3.0, 17.5], [0, 0.6, 0], 50), sh([5.2, 2.5, 15.8], [0, 0.5, 0], 50)),
    <Tag text="HANGING IN MID-AIR?!" at={w(6)} until={w(14)} x={50} y={10} color="#ef4444" dark={false} size={0.92} />, [w(6), w(9)]),
  // 2. Cars press down on the deck
  S(14, 21, move(sh([-4.2, 2.8, 11.0], [0, 0.1, 0], 46), sh([-3.4, 2.3, 9.6], [0, 0, 0], 46)),
    <Tag text="DECK" at={w(15)} until={w(21)} x={50} y={11} color="#ffd23f" size={1.0} />, [w(15)]),
  // 3. Weight pulls up through vertical hangers
  S(21, 32, move(sh([3.8, 2.2, 11.5], [1.2, 1.6, 0.6], 44), sh([3.0, 1.9, 9.8], [1.0, 1.8, 0.8], 44)),
    <Tag text="HANGERS" at={w(26)} until={w(32)} x={50} y={11} color="#38bdf8" size={0.95} />, [w(26), w(30)]),
  // 4. Load to main cables curving over tower tops
  S(32, 49, move(sh([10.5, 5.6, 15.5], [3.2, 3.4, 0], 46), sh([9.2, 5.0, 13.2], [4.6, 4.0, 0], 46)),
    <Tag text="MAIN CABLE" at={w(40)} until={w(49)} x={50} y={11} color="#fb923c" size={0.95} />, [w(40)]),
  // 5. Towers in compression down into foundations
  S(49, 61, move(sh([11.8, 2.6, 14.5], [6.5, 0.8, 0], 46), sh([10.6, 1.6, 12.4], [6.5, -0.4, 0], 46)),
    <Tag text="TOWER" at={w(51)} until={w(57)} x={50} y={11} color="#ffd23f" size={0.95} />, [w(53), w(59)]),
  // 6. But cables also pull inward, hard
  S(61, 68, move(sh([-5.6, 3.8, 17.0], [0, 1.2, 0], 50), sh([-4.6, 3.4, 15.4], [0, 1.1, 0], 50)),
    <Tag text="PULLS INWARD!" at={w(65)} until={w(68)} x={50} y={10} color="#ef4444" dark={false} size={0.92} />, [w(65)]),
  // 7. Ends locked into massive concrete anchorages (cutaway)
  S(68, 81, move(sh([14.8, 2.4, 11.5], [10.6, -0.8, 0.4], 44), sh([13.6, 1.7, 9.6], [10.7, -0.9, 0.6], 44)),
    <Tag text="ANCHORAGE" at={w(77)} until={w(81)} x={50} y={11} color="#2ee66b" size={0.92} />, [w(73), w(77)]),
  // 8. Finale: hangers lift, cables pull, towers push, anchorages hold
  S(81, null, move(sh([-6.8, 3.9, 18.2], [0, 0.7, 0], 50), sh([-5.4, 3.3, 16.2], [0, 0.6, 0], 50)),
    <Tag text="A HIGHWAY FLOATS" at={w(93)} until={1088} x={50} y={10} color="#2ee66b" size={0.9} />, [w(82), w(84), w(86), w(88), w(94)]),
];
