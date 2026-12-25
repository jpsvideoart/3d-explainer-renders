import { Tag } from "../../../kit/Overlays";
import type { ShotDef } from "../../../kit/Shots";
import { S, move, sh, w } from "../common";

export const part1: ShotDef[] = [
  // 1. If you want to hold back a whole river, (whole-subject opening: both canyon walls + river)
  S(0, 9, move(sh([14, 30, 68], [0, 6, -4], 50), sh([11, 27, 62], [0, 6, -4], 50))),
  // 2. you could just stack stones across the valley.
  S(
    9,
    17,
    move(sh([-15, 24, 52], [0, 4, 0], 48), sh([-13, 22, 47], [0, 4, 0], 48)),
    <Tag text="STONE WALL" at={w(13)} until={w(17)} x={50} y={15} color="#c9b48a" />,
  ),
  // 3. But the water pours straight through the gaps.
  S(17, 25, move(sh([11, 10, 26], [0, 3.2, 0], 46), sh([9.5, 9, 23], [0, 3.2, 0], 46))),
  // 4. So you fill the gaps with clay
  S(
    25,
    32,
    move(sh([-13, 18, 30], [0, 3.5, 0], 46), sh([-11, 16.5, 27], [0, 3.5, 0], 46)),
    <Tag text="CLAY SEAL" at={w(31)} until={w(32)} x={50} y={15} color="#d98a4e" />,
  ),
  // 5. and seal the wall.
  S(32, 36, move(sh([10, 9, 24], [-1, 3.5, 0], 46), sh([8.5, 8.2, 21.5], [-1, 3.5, 0], 46))),
  // 6. Now the water stops,
  S(36, 40, move(sh([14, 17, 30], [0, 4, -2], 46), sh([12, 15.5, 27], [0, 4, -2], 46))),
  // 7. and rises into a deep lake.
  S(
    40,
    46,
    move(sh([16, 30, 32], [0, 6, -18], 48), sh([14, 28, 29], [0, 6.5, -18], 48)),
    <Tag text="RESERVOIR" at={w(44)} until={w(46)} x={50} y={15} color="#58b8f0" />,
  ),
  // 8. But deep water pushes hard,
  S(46, 52, move(sh([15, 22, 28], [0, 4.5, -2], 46), sh([13, 20, 25], [0, 4.5, -2], 46))),
  // 9. and the whole stone wall slides forward.
  S(52, 58, move(sh([-13, 14, 38], [0, 4, 3], 48), sh([-11, 13, 35], [0, 4, 5], 48)), undefined, [w(56)]),
  // 10. So you rebuild it in thick concrete,
  S(
    58,
    65,
    move(sh([15, 26, 56], [0, 6.5, 0], 48), sh([13, 24, 51], [0, 6.5, 0], 48)),
    <Tag text="CONCRETE" at={w(64)} until={w(65)} x={50} y={15} color="#e6dfd3" />,
  ),
  // 11. wider at the bottom where the push is strongest.
  S(65, 74, move(sh([12, 11, 32], [0, 4.5, 2], 46), sh([10, 9.5, 28], [0, 4, 2], 46))),
  // 12. Now it stops sliding.
  S(74, 78, move(sh([-14, 18, 42], [0, 6, 0], 48), sh([-12, 17, 38], [0, 6, 0], 48))),
  // 13. But when spring floods hit,
  S(78, 84, move(sh([16, 28, 56], [0, 8, -4], 48), sh([14, 26, 52], [0, 8, -4], 48))),
  // 14. the water spills over the top
  S(84, 90, move(sh([-14, 22, 32], [0, 11, 1], 46), sh([-12, 20.5, 29], [0, 10.5, 1], 46))),
  // 15. and chews away the base.
  S(90, 94, move(sh([12, 10, 32], [0, 2.5, 4], 46), sh([10, 9, 29], [0, 2.2, 4], 46)), undefined, [w(90)]),
];
