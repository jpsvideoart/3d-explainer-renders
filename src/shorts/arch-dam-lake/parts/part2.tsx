import { Tag } from "../../../kit/Overlays";
import type { ShotDef } from "../../../kit/Shots";
import { S, move, sh, w } from "../common";

export const part2: ShotDef[] = [
  // 16. So you carve a curved chute along the side,
  S(94, 103, move(sh([-15, 34, 42], [12, 8, 4], 48), sh([-13, 32, 38], [13, 8, 4], 48))),
  // 17. called a spillway,
  S(
    103,
    107,
    move(sh([5, 24, 34], [19, 8, 4], 46), sh([7, 23, 31], [19, 8, 4], 46)),
    <Tag text="SPILLWAY" at={w(105)} until={w(107)} x={50} y={15} color="#58b8f0" />,
  ),
  // 18. to dump extra water safely downstream.
  S(107, 112, move(sh([12, 22, 52], [16, 4, 18], 48), sh([10, 20, 48], [16, 4, 18], 48))),
  // 19. Now the top stays dry.
  S(112, 117, move(sh([-13, 24, 32], [5, 11, 0], 46), sh([-11, 22, 29], [5, 11, 0], 46))),
  // 20. But water still creeps underneath,
  S(117, 122, move(sh([12, 25, 32], [0, 2, 2], 46), sh([10.5, 23, 29], [0, 1.5, 2], 46))),
  // 21. lifting the heavy concrete from below.
  S(122, 128, move(sh([-12, 21, 29], [0, 1.5, 2], 46), sh([-10, 19.5, 26], [0, 1.5, 2], 46)), undefined, [w(122)]),
  // 22. So you drill drain pipes
  S(
    128,
    133,
    move(sh([12, 19, 29], [0, 0, 2], 46), sh([10, 17.5, 26], [0, 0, 2], 46)),
    <Tag text="DRAIN PIPES" at={w(131)} until={w(133)} x={50} y={15} color="#ffd23f" />,
  ),
  // 23. deep under the foundation
  S(133, 137, move(sh([-11, 16, 27], [0, -1, 2], 46), sh([-9, 15, 24], [0, -1, 2], 46))),
  // 24. to bleed that hidden pressure away.
  S(137, 143, move(sh([12, 19, 29], [0, 1, 2], 46), sh([10, 17.5, 26], [0, 1, 2], 46))),
  // 25. Curve that whole wall into the canyon walls
  S(143, 151, move(sh([14, 34, 52], [0, 7, -3], 50), sh([12, 31, 48], [0, 7, -3], 50))),
  // 26. so the rock shares the load.
  S(151, 174, move(sh([-15, 28, 48], [0, 7, -3], 48), sh([-13, 26, 44], [0, 7, -3], 48))),
  // 27. Now, thousands of tons of water push,
  S(174, 181, move(sh([14, 28, 34], [0, 7, -6], 48), sh([12, 26, 30], [0, 7, -6], 48))),
  // 28. and the mountain pushes back.
  S(181, 186, move(sh([-14, 24, 46], [0, 7, -3], 48), sh([-12, 22, 42], [0, 7, -3], 48))),
  // 29. You just built a concrete arch dam that holds back a whole lake.
  S(
    186,
    null,
    move(sh([13, 28, 56], [0, 7, -4], 50), sh([16, 34, 70], [0, 7, -4], 50)),
    <Tag text="ARCH DAM" at={w(191)} until={undefined} x={50} y={15} color="#ffd23f" />,
  ),
];
