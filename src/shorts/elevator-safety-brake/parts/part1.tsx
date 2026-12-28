import { Tag } from "../../../kit/Overlays";
import type { ShotDef } from "../../../kit/Shots";
import { S, move, sh, w } from "../common";

export const part1: ShotDef[] = [
  // 1. Hook: "If an elevator cable snaps, does the car crash to the bottom?"
  S(0, 12, move(sh([3.1, 4.6, 11.5], [0, 2.9, 0], 44), sh([2.5, 3.9, 10.4], [0, 2.4, 0], 44)),
    <Tag text="CABLE SNAPS?!" at={w(4)} until={w(12)} x={50} y={12} color="#ef4444" dark={false} />, [w(4), w(8)]),
  // 2. "Almost never."
  S(12, 14, move(sh([-4.6, 2.2, 13.5], [0, 1.6, 0], 44), sh([-3.8, 1.9, 12.4], [0, 1.6, 0], 44)),
    <Tag text="ALMOST NEVER" at={w(12)} until={w(14)} x={50} y={12} color="#2ee66b" />),
  // 3. "First, there is no single cable."
  S(14, 20, move(sh([3.4, 7.4, 8.6], [0, 5.6, 0], 42), sh([2.7, 6.9, 7.6], [0, 5.4, 0], 42)),
    <Tag text="NO SINGLE CABLE" at={w(17)} until={w(20)} x={50} y={12} color="#38bdf8" />),
  // 4. "Several steel ropes share the load, with a huge safety margin."
  S(20, 31, move(sh([-3.2, 6.0, 10.4], [0.15, 4.7, 0], 44), sh([-2.6, 5.5, 9.2], [0.15, 4.5, 0], 44)),
    <Tag text="5 STEEL ROPES" at={w(21)} until={w(31)} x={50} y={12} color="#38bdf8" />),
  // 5. "But say the car still drops too fast."
  S(31, 39, move(sh([4.4, 2.4, 11.5], [0, 0.9, 0], 46), sh([3.8, 1.2, 10.6], [0, -0.1, 0], 46)),
    <Tag text="TOO FAST!" at={w(37)} until={w(39)} x={50} y={12} color="#ef4444" dark={false} />, [w(36)]),
  // 6. "A separate governor rope, looped around a spinning governor and attached
  //     to the car, tracks its speed." — wide shot: whole loop top to pit.
  S(39, 56, move(sh([4.2, 0.8, 19.5], [-0.5, -0.2, 0], 50), sh([3.4, 0.4, 18.2], [-0.5, -0.3, 0], 50)),
    <Tag text="GOVERNOR ROPE" at={w(41)} until={w(56)} x={50} y={10} color="#22d3ee" />),
  // 7. "Go too fast, and flyweights swing out and clamp that rope."
  S(56, 67, move(sh([-0.9, 8.5, 6.4], [-2.55, 7.35, 0.6], 42), sh([-1.25, 8.25, 5.6], [-2.55, 7.3, 0.6], 42)),
    <Tag text="FLYWEIGHTS CLAMP" at={w(60)} until={w(67)} x={50} y={12} color="#ffd23f" />, [w(64)]),
  // 8. "The moving car pulls against the held rope, dragging steel wedges into
  //     tapered guides beside the rails."
  S(67, 84, move(sh([1.5, -4.7, 8.8], [-1.8, -5.95, 0.5], 44), sh([1.2, -5.05, 8.0], [-1.8, -6.2, 0.5], 44)),
    <Tag text="STEEL WEDGES" at={w(77)} until={w(84)} x={50} y={12} color="#ffd23f" />),
  // 9. "Friction grips the rails and stops the car."
  S(84, 92, move(sh([-1.5, -5.2, 8.8], [1.8, -6.5, 0.5], 44), sh([-1.25, -5.45, 8.0], [1.8, -6.6, 0.5], 44)),
    <Tag text="FRICTION BRAKE" at={w(84)} until={w(92)} x={50} y={12} color="#fb923c" />, [w(89)]),
  // 10. "So the fall itself triggers the brake."
  S(92, 99, move(sh([-4.8, -0.6, 16.5], [-0.4, -1.4, 0], 48), sh([-4.1, -0.9, 15.2], [-0.4, -1.6, 0], 48)),
    <Tag text="THE FALL TRIGGERS IT" at={w(94)} until={w(99)} x={50} y={10} color="#2ee66b" size={0.85} />),
  // 11. "That is how an elevator catches itself." — doors open, safe.
  S(99, null, move(sh([3.6, -2.9, 12.0], [0, -4.5, 0], 44), sh([2.9, -3.4, 10.8], [0, -4.65, 0], 44)),
    <Tag text="IT CATCHES ITSELF" at={w(103)} until={1045} x={50} y={12} color="#2ee66b" size={0.9} />),
];
