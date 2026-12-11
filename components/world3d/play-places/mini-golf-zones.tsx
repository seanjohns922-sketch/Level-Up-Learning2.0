// Mini Golf (play places mockup): the scenery of each themed zone, built from plain shapes into the
// zone's Baker (so it all draws in a few calls) and Scatter (trees, rocks and bulbs, instanced). Big
// pieces stand where the course leaves room; smaller planting fills whatever space is left, kept off
// the felt and off the explorer's walk from hole to hole. Simple chunky shapes only.
import type { Box2, ZoneKey } from "./mini-golf-course";
import type { Baker, Scatter, V3 } from "./mini-golf-bake";
import type { GolfLevel } from "./mini-golf-holes";

export const NEON = { pink: "#ff4fd8", cyan: "#3fe6ff", sun: "#ffcc33", lime: "#83e300", orange: "#ff7a1a" } as const;
export const WARM = "#ffd27a";

export type DecorKey = ZoneKey | "entrance";
export type Ctx = {
  level: GolfLevel;
  night: boolean;
  /** True if a thing of radius `r` can stand at (x, z): inside the plot, off the felt, clear of big pieces (and, if `tall`, of walking lines). */
  free: (x: number, z: number, r: number, tall?: boolean) => boolean;
  /** Marks ground as taken by a big piece. */
  claim: (box: Box2) => void;
  /** True if (x, z) is inside the plot, `margin` in from the fence. */
  inPlot: (x: number, z: number, margin?: number) => boolean;
};
type Zone = (b: Baker, sc: Scatter, ctx: Ctx) => void;

const box2 = (x0: number, z0: number, x1: number, z1: number): Box2 => ({ min: [x0, z0], max: [x1, z1] });
/** Something that glows after dark, and is just painted by day. */
const lit = (night: boolean) => (night ? "glow" : "paint") as "glow" | "paint";

/** The ground of each zone (clipped to the plot): grass, paving, sand, jungle floor, space, basalt. */
export const ZONE_GROUND: { zone: DecorKey; box: Box2; colour: string; glowColour?: string }[] = [
  { zone: "farm", box: box2(1.6, 6, 35, 28), colour: "#86cc62" },
  { zone: "city", box: box2(-35, 6, -1.6, 28), colour: "#c9c4b8" },
  { zone: "pirate", box: box2(-31, -8, 31, 6), colour: "#efd59a" },
  { zone: "jungle", box: box2(-35, -18, 31, -8), colour: "#3f8a3a" },
  { zone: "jungle", box: box2(-35, -8, -31, 6), colour: "#3f8a3a" },
  { zone: "space", box: box2(31, -18, 35, 6), colour: "#1b2148" },
  { zone: "space", box: box2(3, -28, 35, -18), colour: "#1b2148" },
  { zone: "volcano", box: box2(-35, -28, 3, -18), colour: "#4a3a34" },
];

/* ───────── Small pieces used in several zones ───────── */
function lamp(b: Baker, x: number, z: number, night: boolean, colour = WARM, h = 2.6) {
  b.cyl("paint", 0.07, h, [x, h / 2, z], "#2b313b", { seg: 6 });
  b.ball(lit(night), 0.2, [x, h + 0.1, z], night ? colour : "#fff6dc");
}
/** A building: a block with rows of windows on its four sides (lit after dark) and a roof edge. */
function building(b: Baker, x: number, z: number, w: number, d: number, h: number, colour: string, night: boolean, trim = "#3a3f4a") {
  b.box("paint", [w, h, d], [x, h / 2, z], colour);
  b.box("paint", [w + 0.16, 0.18, d + 0.16], [x, h + 0.09, z], trim);
  const win = night ? "#ffe0a0" : "#a8d8ff";
  const rows = Math.max(1, Math.floor((h - 0.8) / 1.1));
  for (let r = 0; r < rows; r++) {
    const y = 1.0 + r * 1.1;
    for (const [len, along, face] of [[w, "x", 1], [w, "x", -1], [d, "z", 1], [d, "z", -1]] as const) {
      const n = Math.max(1, Math.floor(len / 1.0));
      for (let i = 0; i < n; i++) {
        const t = -len / 2 + (len * (i + 0.5)) / n;
        if (along === "x") b.box(lit(night), [0.5, 0.6, 0.04], [x + t, y, z + face * (d / 2 + 0.01)], win);
        else b.box(lit(night), [0.04, 0.6, 0.5], [x + face * (w / 2 + 0.01), y, z + t], win);
      }
    }
  }
}
/** A gable roof on a box, ridge along x. */
function gable(b: Baker, x: number, y: number, z: number, w: number, d: number, rise: number, colour: string) {
  const slope = Math.atan2(rise, d / 2), len = Math.hypot(rise, d / 2) + 0.15;
  b.box("paint", [w + 0.3, 0.14, len], [x, y + rise / 2, z + d / 4], colour, [slope, 0, 0]);
  b.box("paint", [w + 0.3, 0.14, len], [x, y + rise / 2, z - d / 4], colour, [-slope, 0, 0]);
}
/** A low-poly flower bed. */
function flowers(sc: Scatter, x: number, z: number, colours: readonly string[]) {
  for (let i = 0; i < 5; i++) sc.add("rock", [x + Math.cos(i * 1.3) * 0.35, 0.12, z + Math.sin(i * 1.3) * 0.35], [0.1, 0.1, 0.1], [0, 0, 0], colours[i % colours.length]);
}

/* ───────── The entrance: fence, gate, clubhouse, the path in ───────── */
const entrance: Zone = (b, sc, { level, night, claim }) => {
  const glow = level === 4;
  // Path from the gate to the clubhouse.
  b.pad(-1.6, 11, 1.6, 28, 0.07, "#e3d7c3");
  for (let z = 12; z < 27.5; z += 1.2) b.pad(-1.6, z, 1.6, z + 0.06, 0.075, "#cfc1a8");
  claim(box2(-1.8, 6.5, 1.8, 28));
  // The gate: two posts, a beam, a giant ball and flag.
  const colour = glow ? NEON.pink : "#22c3b3";
  for (const x of [-2.1, 2.1]) { b.box("paint", [0.45, 3.4, 0.45], [x, 1.7, 28], glow ? "#2a2f45" : "#f4efe6"); b.ball("paint", 0.3, [x, 3.6, 28], colour); }
  b.box(glow && night ? "glow" : "paint", [4.8, 0.7, 0.4], [0, 3.3, 28], colour);
  b.ball("paint", 0.62, [-0.8, 4.3, 28], "#ffffff", [1, 1, 1], "high");
  b.cyl("paint", 0.04, 1.4, [0.7, 4.4, 28], "#ffffff", { seg: 6 });
  b.box(glow && night ? "glow" : "paint", [0.04, 0.4, 0.6], [0.7, 4.9, 28.3], glow ? NEON.cyan : "#ffcc33");
  // The clubhouse at the end of the path: putters, a striped awning, a big ball on the roof.
  const body = glow ? "#22202e" : "#fff6e6", accent = glow ? NEON.cyan : "#ff5e57";
  b.box("paint", [4.6, 0.2, 3.8], [0, 0.1, 8.8], "#a7a39a");
  b.box("paint", [4.2, 2.6, 3.0], [0, 1.5, 8.6], body);
  b.box("paint", [4.6, 0.3, 3.5], [0, 2.95, 8.7], glow ? NEON.pink : "#8f5a2e");
  b.box(lit(night), [2.6, 1.0, 0.06], [-0.4, 1.6, 10.12], night ? "#ffe0a0" : "#bfe4ff");
  b.box("paint", [2.8, 0.12, 0.5], [-0.4, 1.05, 10.35], "#c98a52");
  for (let i = 0; i < 6; i++) b.box("paint", [0.5, 0.06, 0.8], [-1.65 + i * 0.5, 2.35, 10.45], i % 2 ? "#ffffff" : accent, [0.35, 0, 0]);
  b.box("paint", [0.9, 1.9, 0.06], [1.5, 1.15, 10.12], glow ? "#3a2f58" : "#8f5a32");
  b.ball("paint", 0.6, [0, 3.75, 8.8], "#ffffff", [1, 1, 1], "high");
  for (let i = 0; i < 5; i++) b.cyl("paint", 0.02, 0.8, [-1.4 + i * 0.22, 1.5, 10.5], "#c8cdd4", { seg: 5, rot: [0.1, 0, 0.08] });
  claim(box2(-2.6, 6.4, 2.6, 11));
  // Lamps up the path, and bulbs strung across it after dark (or always at Glow Golf).
  for (const z of [13, 18, 23]) for (const x of [-2, 2]) lamp(b, x, z, night, glow ? NEON.cyan : WARM);
  if (night || glow) {
    const colours = glow ? [NEON.cyan, NEON.pink, NEON.sun, NEON.lime] : [WARM];
    for (const z of [15.5, 20.5, 25.5]) for (let i = 0; i < 9; i++) {
      const t = (i + 0.5) / 9;
      sc.add("bulb", [-2 + 4 * t, 2.55 - Math.sin(t * Math.PI) * 0.35, z], [0.07, 0.07, 0.07], [0, 0, 0], colours[i % colours.length]);
    }
  }
};

/* ───────── Windmill Farm (right of the gate) ───────── */
const farm: Zone = (b, sc, { night, free, claim, inPlot }) => {
  // Red barn with white trim and big doors.
  const bx = 17.2, bz = 11;
  b.box("paint", [4.4, 2.8, 5.2], [bx, 1.4, bz], "#c8392f");
  gable(b, bx, 2.8, bz, 4.4, 5.2, 1.5, "#5a3b2e");
  b.box("paint", [1.8, 2.1, 0.08], [bx, 1.05, bz + 2.62], "#8f2a22");
  for (const r of [0.86, -0.86]) b.box("paint", [2.5, 0.1, 0.1], [bx, 1.05, bz + 2.68], "#ffffff", [0, 0, r]);
  b.box("paint", [1.9, 0.12, 0.1], [bx, 2.12, bz + 2.68], "#ffffff");
  b.box(lit(night), [0.7, 0.6, 0.06], [bx, 3.2, bz + 2.62], night ? WARM : "#ffffff");
  claim(box2(bx - 2.6, bz - 3, bx + 2.6, bz + 3.4));
  // Silo and hay bales.
  b.cyl("paint", 1.1, 5, [17.6, 2.5, 16.6], "#d9d4c9", { seg: 14 });
  for (let i = 1; i < 5; i++) b.cyl("paint", 1.13, 0.08, [17.6, i * 1.1, 16.6], "#9aa0a6", { seg: 14 });
  b.ball("paint", 1.12, [17.6, 5, 16.6], "#4c8dff", [1, 0.55, 1]);
  claim(box2(16.2, 15.2, 19, 18));
  for (const [x, z, r] of [[15.4, 15.6, 0], [15.4, 16.8, 0.2], [19.2, 14.4, 1.4]] as const) b.cyl("paint", 0.5, 0.9, [x, 0.5, z], "#e8c35a", { seg: 12, rot: [0, r, Math.PI / 2] });
  // A big old windmill on a hill (its sails stand still), with a paddock of sheep.
  const mx = 17, mz = 21.2;
  b.ball("felt", 2.4, [mx, -1.6, mz], "#7fc35a", [1, 0.85, 1]);
  b.cyl("paint", 1.0, 4.4, [mx, 2.6, mz], "#f4efe6", { seg: 8, top: 0.72 });
  b.cone("paint", 1.0, 1.3, [mx, 5.45, mz], "#ff5e57", 8);
  b.box("paint", [0.5, 0.9, 0.08], [mx, 1.2, mz + 0.95], "#6a4528");
  for (let i = 0; i < 4; i++) {
    const a = 0.4 + (i * Math.PI) / 2;
    b.box("paint", [0.55, 2.6, 0.06], [mx + Math.sin(a) * 1.5, 4.4 + Math.cos(a) * 1.5, mz + 1.05], "#f4efe6", [0, 0, -a]);
    b.box("paint", [0.1, 3.0, 0.1], [mx + Math.sin(a) * 1.4, 4.4 + Math.cos(a) * 1.4, mz + 1.0], "#8f5a2e", [0, 0, -a]);
  }
  b.box("paint", [0.35, 0.35, 0.3], [mx, 4.4, mz + 0.95], "#8f5a2e");
  claim(box2(mx - 2.2, mz - 2.2, mx + 2.2, mz + 2.4));
  for (const [x, z, r] of [[19.2, 18.6, 2.6], [15.2, 19.4, 1.1], [15.6, 22.8, -0.9], [19.1, 23.0, 2.1]] as const) {
    if (!free(x, z, 0.5)) continue;
    b.box("paint", [0.8, 0.5, 0.5], [x, 0.55, z], "#ffffff", [0, r, 0]);
    b.box("paint", [0.28, 0.3, 0.3], [x + Math.cos(r) * 0.5, 0.75, z - Math.sin(r) * 0.5], "#2b2b2b", [0, r, 0]);
    for (const [dx, dz] of [[0.25, 0.15], [-0.25, 0.15], [0.25, -0.15], [-0.25, -0.15]]) b.box("paint", [0.08, 0.3, 0.08], [x + dx * Math.cos(r) + dz * Math.sin(r), 0.15, z - dx * Math.sin(r) + dz * Math.cos(r)], "#2b2b2b");
  }
  // Fields along the side (Level 2 up), a tractor (Level 3 up) and wheat further out (Level 4).
  for (let x = 20.6; x <= 25.4; x += 1.2) if (inPlot(x, 17, 0.6)) {
    b.box("felt", [0.9, 0.06, 19], [x, 0.07, 17.2], "#7a5a3a");
    for (let z = 8.2; z < 26.6; z += 0.75) b.cone("paint", 0.28, 0.75, [x, 0.42, z], (Math.round(z * 4) % 3 === 0) ? "#f2c94c" : "#5fb84a", 5);
    claim(box2(x - 0.6, 7.6, x + 0.6, 26.8));
  }
  const tx = 28.6, tz = 9.2;
  if (inPlot(tx, tz, 1)) {
    b.box("paint", [1.6, 0.7, 1.0], [tx, 0.75, tz], "#d63a2f");
    b.box("paint", [0.8, 0.8, 0.9], [tx + 0.3, 1.45, tz], "#d63a2f");
    b.box(lit(night), [0.6, 0.5, 0.92], [tx + 0.3, 1.5, tz], night ? WARM : "#a8d8ff");
    for (const [dx, r] of [[0.55, 0.55], [-0.6, 0.35]] as const) for (const s of [-1, 1]) b.cyl("paint", r, 0.25, [tx + dx, r, tz + s * 0.6], "#2b2b2b", { seg: 12, rot: [Math.PI / 2, 0, 0] });
    claim(box2(tx - 1.2, tz - 1, tx + 1.2, tz + 1));
  }
  for (let x = 31.4; x <= 34.2; x += 0.9) if (inPlot(x, 18, 0.4)) {
    for (let z = 10; z < 26.8; z += 0.6) b.cone("paint", 0.22, 0.7, [x, 0.38, z], "#e2b84a", 5);
    claim(box2(x - 0.5, 9.6, x + 0.5, 27));
  }
  // A white picket fence along the paddock.
  for (let x = 14; x <= 20.2; x += 0.55) if (free(x, 17.6, 0.1)) sc.add("post", [x, 0.35, 17.6], [0.08, 0.7, 0.08], [0, 0, 0], "#ffffff");
  b.box("paint", [6.2, 0.06, 0.05], [17.1, 0.55, 17.6], "#ffffff");
  flowers(sc, 15.5, 8.2, ["#ff86b8", "#ffe14d", "#ffffff"]);
};

/* ───────── The City (left of the gate) ───────── */
const city: Zone = (b, sc, { night, free, claim, inPlot, level }) => {
  // The little road the Road Jump flies over, with a dashed line, kerbs and a parked car.
  b.pad(-8.8, 6.2, -6.4, 14.6, 0.05, "#3c4048");
  for (let z = 6.6; z < 14.4; z += 1.0) b.pad(-7.65, z, -7.55, z + 0.5, 0.055, "#ffffff");
  for (const x of [-6.3, -8.9]) b.box("paint", [0.16, 0.14, 8.4], [x, 0.07, 10.4], "#e8e4dc");
  const car = (x: number, z: number, colour: string) => {
    b.box("paint", [1.0, 0.45, 2.0], [x, 0.4, z], colour);
    b.box("paint", [0.9, 0.4, 1.1], [x, 0.82, z - 0.1], colour);
    b.box(lit(night), [0.92, 0.3, 1.0], [x, 0.84, z - 0.1], night ? "#ffe0a0" : "#a8d8ff");
    for (const dz of [-0.62, 0.62]) for (const s of [-1, 1]) b.cyl("paint", 0.2, 0.14, [x + s * 0.5, 0.2, z + dz], "#22252b", { seg: 10, rot: [0, 0, Math.PI / 2] });
  };
  car(-7.0, 12.6, "#ffcc33");
  // Traffic lights on the corner.
  b.cyl("paint", 0.06, 2.2, [-9.3, 1.1, 10.4], "#2b313b", { seg: 6 });
  b.box("paint", [0.3, 0.8, 0.3], [-9.3, 2.4, 10.4], "#22252b");
  for (const [y, c] of [[2.65, "#ff4040"], [2.4, "#ffcc33"], [2.15, "#3ddc84"]] as const) b.ball("glow", 0.08, [-9.3, y, 10.24], c);
  // The block Round the Block goes round, a café, and the skyline down the side (it grows with the plot).
  building(b, -8.9, 22.2, 5.0, 5.6, 5.2, "#ff9f6e", night);
  b.box("paint", [2.4, 0.5, 0.15], [-8.9, 5.8, 25.1], "#ff5e57");
  claim(box2(-11.8, 19, -6, 25.4));
  building(b, -11.6, 12.4, 3.4, 2.6, 2.6, "#fff1d9", night, "#c98a52");
  for (let i = 0; i < 6; i++) b.box("paint", [0.58, 0.05, 0.8], [-13.05 + i * 0.58, 2.3, 10.75], i % 2 ? "#ffffff" : "#22c3b3", [0.35, 0, 0]);
  claim(box2(-13.4, 10.8, -9.8, 13.8));
  const towers: [number, number, number, number, number, string][] = [
    [-18.9, 9, 1.5, 2.4, 5.5, "#9fb4d8"], [-18.9, 13.4, 1.5, 3.2, 7.5, "#d8c8a8"], [-18.9, 18.4, 1.5, 3.4, 5, "#b8d8c0"], [-18.9, 23.2, 1.5, 3.6, 6.5, "#e0b0b0"],
    [-23, 9.4, 4, 3.4, 8, "#a8b8e8"], [-23, 15.4, 4, 4.2, 10, "#d8d8e0"], [-23, 21.6, 4, 4, 7.5, "#c8e0f0"], [-23, 26.4, 4, 2.2, 5, "#f0d8a8"],
    [-28.4, 9, 4.6, 4, 11, "#b0c4de"], [-28.4, 15, 4.6, 4.4, 9, "#e6d2b5"], [-28.4, 21.6, 4.6, 5, 12, "#9ec5e8"],
    [-33, 11, 3.2, 4.4, 9, "#d0b8e0"], [-33, 18, 3.2, 6, 11, "#c0d8c8"], [-33, 25, 3.2, 3.6, 6, "#e8c8a8"],
  ];
  for (const [x, z, w, d, h, c] of towers) {
    if (!inPlot(x - w / 2, z - d / 2, 0.3) || !inPlot(x + w / 2, z + d / 2, 0.3)) continue;
    building(b, x, z, w, d, h, c, night);
    if (h > 9) { b.cyl("paint", 0.05, 1.6, [x, h + 0.8, z], "#c8cdd4", { seg: 5 }); b.ball(night ? "glow" : "paint", 0.1, [x, h + 1.65, z], "#ff4040"); }
    claim(box2(x - w / 2 - 0.3, z - d / 2 - 0.3, x + w / 2 + 0.3, z + d / 2 + 0.3));
  }
  for (const [x, z] of [[-13.6, 18.8], [-13.6, 24], [-5.8, 14.2], [-1.9, 9.8], [-17.4, 10.6]] as const) if (free(x, z, 0.3)) lamp(b, x, z, night);
  // Street trees in round planters.
  for (const [x, z] of [[-3.2, 12.2], [-5.2, 12.2], [-13.6, 21.4]] as const) if (free(x, z, 0.6)) { b.cyl("paint", 0.5, 0.4, [x, 0.2, z], "#9aa0a6", { seg: 10 }); sc.tree(x, z, 0.75); }
  // A big screen on the tallest tower at Glow Golf.
  if (level === 4) b.box(night ? "glow" : "paint", [3.2, 2.0, 0.1], [-28.4, 7.5, 24.16], NEON.pink);
};

/* ───────── Pirate Cove ───────── */
const pirate: Zone = (b, sc, { night, claim, inPlot }) => {
  // The lagoon: a big pond with a sandy rim, the pirate ship, and a waterfall down the rocks behind.
  b.pad(-8, -7.6, 8, 5, 0.05, "#e2c27e");
  b.box("water", [15, 0.04, 11.5], [0, 0.08, -1.25], "#ffffff");
  b.pad(-7.5, -7, 7.5, 4.5, 0.06, "#1d6f8f");
  claim(box2(-8, -8, 8, 5));
  // Ship: hull, deck, cabin, two masts with sails, a crow's nest, cannons and a flag.
  const sx = -0.6, sz = -0.4;
  b.box("paint", [7.2, 1.0, 2.4], [sx, 0.45, sz], "#5a3a22");
  b.box("paint", [8.0, 0.7, 2.8], [sx, 1.2, sz], "#7a4e2c");
  b.box("paint", [1.9, 0.7, 2.0], [sx - 4.6, 1.15, sz], "#7a4e2c", [0, 0, 0.12]);
  b.box("paint", [1.2, 0.6, 1.4], [sx - 5.6, 1.35, sz], "#7a4e2c", [0, 0, 0.2]);
  b.box("paint", [8.0, 0.12, 2.9], [sx, 1.6, sz], "#c98a52");
  b.box("paint", [2.2, 1.2, 2.6], [sx + 3.0, 2.2, sz], "#6a4024");
  b.box("paint", [2.4, 0.14, 2.8], [sx + 3.0, 2.86, sz], "#3a2614");
  for (const x of [-2.4, -0.6, 1.2]) for (const s of [-1, 1]) b.cyl("paint", 0.13, 0.6, [sx + x, 1.25, sz + s * 1.45], "#22252b", { seg: 8, rot: [Math.PI / 2, 0, 0] });
  for (const [x, h] of [[-1.6, 5.4], [1.0, 4.6]] as const) {
    b.cyl("paint", 0.1, h, [sx + x, 1.6 + h / 2, sz], "#5a3a22", { seg: 8 });
    b.box("paint", [0.12, 0.12, 2.8], [sx + x, 1.6 + h * 0.82, sz], "#5a3a22");
    b.box("paint", [0.06, h * 0.5, 2.5], [sx + x + 0.12, 1.6 + h * 0.55, sz], "#f4efe6");
    b.box("paint", [0.06, h * 0.22, 2.0], [sx + x + 0.12, 1.6 + h * 0.9, sz], "#f4efe6");
  }
  b.cyl("paint", 0.42, 0.4, [sx - 1.6, 6.3, sz], "#6a4024", { seg: 10 });
  for (const s of [-1, 1]) b.ball(lit(night), 0.14, [sx + 4.15, 2.5, sz + s * 1.0], night ? WARM : "#fff6dc");
  b.box("paint", [0.04, 0.6, 0.9], [sx - 1.6, 7.6, sz + 0.45], "#14161c");
  b.box("paint", [0.05, 0.22, 0.22], [sx - 1.6, 7.62, sz + 0.45], "#ffffff");
  // The waterfall: rocks stacked high at the back, a sheet of water and foam where it lands.
  for (const [x, y, z, r] of [[-3.6, 0.8, -7.4, 1.4], [-1.6, 1.8, -7.6, 1.6], [0.8, 2.4, -7.7, 1.5], [2.8, 1.6, -7.5, 1.5], [4.6, 0.7, -7.2, 1.2], [-0.6, 3.4, -7.8, 1.2], [1.6, 3.8, -7.9, 1.0], [-2.6, 0.6, -6.7, 0.8], [3.4, 0.5, -6.6, 0.8]] as const) b.rock(r, [x, y, z], "#8d8f94", [1.2, 0.9, 0.9], [0, x, 0]);
  b.box("water", [2.0, 4.0, 0.08], [0.4, 2.1, -6.85], "#ffffff", [0.12, 0, 0]);
  for (let i = 0; i < 6; i++) b.blob(0.3, [-0.4 + i * 0.32, 0.18, -6.5 + (i % 2) * 0.2], "#ffffff", [1, 0.5, 1]);
  // A jetty from the clubhouse onto the lagoon.
  for (let z = 3.6; z < 6.4; z += 0.35) b.box("paint", [2.2, 0.08, 0.28], [0, 0.2, z], z % 0.7 < 0.35 ? "#c98a52" : "#b07a46");
  for (const x of [-1.1, 1.1]) for (const z of [3.8, 5.8]) b.cyl("paint", 0.08, 0.7, [x, 0.3, z], "#6a4024", { seg: 6 });
  // The shipwreck on Shipwreck Shortcut's rock: a broken hull, a mast and a treasure chest.
  b.box("paint", [6.9, 0.5, 4.5], [-17.1, 0.4, -0.7], "#8d8f94");
  for (const [x, z, r] of [[-19.8, 0.6, 1.0], [-14.6, -2.2, 0.9], [-19.4, -2.2, 0.8], [-14.4, 1.0, 0.9]] as const) b.rock(r, [x, 0.7, z], "#9aa0a6");
  b.box("paint", [3.6, 1.0, 1.6], [-17.4, 1.1, -0.6], "#6a4024", [0.2, 0.5, 0.35]);
  b.box("paint", [1.6, 0.8, 1.4], [-15.6, 0.9, 0.2], "#7a4e2c", [-0.3, -0.4, -0.2]);
  b.cyl("paint", 0.09, 3.2, [-17.8, 2.2, -0.4], "#5a3a22", { seg: 6, rot: [0.3, 0, 0.5] });
  b.box("paint", [0.8, 0.5, 0.55], [-15.6, 0.95, -1.9], "#8f5a2e");
  b.box("paint", [0.82, 0.08, 0.57], [-15.6, 1.0, -1.9], "#ffcc33");
  for (let i = 0; i < 6; i++) b.cyl("paint", 0.09, 0.03, [-15.2 + (i % 3) * 0.18, 0.75 + i * 0.03, -2.35 - (i > 2 ? 0.15 : 0)], "#ffcc33", { seg: 8 });
  // A cannon aimed over the Cannonball Jump.
  b.cyl("paint", 0.18, 1.2, [20.6, 0.75, 2.4], "#2b2b2b", { seg: 10, rot: [Math.PI / 2 - 0.3, 0, 0] });
  for (const s of [-1, 1]) b.cyl("paint", 0.28, 0.1, [20.6 + s * 0.24, 0.3, 2.6], "#6a4024", { seg: 10, rot: [0, 0, Math.PI / 2] });
  for (let i = 0; i < 3; i++) b.ball("paint", 0.13, [20.0 + i * 0.27, 0.15, 3.4], "#2b2b2b");
  // Rope posts and palms round the beach; a skull rock in the shallows at Level 3 up.
  for (const [x, z] of [[-7.8, 4.8], [7.8, 4.8], [-7.8, -6.6], [7.8, -6.6]] as const) b.cyl("paint", 0.15, 1, [x, 0.5, z], "#6a4024", { seg: 6 });
  if (inPlot(27, 0, 1)) {
    b.rock(1.4, [28, 0.9, -2], "#e8e2d4", [1, 1.1, 1]);
    for (const s of [-1, 1]) b.ball("paint", 0.3, [28 + s * 0.45, 1.3, -0.85], "#22252b");
    b.box("water", [4, 0.04, 4], [28.4, 0.08, -2.6], "#ffffff");
  }
};

/* ───────── Dino Jungle ───────── */
function brontosaurus(b: Baker, x: number, z: number, s: number, colour: string, belly: string) {
  b.box("paint", [3.2 * s, 1.6 * s, 1.6 * s], [x, 1.9 * s, z], colour);
  b.box("paint", [2.6 * s, 0.4 * s, 1.3 * s], [x, 1.1 * s, z], belly);
  for (const [dx, dz] of [[-1.1, 0.55], [1.1, 0.55], [-1.1, -0.55], [1.1, -0.55]]) b.box("paint", [0.5 * s, 1.4 * s, 0.5 * s], [x + dx * s, 0.7 * s, z + dz * s], colour);
  // The neck rises in steps to a little head; the tail tapers away.
  for (let i = 0; i < 4; i++) b.box("paint", [0.75 * s, 0.7 * s, (0.7 - i * 0.06) * s], [x + (1.8 + i * 0.5) * s, (2.4 + i * 0.75) * s, z], colour, [0, 0, 0.7]);
  b.box("paint", [0.9 * s, 0.5 * s, 0.55 * s], [x + 3.6 * s, 5.0 * s, z], colour);
  for (const side of [-1, 1]) b.ball("paint", 0.07 * s, [x + 3.85 * s, 5.12 * s, z + side * 0.28 * s], "#14161c");
  for (let i = 0; i < 4; i++) b.box("paint", [0.8 * s, (0.7 - i * 0.14) * s, (0.8 - i * 0.15) * s], [x - (1.9 + i * 0.7) * s, (1.9 - i * 0.3) * s, z + i * i * 0.08 * s], colour, [0, i * 0.15, -0.25]);
  for (let i = 0; i < 4; i++) b.cone("paint", 0.18 * s, 0.4 * s, [x - 1 * s + i * 0.75 * s, 2.85 * s, z], "#ff9f45", 4);
}
function trex(b: Baker, x: number, z: number, s: number, colour: string, turn: number) {
  const c = Math.cos(turn), n = Math.sin(turn), at = (dx: number, dz: number): [number, number] => [x + dx * c + dz * n, z - dx * n + dz * c];
  const put = (size: V3, dx: number, y: number, dz: number, col: string, tilt = 0) => { const [px, pz] = at(dx, dz); b.box("paint", size, [px, y, pz], col, [0, turn, tilt]); };
  put([2.0 * s, 1.4 * s, 1.2 * s], 0, 2.3 * s, 0, colour, 0.35);
  put([1.4 * s, 1.0 * s, 1.0 * s], 1.3 * s, 3.4 * s, 0, colour, 0.1);
  put([0.9 * s, 0.35 * s, 0.9 * s], 1.6 * s, 2.85 * s, 0, "#f4efe6");
  for (const side of [-1, 1]) {
    put([0.55 * s, 1.5 * s, 0.45 * s], -0.3 * s, 0.9 * s, side * 0.45 * s, colour);
    put([0.8 * s, 0.25 * s, 0.6 * s], 0, 0.12 * s, side * 0.45 * s, colour);
    put([0.4 * s, 0.14 * s, 0.14 * s], 0.95 * s, 2.3 * s, side * 0.45 * s, colour, -0.6);
    const [ex, ez] = at(1.75 * s, side * 0.4 * s);
    b.ball("paint", 0.1 * s, [ex, 3.65 * s, ez], "#14161c");
  }
  for (let i = 0; i < 3; i++) put([0.9 * s, (0.9 - i * 0.22) * s, (0.9 - i * 0.22) * s], -(1.3 + i * 0.75) * s, (1.9 - i * 0.35) * s, 0, colour, 0.25);
}
const jungle: Zone = (b, sc, { night, claim, inPlot }) => {
  // A brontosaurus between the Hollow Log and the Swinging Coconuts, a T. rex by the log.
  brontosaurus(b, 1.2, -10.5, 0.9, "#5aa86a", "#cfe6a8");
  claim(box2(-2.6, -12, 5.2, -9));
  trex(b, -20.2, -15, 0.9, "#c0603a", 0.6);
  claim(box2(-22.6, -17.4, -17.8, -12.6));
  // A nest of dino eggs.
  b.cyl("paint", 0.9, 0.3, [-13.6, 0.15, -15.4], "#9a7048", { seg: 12, top: 1.2 });
  for (const [dx, dz] of [[-0.3, 0], [0.3, 0.1], [0, -0.35], [0.05, 0.35]]) b.ball("paint", 0.28, [-13.6 + dx, 0.45, -15.4 + dz], "#f1e6c8", [1, 1.35, 1]);
  claim(box2(-14.8, -16.6, -12.4, -14.2));
  // The temple at the top of Temple Steps: a stepped pyramid with a shrine and two fire bowls.
  for (let i = 0; i < 4; i++) b.box("paint", [9 - i * 1.8, 0.8, 4.2 - i * 0.8], [16.6, 0.4 + i * 0.8, -15.8], i % 2 ? "#a8a48a" : "#9a967c");
  b.box("paint", [1.8, 1.2, 1.2], [16.6, 3.8, -15.8], "#8d8a72");
  b.box("paint", [0.8, 0.8, 0.06], [16.6, 3.7, -15.18], "#2b2b22");
  for (let i = 0; i < 4; i++) b.box("paint", [1.4, 0.2, 0.36], [16.6, 0.1 + i * 0.4, -13.5 - i * 0.36], "#b8b49a");
  for (const x of [12.2, 21]) { b.cyl("paint", 0.25, 1.2, [x, 0.6, -13.9], "#8d8a72", { seg: 8 }); b.cone(night ? "glow" : "paint", 0.2, 0.45, [x, 1.4, -13.9], night ? NEON.orange : "#ff9f45", 6); }
  claim(box2(11.8, -18, 21.6, -13.4));
  // A second ruin, and giant mushrooms.
  for (const [x, z, h] of [[24.6, -16, 2.4], [26.4, -16.4, 1.6], [28.2, -15.6, 2.8]] as const) { b.box("paint", [1, h, 1], [x, h / 2, z], "#9a967c"); b.box("paint", [1.3, 0.3, 1.3], [x, h + 0.15, z], "#8d8a72"); }
  b.box("paint", [4.6, 0.4, 1.1], [26.4, 3.0, -16], "#8d8a72", [0, 0, 0.08]);
  claim(box2(23.6, -17.2, 29.2, -14.8));
  for (const [x, z, s, cap] of [[-4.4, -16.8, 1, "#ff5e57"], [9.6, -16.6, 0.8, "#ff9f45"], [-29.8, -6.4, 0.9, "#ff5e57"], [-26, -7.2, 0.7, "#9a63ff"]] as const) {
    if (!inPlot(x, z, 0.6)) continue;
    b.cyl("paint", 0.22 * s, 1.2 * s, [x, 0.6 * s, z], "#f4efe6", { seg: 8 });
    b.ball("paint", 0.75 * s, [x, 1.25 * s, z], cap, [1, 0.55, 1]);
    for (let i = 0; i < 4; i++) b.ball("paint", 0.1 * s, [x + Math.cos(i * 1.7) * 0.45 * s, 1.55 * s, z + Math.sin(i * 1.7) * 0.45 * s], "#ffffff");
    claim(box2(x - 0.8 * s, z - 0.8 * s, x + 0.8 * s, z + 0.8 * s));
  }
  // Dino footprints down the Stampede.
  for (let z = 6; z > -9; z -= 1.6) for (const s of [-1, 1]) if (inPlot(-31.2 + s * 0.15, z, 0.1)) b.pad(-31.0 + s * 0.2 - 0.18, z + s * 0.4 - 0.25, -31.0 + s * 0.2 + 0.18, z + s * 0.4 + 0.25, 0.05, "#2f6a2c");
};

/* ───────── Glow Golf in space ───────── */
const space: Zone = (b, sc, { night, claim }) => {
  // Stars on the ground and a neon grid.
  for (let i = 0; i < 70; i++) {
    const x = 3.4 + ((i * 7.31) % 31.4), z = -27.6 + ((i * 3.77) % 9.4);
    sc.add("star", [x, 0.06, z], [0.07, 0.03, 0.07], [0, i, 0], i % 3 ? "#ffffff" : NEON.cyan);
  }
  for (let i = 0; i < 26; i++) sc.add("star", [31.2 + ((i * 1.37) % 3.6), 0.06, -17.6 + ((i * 3.9) % 23.2)], [0.07, 0.03, 0.07], [0, i, 0], i % 3 ? "#ffffff" : NEON.pink);
  for (let x = 4; x < 35; x += 3) b.box("glow", [0.05, 0.02, 9.8], [x, 0.055, -23], "#2a3a8a");
  // Saturn inside the Wormhole Hairpin.
  b.cyl("paint", 0.25, 1.4, [9, 0.7, -21.6], "#2a2f45", { seg: 8 });
  b.ball("paint", 1.3, [9, 2.6, -21.6], "#e8a85a", [1, 1, 1], "high");
  b.ring("glow", 2.1, 0.12, [9, 2.6, -21.6], NEON.sun, [Math.PI / 2 - 0.35, 0, 0.2]);
  b.ring("glow", 1.75, 0.06, [9, 2.6, -21.6], NEON.pink, [Math.PI / 2 - 0.35, 0, 0.2]);
  claim(box2(6.2, -24.4, 11.8, -19));
  // The rocket on its launch pad, ready to go.
  const rx = 33.3, rz = -22.7;
  b.cyl("paint", 1.5, 0.3, [rx, 0.15, rz], "#3a3f4a", { seg: 12 });
  b.cyl("paint", 0.7, 4.2, [rx, 2.5, rz], "#f4efe6", { seg: 12 });
  b.cone("paint", 0.7, 1.6, [rx, 5.4, rz], "#ff5e57", 12);
  b.ball(lit(night), 0.3, [rx, 3.4, rz + 0.62], night ? NEON.cyan : "#a8d8ff", [1, 1, 0.4]);
  for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; b.box("paint", [0.08, 1.2, 0.8], [rx + Math.sin(a) * 0.75, 1.0, rz + Math.cos(a) * 0.75], "#ff5e57", [0, a, 0]); }
  b.cone("glow", 0.45, 0.6, [rx, 0.55, rz], NEON.orange, 10, [Math.PI, 0, 0]);
  claim(box2(31.6, -24.4, 35, -21));
  // A flying saucer hovering over the lanes, and planets on poles.
  b.cyl("paint", 0.06, 3.6, [24, 1.8, -22.7], "#2a2f45", { seg: 5 });
  b.ball("paint", 1.3, [24, 4.1, -22.7], "#c8cdd4", [1, 0.25, 1], "high");
  b.ball(lit(night), 0.55, [24, 4.4, -22.7], NEON.lime, [1, 0.8, 1]);
  for (let i = 0; i < 8; i++) b.ball("glow", 0.08, [24 + Math.cos(i * 0.785) * 1.15, 4.05, -22.7 + Math.sin(i * 0.785) * 1.15], i % 2 ? NEON.pink : NEON.cyan);
  for (const [x, z, r, c] of [[15.5, -22.7, 0.6, "#4c8dff"], [30.6, -22.7, 0.5, "#9a63ff"]] as const) { b.cyl("paint", 0.05, 2.2, [x, 1.1, z], "#2a2f45", { seg: 5 }); b.ball("paint", r, [x, 2.4, z], c, [1, 1, 1], "high"); }
  // Neon arches over the Asteroid Belt and the Rocket Loop.
  for (const x of [19.6, 25.6]) b.ring("glow", 1.5, 0.07, [x, 0.1, -20], NEON.cyan, [0, Math.PI / 2, 0], Math.PI);
  for (const z of [-5.6, -10.8]) b.ring("glow", 1.5, 0.07, [33, 0.1, z], NEON.pink, [0, 0, 0], Math.PI);
};

/* ───────── The Volcano ───────── */
const volcano: Zone = (b, sc, { claim }) => {
  const vx = -22.6, vz = -23;
  // The cone, a glowing crater, lava running down and smoke above.
  b.cyl("paint", 5.4, 5.2, [vx, 2.6, vz], "#5a3a2e", { seg: 16, top: 0.26 });
  b.cyl("paint", 4.2, 1.2, [vx, 0.6, vz], "#4a2f26", { seg: 16, top: 0.95 });
  b.cyl("glow", 1.2, 0.1, [vx, 5.18, vz], NEON.orange, { seg: 14 });
  b.cyl("glow", 0.7, 0.12, [vx, 5.22, vz], "#ffd23a", { seg: 12 });
  for (let i = 0; i < 5; i++) {
    const a = 0.6 + i * 1.25, len = 4.2;
    b.box("glow", [0.26, 0.06, len], [vx + Math.cos(a) * 2.9, 2.75, vz + Math.sin(a) * 2.9], i % 2 ? NEON.orange : "#ff4a1a", [0, -a + Math.PI / 2, 0]);
  }
  for (const [y, s, dx] of [[6.2, 0.9, 0], [7.2, 1.15, 0.4], [8.4, 1.4, 0.9]] as const) b.blob(s, [vx + dx, y, vz - dx * 0.3], "#9aa0a6", [1, 0.75, 1]);
  // The cave mouth at the top of the climb, and the lava tube round to the bowl.
  b.box("paint", [0.4, 1.1, 1.6], [-17.65, 1.45, -23], "#2b2522");
  b.ring("paint", 0.55, 0.16, [-17.5, 1.0, -23], "#3a2f2a", [0, Math.PI / 2, 0], Math.PI);
  b.box("glow", [0.05, 0.4, 0.7], [-17.42, 1.25, -23], "#ff4a1a");
  b.cyl("paint", 0.45, 3.4, [-27.2, 1.5, -20.9], "#3a2f2a", { seg: 10, rot: [0, 0, Math.PI / 2 - 0.25] });
  b.cyl("glow", 0.32, 0.06, [-28.9, 1.05, -20.9], NEON.orange, { seg: 10, rot: [0, 0, Math.PI / 2] });
  claim(box2(vx - 5.6, -28, vx + 5.6, -17.4));
  // A ring of glowing lava round the bowl's rim.
  b.ring("glow", 3.15, 0.07, [-30.4, 1.24, -23], NEON.orange, [Math.PI / 2, 0, 0]);
  claim(box2(-33.8, -26.4, -27, -19.6));
  // Lava streams across the ground, rocks and dead trees.
  for (const [x0, z0, x1, z1] of [[-17, -26.8, -6, -27.2], [-6, -27.2, 2.4, -26.2], [-26, -19, -34.6, -18.6]] as const) {
    const len = Math.hypot(x1 - x0, z1 - z0);
    b.box("glow", [len, 0.03, 0.45], [(x0 + x1) / 2, 0.055, (z0 + z1) / 2], NEON.orange, [0, -Math.atan2(z1 - z0, x1 - x0), 0]);
  }
  for (const [x, z] of [[-12, -19.6], [-4, -26], [1.6, -19.4], [-33.6, -27]] as const) {
    b.cyl("paint", 0.12, 2.2, [x, 1.1, z], "#2b2522", { seg: 6 });
    b.cyl("paint", 0.06, 1.0, [x + 0.3, 1.8, z], "#2b2522", { seg: 5, rot: [0, 0, -0.8] });
    b.cyl("paint", 0.06, 0.8, [x - 0.25, 1.5, z], "#2b2522", { seg: 5, rot: [0, 0, 0.9] });
  }
};

export const ZONES: Record<DecorKey, Zone> = { entrance, farm, city, pirate, jungle, space, volcano };
/** The level each zone's scenery first appears at. */
export const ZONE_OPENS: Record<DecorKey, GolfLevel> = { entrance: 1, farm: 1, city: 1, pirate: 2, jungle: 3, space: 4, volcano: 4 };

/** What grows in each zone's spare ground. */
export function plant(sc: Scatter, zone: DecorKey, x: number, z: number, roll: number) {
  if (zone === "farm") { if (roll < 0.55) sc.tree(x, z, 0.9 + roll * 0.4, ["#5cb14a", "#7cc35a"]); else sc.add("rock", [x, 0.25, z], [0.5, 0.35, 0.4], [0, roll * 9, 0], "#7fc35a"); }
  else if (zone === "city") { if (roll < 0.5) sc.tree(x, z, 0.75, ["#4fa64a", "#5cb855"]); }
  else if (zone === "pirate") { if (roll < 0.7) sc.palm(x, z, 0.9 + roll * 0.4); else sc.add("rock", [x, 0.2, z], [0.5, 0.35, 0.45], [0, roll * 9, 0], "#b8a88a"); }
  else if (zone === "jungle") {
    if (roll < 0.4) sc.palm(x, z, 1 + roll * 0.5);
    else if (roll < 0.75) sc.pine(x, z, 0.9 + roll * 0.4, roll < 0.6 ? "#2f7a3a" : "#3c8a3a");
    else { sc.add("pine", [x, 0.35, z], [0.55, 0.7, 0.55], [0, roll * 9, 0], "#4fb446"); sc.add("rock", [x + 0.5, 0.2, z], [0.4, 0.3, 0.35], [0, roll * 7, 0], "#6a7a6a"); }
  } else if (zone === "space") { if (roll < 0.5) sc.add("rock", [x, 0.3, z], [0.45, 0.4, 0.4], [roll * 3, roll * 9, 0], roll < 0.25 ? "#7a6aa8" : "#5a5a7a"); }
  else if (zone === "volcano") { if (roll < 0.7) sc.add("rock", [x, 0.35, z], [0.6 + roll * 0.4, 0.45, 0.5], [0, roll * 9, 0], roll < 0.3 ? "#2b2522" : "#5a4a44"); }
}
