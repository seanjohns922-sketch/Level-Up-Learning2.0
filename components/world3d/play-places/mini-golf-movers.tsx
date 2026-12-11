"use client";
// Mini Golf (play places mockup): the only parts of the course that move, each drawn as one merged
// mesh and set from the same clock the physics reads: the windmill's sails, the sliding boom gates
// and the swinging coconuts. Everything else on the course stands still.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import type { Group } from "three";
import { Baker, BakedLooks } from "./mini-golf-bake";
import { WINDMILL_TOWER, feltY, moverOffset, pendulumAngle, windmillAngle, type GolfHole, type Mover } from "./mini-golf-course";
import { NEON } from "./mini-golf-zones";

type Part = { hole: GolfHole; mover: Mover | null };

/** One merged mesh for each moving part, built once. */
function useParts(holes: readonly GolfHole[], glow: boolean) {
  const parts = useMemo(() => {
    const list: (Part & { looks: ReturnType<Baker["build"]>; pivot: [number, number, number] })[] = [];
    for (const hole of holes) {
      if (hole.windmill) {
        // Sails round a hub at the origin (the group turns about z).
        const b = new Baker();
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a);
          b.box("paint", [0.44, 1.55, 0.05], [s * 1.05, -c * 1.05, 0], glow && hole.zone === "space" ? [NEON.cyan, NEON.pink, NEON.sun, NEON.lime][i] : "#f4efe6", [0, 0, a]);
          b.box("paint", [0.08, 1.85, 0.08], [s * 0.95 - c * 0.2, -c * 0.95 - s * 0.2, 0.04], "#8f5a2e", [0, 0, a]);
        }
        const [x, z] = hole.windmill;
        list.push({ hole, mover: null, looks: b.build(), pivot: [x, feltY(hole, x, z) + 1.95, z + WINDMILL_TOWER + 0.14] });
      }
      for (const mover of hole.movers ?? []) {
        const b = new Baker();
        if (mover.kind === "slider") {
          // A striped gate, drawn about its own middle.
          const w = mover.box.max[0] - mover.box.min[0], d = mover.box.max[1] - mover.box.min[1];
          b.box("paint", [w, 0.38, d], [0, 0.19, 0], "#f4efe6");
          const n = 4;
          for (let i = 0; i < n; i++) b.box("paint", mover.axis === "x" ? [w / (n * 2), 0.39, d + 0.01] : [w + 0.01, 0.39, d / (n * 2)], mover.axis === "x" ? [-w / 2 + (w * (i + 0.25)) / n, 0.19, 0] : [0, 0.19, -d / 2 + (d * (i + 0.25)) / n], "#ff4040");
          b.box("paint", [0.12, 0.2, 0.12], [0, 0.48, 0], "#ffcc33");
          const cx = (mover.box.min[0] + mover.box.max[0]) / 2, cz = (mover.box.min[1] + mover.box.max[1]) / 2;
          list.push({ hole, mover, looks: b.build(), pivot: [cx, feltY(hole, cx, cz), cz] });
        } else {
          // A vine hanging from the pivot with a coconut on the end (the group swings about its axis).
          b.box("paint", [0.05, mover.len, 0.05], [0, -mover.len / 2, 0], "#4f7a2a");
          b.ball("paint", mover.r, [0, -mover.len, 0], "#7a5230", [1, 1, 1], "high");
          for (let i = 0; i < 3; i++) b.box("paint", [0.32, 0.03, 0.12], [Math.cos(i * 2.1) * 0.12, -mover.len * (0.3 + i * 0.15), Math.sin(i * 2.1) * 0.12], "#4fb446", [0, i * 2.1, 0.4]);
          const [x, z] = mover.at, base = feltY(hole, x, z) + 0.26;
          list.push({ hole, mover, looks: b.build(), pivot: [x, base + mover.len, z] });
        }
      }
    }
    return list;
  }, [holes, glow]);
  useEffect(() => () => parts.forEach((part) => Object.values(part.looks).forEach((g) => g?.dispose())), [parts]);
  return parts;
}

export function Movers({ holes, glow, night }: { holes: readonly GolfHole[]; glow: boolean; night: boolean }) {
  const parts = useParts(holes, glow);
  const refs = useRef<(Group | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    parts.forEach((part, i) => {
      const g = refs.current[i];
      if (!g) return;
      const { mover } = part;
      if (!mover) g.rotation.z = windmillAngle(t);
      else if (mover.kind === "slider") {
        const off = moverOffset(mover, t);
        g.position.set(part.pivot[0] + (mover.axis === "x" ? off : 0), part.pivot[1], part.pivot[2] + (mover.axis === "z" ? off : 0));
      } else {
        // Swinging along z turns about x (and the other way round).
        const a = pendulumAngle(mover, t);
        if (mover.axis === "z") g.rotation.x = a; else g.rotation.z = -a;
      }
    });
  });
  return (
    <group>
      {parts.map((part, i) => (
        <group key={i} ref={(g) => { refs.current[i] = g; }} position={part.pivot}>
          <BakedLooks looks={part.looks} night={night} />
        </group>
      ))}
    </group>
  );
}

