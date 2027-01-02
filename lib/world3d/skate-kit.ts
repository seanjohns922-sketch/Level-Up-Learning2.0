import type { EconomyItem } from "@/lib/economy";
import { buildKitShopItems, defineBuildKit } from "./build-kits";

/** The Skate Kit: kids place skate pieces anywhere and the avatar rides them.
 * At kit Level 4 every piece goes neon. */
export const SKATE_KIT = defineBuildKit({
  id: "skate",
  name: "Skate Kit",
  tab: "Skate",
  description: "Build your own skate park anywhere: ramps, rails, a bowl and more. Then ride it! Upgrades unlock bigger pieces and neon.",
  levels: ["Street Starter", "Mini Ramp Pack", "Half-Pipe and Bowl Pack", "Neon Vert Pack"],
  // Level 1 is a free basic (20261230100000_free_basics.sql); upgrades cost XP.
  prices: [0, 400, 800, 1600],
  accent: "#ff4fd8",
  icon: "skateboard",
  sortOrder: 4,
  artCaption: "a park built from its pieces",
});

/** Model units to world metres, the same as the premium homes. */
export const SKATE_SCALE = 2.4;

type Shape =
  | { kind: "pad"; size: number }
  | { kind: "quarter"; w: number; h: number }
  | { kind: "kicker"; w: number; len: number; h: number }
  | { kind: "rail"; len: number; h: number }
  | { kind: "box"; w: number; d: number; h: number; ramp: number }
  | { kind: "stairs"; w: number; steps: number; rise: number; run: number }
  | { kind: "bowl"; r: number; depth: number }
  | { kind: "spine"; w: number; h: number };

export type SkatePiece = { assetKey: string; name: string; level: 1 | 2 | 3 | 4; gridSize: `${number}x${number}`; shape: Shape };

export const SKATE_PIECES: SkatePiece[] = [
  { assetKey: "skate_pad", name: "Concrete Pad", level: 1, gridSize: "2x2", shape: { kind: "pad", size: 4 / SKATE_SCALE } },
  { assetKey: "skate_quarter_small", name: "Small Quarter Pipe", level: 1, gridSize: "2x2", shape: { kind: "quarter", w: 1.6, h: 0.8 } },
  { assetKey: "skate_kicker", name: "Kicker", level: 1, gridSize: "1x2", shape: { kind: "kicker", w: 0.75, len: 0.8, h: 0.3 } },
  { assetKey: "skate_rail", name: "Flat Rail", level: 1, gridSize: "2x1", shape: { kind: "rail", len: 1.6, h: 0.3 } },
  { assetKey: "skate_funbox", name: "Funbox", level: 2, gridSize: "3x1", shape: { kind: "box", w: 1.1, d: 0.7, h: 0.3, ramp: 0.5 } },
  { assetKey: "skate_stairs", name: "Stairs and Handrail", level: 2, gridSize: "2x2", shape: { kind: "stairs", w: 1.2, steps: 3, rise: 0.12, run: 0.28 } },
  { assetKey: "skate_quarter", name: "Quarter Pipe", level: 2, gridSize: "3x2", shape: { kind: "quarter", w: 2.3, h: 1.0 } },
  { assetKey: "skate_quarter_big", name: "Big Quarter Pipe", level: 3, gridSize: "4x3", shape: { kind: "quarter", w: 3.0, h: 1.5 } },
  { assetKey: "skate_bowl", name: "Skate Bowl", level: 3, gridSize: "4x4", shape: { kind: "bowl", r: 1.4, depth: 0.9 } },
  { assetKey: "skate_spine", name: "Spine Ramp", level: 3, gridSize: "2x2", shape: { kind: "spine", w: 1.5, h: 0.65 } },
  { assetKey: "skate_vert", name: "Vert Ramp", level: 4, gridSize: "4x4", shape: { kind: "quarter", w: 3.0, h: 2.0 } },
];
const PIECE_BY_ASSET = new Map(SKATE_PIECES.map((piece) => [piece.assetKey, piece]));
export const SKATE_PIECE_KEYS = new Set(PIECE_BY_ASSET.keys());
export function skatePiece(assetKey: unknown): SkatePiece | null {
  return typeof assetKey === "string" ? PIECE_BY_ASSET.get(assetKey) ?? null : null;
}

/* ───────── Ride heights (model units in, model units out) ───────── */

/** Depth a quarter pipe takes up behind its bottom edge (curve plus a deck to stand on). */
export const quarterDepth = (h: number) => h + 0.5;
const curve = (h: number, s: number) => h - Math.sqrt(Math.max(0, h * h - s * s));

/** Height of a piece's riding surface at a local point (centred on the piece, front is +z). */
export function skateShapeHeight(shape: Shape, x: number, z: number): number | null {
  switch (shape.kind) {
    case "pad": return Math.abs(x) <= shape.size / 2 && Math.abs(z) <= shape.size / 2 ? 0.04 : null;
    case "quarter": {
      if (Math.abs(x) > shape.w / 2) return null;
      const depth = quarterDepth(shape.h), front = depth / 2, s = front - z;
      if (s < 0 || s > depth) return null;
      return s >= shape.h ? shape.h : curve(shape.h, s);
    }
    case "spine": {
      if (Math.abs(x) > shape.w / 2 || Math.abs(z) > shape.h) return null;
      return curve(shape.h, shape.h - Math.abs(z));
    }
    case "kicker": {
      if (Math.abs(x) > shape.w / 2 || Math.abs(z) > shape.len / 2) return null;
      return shape.h * (0.5 - z / shape.len);
    }
    case "box": {
      const half = shape.w / 2 + shape.ramp;
      if (Math.abs(x) > half || Math.abs(z) > shape.d / 2) return null;
      return Math.abs(x) <= shape.w / 2 ? shape.h : shape.h * (half - Math.abs(x)) / shape.ramp;
    }
    case "stairs": {
      const depth = shape.steps * shape.run;
      if (Math.abs(x) > shape.w / 2 || Math.abs(z) > depth / 2) return null;
      const step = Math.min(shape.steps - 1, Math.floor((depth / 2 - z) / shape.run));
      return shape.rise * (shape.steps - step);
    }
    case "bowl": {
      const rho = Math.hypot(x, z), inner = shape.r * 0.45;
      if (rho > shape.r + 0.16) return null;
      if (rho >= shape.r) return shape.depth;
      return rho <= inner ? 0.02 : shape.depth * (rho - inner) / (shape.r - inner);
    }
    // A thin strip along the rail, so the board comes out as the rider lines up to grind it.
    case "rail": return Math.abs(x) <= shape.len / 2 + 0.15 && Math.abs(z) <= RAIL_STRIP ? 0.02 : null;
  }
}
/** Half the width (model units) of the strip beside a rail where the rider is on the board. */
const RAIL_STRIP = 0.18;

/** A placed piece: its centre in world metres and its turn about y in degrees (any angle). */
export type PlacedSkatePiece = { x: number; z: number; rotation: number; piece: SkatePiece };

/** A world point in a piece's own model units (centred, front at +z). */
function toLocal({ x: px, z: pz, rotation }: PlacedSkatePiece, x: number, z: number): [number, number] {
  const a = (rotation * Math.PI) / 180, dx = (x - px) / SKATE_SCALE, dz = (z - pz) / SKATE_SCALE;
  // Undo the piece's turn: the model is rotated by +a about y.
  return [dx * Math.cos(a) - dz * Math.sin(a), dx * Math.sin(a) + dz * Math.cos(a)];
}
/** A direction turned into a piece's own frame, and back out again. */
function dirToLocal(rotation: number, x: number, z: number): [number, number] {
  const a = (rotation * Math.PI) / 180;
  return [x * Math.cos(a) - z * Math.sin(a), x * Math.sin(a) + z * Math.cos(a)];
}
function dirToWorld(rotation: number, x: number, z: number): [number, number] {
  const a = (rotation * Math.PI) / 180;
  return [x * Math.cos(a) + z * Math.sin(a), -x * Math.sin(a) + z * Math.cos(a)];
}
/** A model-unit point on a piece out in world metres. */
function toWorld(placed: PlacedSkatePiece, x: number, z: number): [number, number] {
  const [wx, wz] = dirToWorld(placed.rotation, x * SKATE_SCALE, z * SKATE_SCALE);
  return [placed.x + wx, placed.z + wz];
}

/** World-space riding height at (x, z) over the placed pieces, or null when not on any piece. */
export function skateHeightAt(x: number, z: number, pieces: readonly PlacedSkatePiece[]): number | null {
  let best: number | null = null;
  for (const placed of pieces) {
    const h = skateShapeHeight(placed.piece.shape, ...toLocal(placed, x, z));
    if (h !== null && (best === null || h * SKATE_SCALE > best)) best = h * SKATE_SCALE;
  }
  return best;
}

/* ───────── Air: launching off a lip ───────── */

/** How a lip throws the rider: straight up and back into a quarter pipe, over a spine, or forward off a kicker. */
export type SkateLipKind = "vert" | "spine" | "kicker";
/** A lip the rider is crossing, heading up into it: `into` is the world direction up the ramp (unit length). */
export type SkateLip = { kind: SkateLipKind; intoX: number; intoZ: number };
/** How squarely (cosine) the rider must head up a ramp for its lip to launch them. */
const LIP_ALIGN = 0.5;
/** The top share of a quarter pipe's curve that counts as its lip. */
const LIP_SHARE = 0.85;

/** The lip under (x, z) that a rider heading (headingX, headingZ) is riding up into, or null. Pure. */
export function skateLipAt(x: number, z: number, headingX: number, headingZ: number, pieces: readonly PlacedSkatePiece[]): SkateLip | null {
  for (const placed of pieces) {
    const { shape } = placed.piece;
    const [lx, lz] = toLocal(placed, x, z), [, dz] = dirToLocal(placed.rotation, headingX, headingZ);
    let lip: { kind: SkateLipKind; into: number } | null = null;
    if (shape.kind === "quarter" && Math.abs(lx) <= shape.w / 2) {
      const s = quarterDepth(shape.h) / 2 - lz;
      if (s >= shape.h * LIP_SHARE && s <= shape.h + 0.12 && -dz > LIP_ALIGN) lip = { kind: "vert", into: -1 };
    } else if (shape.kind === "spine" && Math.abs(lx) <= shape.w / 2 && Math.abs(lz) <= shape.h * (1 - LIP_SHARE) && Math.abs(dz) > LIP_ALIGN) {
      lip = { kind: "spine", into: Math.sign(dz) };
    } else if (shape.kind === "kicker" && Math.abs(lx) <= shape.w / 2 && lz >= -shape.len / 2 && lz <= -shape.len / 2 + 0.15 && -dz > LIP_ALIGN) {
      lip = { kind: "kicker", into: -1 };
    }
    if (lip) {
      const [intoX, intoZ] = dirToWorld(placed.rotation, 0, lip.into);
      return { kind: lip.kind, intoX, intoZ };
    }
  }
  return null;
}

/* ───────── Grinds: rails and box edges ───────── */

/** A straight grind line in world metres, from a to b, with its top `y` above the ground. */
export type SkateRail = { ax: number; az: number; bx: number; bz: number; y: number };
/** Half a rail's thickness, so the board sits on top of it. */
const RAIL_TOP = 0.025;

/** The grind lines of one piece in its own model units: [x0, z0, x1, z1, top]. */
function localRails(shape: Shape): [number, number, number, number, number][] {
  switch (shape.kind) {
    case "rail": return [[-shape.len / 2, 0, shape.len / 2, 0, shape.h + RAIL_TOP]];
    case "box": return [-1, 1].map((side) => [-shape.w / 2, (side * shape.d) / 2, shape.w / 2, (side * shape.d) / 2, shape.h]);
    case "stairs": {
      const x = shape.w / 2 - 0.08, depth = shape.steps * shape.run;
      return [[x, -depth / 2, x, depth / 2, shape.rise * 2 + 0.34 + RAIL_TOP]];
    }
    default: return [];
  }
}

/** Every grind line on the placed pieces, in world metres. Pure. */
export function skateRails(pieces: readonly PlacedSkatePiece[]): SkateRail[] {
  return pieces.flatMap((placed) => localRails(placed.piece.shape).map(([x0, z0, x1, z1, top]) => {
    const [ax, az] = toWorld(placed, x0, z0), [bx, bz] = toWorld(placed, x1, z1);
    return { ax, az, bx, bz, y: top * SKATE_SCALE };
  }));
}

export const railLength = (rail: SkateRail) => Math.hypot(rail.bx - rail.ax, rail.bz - rail.az);
/** The point a share `t` (0 at a, 1 at b) along a rail. */
export const railPoint = (rail: SkateRail, t: number): [number, number] => [rail.ax + (rail.bx - rail.ax) * t, rail.az + (rail.bz - rail.az) * t];

/** Where a rider locks onto a rail: the share along it, and which way they grind (+1 towards b). */
export type RailContact = { rail: SkateRail; t: number; dir: 1 | -1 };
/** How close (metres, sideways) a rider must be to a rail to lock on. */
export const RAIL_REACH = 0.45;
/** How squarely (cosine) the rider must head along a rail to lock on. */
const RAIL_ALIGN = 0.8;

/** The rail a rider at (x, z) heading (headingX, headingZ, unit length) lines up with, or null. Pure. */
export function railContact(x: number, z: number, headingX: number, headingZ: number, rails: readonly SkateRail[]): RailContact | null {
  let best: RailContact | null = null, bestGap = RAIL_REACH;
  for (const rail of rails) {
    const length = railLength(rail);
    if (length < 1e-6) continue;
    const ux = (rail.bx - rail.ax) / length, uz = (rail.bz - rail.az) / length;
    const along = (x - rail.ax) * ux + (z - rail.az) * uz, gap = Math.abs((x - rail.ax) * uz - (z - rail.az) * ux);
    const align = headingX * ux + headingZ * uz, t = along / length;
    // Lock on anywhere but the last stretch, where there's nothing left to grind.
    const room = align > 0 ? 1 - t : t;
    if (gap > bestGap || Math.abs(align) < RAIL_ALIGN || t < 0 || t > 1 || room * length < 0.4) continue;
    best = { rail, t, dir: align > 0 ? 1 : -1 };
    bestGap = gap;
  }
  return best;
}

/* ───────── Shop rows ───────── */
export const SKATE_KIT_SHOP_ITEMS: EconomyItem[] = buildKitShopItems(SKATE_KIT);
export const SKATE_KIT_ITEM_KEYS = new Set(SKATE_KIT_SHOP_ITEMS.map((item) => item.item_key));
