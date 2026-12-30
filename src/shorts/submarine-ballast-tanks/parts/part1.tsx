import { Tag } from "../../../kit/Overlays";
import type { ShotDef } from "../../../kit/Shots";
import { S, move, sh, subYAt, w } from "../common";

const Y = (n: number) => subYAt(w(n));

export const part1: ShotDef[] = [
  // 1. Hook: already tilting down mid-dive, huge in turquoise sea
  S(0, 14, move(sh([4.5, 3.0, 17.8], [0, 0.8, 0], 48), sh([3.4, 2.2, 15.8], [0, 0.2, 0], 48)),
    <Tag text="SINKS ON PURPOSE?!" at={w(5)} until={w(14)} x={50} y={11} color="#ef4444" dark={false} size={0.92} />, [w(5), w(9)]),
  // 2. "It sinks by making itself heavier."
  S(14, 20, move(sh([-5.5, Y(14) + 2.6, 17.5], [0, Y(14), 0], 48), sh([-4.4, Y(14) + 1.9, 15.6], [0, Y(14) - 0.3, 0], 48)),
    <Tag text="MAKES ITSELF HEAVIER" at={w(15)} until={w(20)} x={50} y={11} color="#fb923c" size={0.82} />),
  // 3. Cutaway hero: main ballast tanks full of bright air
  S(20, 39, move(sh([3.2, Y(20) + 2.0, 14.9], [0, Y(20) - 0.1, 0.4], 46), sh([2.2, Y(20) + 1.4, 12.9], [0, Y(20) - 0.2, 0.5], 46)),
    <Tag text="MAIN BALLAST TANK" at={w(24)} until={w(39)} x={50} y={11} color="#38bdf8" size={0.9} />, [w(24), w(29)]),
  // 4. Vent on top opens (extreme close-up)
  S(39, 48, move(sh([3.4, Y(39) + 2.6, 7.6], [0.9, Y(39) + 0.9, 0.8], 44), sh([2.7, Y(39) + 2.2, 6.4], [0.8, Y(39) + 0.95, 0.8], 44)),
    <Tag text="VENT (ON TOP)" at={w(41)} until={w(48)} x={50} y={12} color="#ffd23f" size={0.95} />, [w(47)]),
  // 5. Seawater floods in through openings underneath (extreme close-up)
  S(48, 57, move(sh([-3.2, Y(48) - 0.6, 8.2], [0.2, Y(48) - 0.7, 0.8], 44), sh([-2.5, Y(48) - 0.9, 7.0], [0.3, Y(48) - 0.6, 0.8], 44)),
    <Tag text="FLOODS IN FROM BELOW" at={w(51)} until={w(57)} x={50} y={12} color="#38bdf8" size={0.8} />, [w(52)]),
  // 6. Heavier than the water it pushes aside — down it goes
  S(57, 73, move(sh([5.2, Y(57) + 3.0, 18.5], [0, Y(57) - 0.4, 0], 48), sh([4.2, Y(57) + 1.6, 16.4], [0, Y(73) + 0.4, 0], 48)),
    <Tag text="HEAVIER THAN WATER" at={w(61)} until={w(73)} x={50} y={11} color="#ef4444" dark={false} size={0.85} />, [w(61), w(70)]),
  // 7. Trim tanks balance it to hover
  S(73, 82, move(sh([-4.8, Y(73) + 2.4, 18.0], [0, Y(73), 0.3], 46), sh([-3.8, Y(73) + 1.8, 16.0], [0, Y(73), 0.4], 46)),
    <Tag text="TRIM TANK" at={w(75)} until={w(82)} x={50} y={11} color="#2ee66b" />, [w(80)]),
  // 8. Diving planes steer like wings (close-up, moving forward)
  S(82, 89, move(sh([7.2, Y(82) + 1.8, 8.6], [3.2, Y(82) - 0.1, 0.6], 44), sh([6.4, Y(82) + 1.3, 7.4], [3.3, Y(82) - 0.15, 0.7], 44)),
    <Tag text="DIVING PLANES" at={w(83)} until={w(89)} x={50} y={12} color="#ffd23f" size={0.95} />, [w(85)]),
  // 9. High-pressure air blasts the water out
  S(89, 103, move(sh([-4.6, Y(89) - 1.2, 15.8], [0, Y(89) - 0.2, 0.4], 46), sh([-3.6, Y(89) - 0.4, 13.8], [0, Y(89) + 0.5, 0.4], 46)),
    <Tag text="HIGH-PRESSURE AIR" at={w(93)} until={w(103)} x={50} y={11} color="#ffffff" size={0.88} />, [w(96)]),
  // 10. Buoyancy lifts it — bursts back to the surface
  S(103, null, move(sh([5.0, 3.6, 18.8], [0, 1.4, 0], 48), sh([3.9, 4.2, 16.6], [0, 2.3, 0], 48)),
    <Tag text="BUOYANCY LIFTS IT" at={w(104)} until={1085} x={50} y={11} color="#2ee66b" size={0.9} />, [w(104), w(109)]),
];
