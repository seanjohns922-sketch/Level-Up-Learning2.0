// Smart streets (MOCKUP, city/smart-streets branch): the tidy town a learner gets from the road squares
// they paint. Roads stay ordinary "road" ground tiles, so nothing new is saved; everything else here
// (rounded corners, footpaths, kerbs, crossings, cul-de-sacs, lamps, street trees, empty lots, where a
// building snaps to face the street) is worked out from those tiles every time. Pure, so it can be tested.
//
// Shapes come from a signed-distance field sampled every half metre: negative inside the road, positive
// outside, 0 on the kerb line. Rounding the road is two standard image operations on that field:
// "closing" (grow, then shrink) fills the inside corners of junctions with a curved kerb, and "opening"
// (shrink, then grow) rounds the outside of bends and road ends. Footpaths are then simply the band
// 0..2 m outside the kerb line, so they follow every curve for free.
import type { CentralWorldGroundTile } from "./central-world-layout";

export const STREET_CELL = 2;
/** World metres between field samples. */
export const FIELD_STEP = 0.5;
export const FOOTPATH_WIDTH = 2;
export const KERB_WIDTH = 0.32;
/** The curved kerb filling the inside corner of a junction. */
export const JUNCTION_FILLET = 3;
/** How round the outside of a bend (and a plain road end) is. */
export const ROAD_ROUNDING = 1.6;
export const CUL_DE_SAC_RADIUS = 6;

export type GridCell = { gridX: number; gridZ: number };
export const cellKey = (x: number, z: number) => `${x}:${z}`;
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

/* ───────── Distance fields ───────── */

/** Squared distance transform (Felzenszwalb & Huttenlocher), in samples, to the nearest set sample. */
function squaredDistance(mask: Uint8Array, cols: number, rows: number, wantSet: boolean) {
  const INF = 1e20, n = Math.max(cols, rows);
  const out = new Float64Array(cols * rows);
  for (let i = 0; i < out.length; i++) out[i] = (mask[i] === 1) === wantSet ? 0 : INF;
  const f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  const pass = (len: number) => {
    let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < len; q++) {
      let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
      k++; v[k] = q; z[k] = s; z[k + 1] = INF;
    }
    k = 0;
    for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]; }
  };
  for (let x = 0; x < cols; x++) { for (let y = 0; y < rows; y++) f[y] = out[y * cols + x]; pass(rows); for (let y = 0; y < rows; y++) out[y * cols + x] = d[y]; }
  for (let y = 0; y < rows; y++) { for (let x = 0; x < cols; x++) f[x] = out[y * cols + x]; pass(cols); for (let x = 0; x < cols; x++) out[y * cols + x] = d[x]; }
  return out;
}

/** Signed distance in metres to the edge of the set samples: negative inside. */
function signedDistance(mask: Uint8Array, cols: number, rows: number, step: number) {
  const toSet = squaredDistance(mask, cols, rows, true), toClear = squaredDistance(mask, cols, rows, false);
  const sd = new Float32Array(cols * rows);
  for (let i = 0; i < sd.length; i++) sd[i] = (mask[i] ? -(Math.sqrt(toClear[i]) - 0.5) : Math.sqrt(toSet[i]) - 0.5) * step;
  return sd;
}
const below = (sd: Float32Array, limit: number) => { const m = new Uint8Array(sd.length); for (let i = 0; i < sd.length; i++) m[i] = sd[i] <= limit ? 1 : 0; return m; };

export type StreetField = { x0: number; z0: number; step: number; cols: number; rows: number; sd: Float32Array };

/** Field value at a world point (bilinear); far outside the sampled area counts as far from any road. */
export function fieldAt(field: StreetField, x: number, z: number) {
  const fx = (x - field.x0) / field.step, fz = (z - field.z0) / field.step;
  const i = Math.floor(fx), j = Math.floor(fz);
  if (i < 0 || j < 0 || i >= field.cols - 1 || j >= field.rows - 1) return 99;
  const tx = fx - i, tz = fz - j, c = field.cols, s = field.sd;
  const a = s[j * c + i] * (1 - tx) + s[j * c + i + 1] * tx, b = s[(j + 1) * c + i] * (1 - tx) + s[(j + 1) * c + i + 1] * tx;
  return a * (1 - tz) + b * tz;
}

export type Disc = { x: number; z: number; r: number };

/** The rounded road shape for these road squares (and any turning circles). */
export function streetField(roads: ReadonlySet<string>, discs: readonly Disc[] = [], options: { fillet?: number; rounding?: number; step?: number; margin?: number } = {}): StreetField | null {
  const fillet = options.fillet ?? JUNCTION_FILLET, rounding = options.rounding ?? ROAD_ROUNDING, step = options.step ?? FIELD_STEP;
  const margin = options.margin ?? FOOTPATH_WIDTH + fillet + 6;
  if (!roads.size) return null;
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const key of roads) {
    const [gx, gz] = key.split(":").map(Number);
    minX = Math.min(minX, gx * STREET_CELL); maxX = Math.max(maxX, gx * STREET_CELL);
    minZ = Math.min(minZ, gz * STREET_CELL); maxZ = Math.max(maxZ, gz * STREET_CELL);
  }
  for (const d of discs) { minX = Math.min(minX, d.x - d.r); maxX = Math.max(maxX, d.x + d.r); minZ = Math.min(minZ, d.z - d.r); maxZ = Math.max(maxZ, d.z + d.r); }
  // Samples sit a quarter step off the square edges (odd metres), so no sample is ever exactly on one.
  const x0 = Math.floor(minX - margin) + step / 2, z0 = Math.floor(minZ - margin) + step / 2;
  const cols = Math.ceil((maxX + margin - x0) / step) + 1, rows = Math.ceil((maxZ + margin - z0) / step) + 1;
  const mask = new Uint8Array(cols * rows);
  const fill = (xa: number, xb: number, za: number, zb: number, inside: (x: number, z: number) => boolean) => {
    const ia = Math.max(0, Math.ceil((xa - x0) / step)), ib = Math.min(cols - 1, Math.floor((xb - x0) / step));
    const ja = Math.max(0, Math.ceil((za - z0) / step)), jb = Math.min(rows - 1, Math.floor((zb - z0) / step));
    for (let j = ja; j <= jb; j++) for (let i = ia; i <= ib; i++) if (inside(x0 + i * step, z0 + j * step)) mask[j * cols + i] = 1;
  };
  const always = () => true;
  for (const key of roads) {
    const [gx, gz] = key.split(":").map(Number);
    fill(gx * STREET_CELL - STREET_CELL / 2, gx * STREET_CELL + STREET_CELL / 2, gz * STREET_CELL - STREET_CELL / 2, gz * STREET_CELL + STREET_CELL / 2, always);
  }
  for (const d of discs) fill(d.x - d.r, d.x + d.r, d.z - d.r, d.z + d.r, (x, z) => (x - d.x) ** 2 + (z - d.z) ** 2 <= d.r * d.r);
  // Closing: curved kerbs in every inside corner.
  const closed = below(signedDistance(below(signedDistance(mask, cols, rows, step), fillet), cols, rows, step), -fillet);
  // Opening: rounded outside corners and road ends.
  const opened = signedDistance(below(signedDistance(closed, cols, rows, step), -rounding), cols, rows, step);
  for (let i = 0; i < opened.length; i++) opened[i] -= rounding;
  // Turning circles: joined as the exact circle, so their kerb is perfectly round (the sampled one wobbles).
  for (const d of discs) {
    const ia = Math.max(0, Math.floor((d.x - d.r - 4 - x0) / step)), ib = Math.min(cols - 1, Math.ceil((d.x + d.r + 4 - x0) / step));
    const ja = Math.max(0, Math.floor((d.z - d.r - 4 - z0) / step)), jb = Math.min(rows - 1, Math.ceil((d.z + d.r + 4 - z0) / step));
    for (let j = ja; j <= jb; j++) for (let i = ia; i <= ib; i++) {
      const k = j * cols + i, c = Math.hypot(x0 + i * step - d.x, z0 + j * step - d.z) - d.r;
      if (c < opened[k]) opened[k] = c;
    }
  }
  return { x0, z0, step, cols, rows, sd: opened };
}

/* ───────── Reading the road squares ───────── */

/** How long the unbroken line of road through each square runs along x and along z. */
function runLengths(roads: ReadonlySet<string>) {
  const along = new Map<string, { x: number; z: number }>();
  const measure = (gx: number, gz: number, dx: number, dz: number) => {
    let n = 1;
    for (let k = 1; roads.has(cellKey(gx + dx * k, gz + dz * k)); k++) n++;
    for (let k = 1; roads.has(cellKey(gx - dx * k, gz - dz * k)); k++) n++;
    return n;
  };
  for (const key of roads) {
    const [gx, gz] = key.split(":").map(Number);
    along.set(key, { x: measure(gx, gz, 1, 0), z: measure(gx, gz, 0, 1) });
  }
  return along;
}

export type RoadEnd = { gridX: number; gridZ: number; dx: number; dz: number; tipX: number; tipZ: number };
export type Junction = { cells: GridCell[]; arms: Array<{ dx: number; dz: number; cells: GridCell[] }>; centreX: number; centreZ: number };

export type StreetPlan = {
  roads: Set<string>;
  /** Water squares a road crosses: drawn as a bridge deck. */
  bridges: Set<string>;
  junctionCells: Set<string>;
  junctions: Junction[];
  ends: RoadEnd[];
  culDeSacs: Disc[];
  field: StreetField | null;
  /** Each square's kind (see cellClass), worked out once: 0 open, 1 lot, 2 footpath, 3 road. */
  classes: { minX: number; minZ: number; w: number; h: number; kind: Uint8Array } | null;
};

/**
 * Where a two-square road stops with nothing beyond: the two end squares, the way it points, and the
 * middle of its end edge.
 */
function roadEnds(roads: ReadonlySet<string>) {
  const ends: RoadEnd[] = [];
  for (const key of roads) {
    const [gx, gz] = key.split(":").map(Number);
    for (const [dx, dz] of SIDES) {
      // Its partner square across the road is on the +side (so each end is found once).
      const px = gx + Math.abs(dz), pz = gz + Math.abs(dx);
      if (!roads.has(cellKey(px, pz))) continue;
      const ahead = [cellKey(gx + dx, gz + dz), cellKey(px + dx, pz + dz)];
      const behind = [cellKey(gx - dx, gz - dz), cellKey(px - dx, pz - dz)];
      const outside = [cellKey(gx - Math.abs(dz), gz - Math.abs(dx)), cellKey(px + Math.abs(dz), pz + Math.abs(dx))];
      if (ahead.some((k) => roads.has(k)) || !behind.every((k) => roads.has(k)) || outside.some((k) => roads.has(k))) continue;
      // The road must run back at least three squares, so a junction's edge isn't mistaken for an end.
      if (!roads.has(cellKey(gx - 2 * dx, gz - 2 * dz)) || !roads.has(cellKey(gx - 3 * dx, gz - 3 * dz))) continue;
      const midX = (gx + px) / 2 * STREET_CELL, midZ = (gz + pz) / 2 * STREET_CELL;
      ends.push({ gridX: gx, gridZ: gz, dx, dz, tipX: midX + dx * STREET_CELL / 2, tipZ: midZ + dz * STREET_CELL / 2 });
    }
  }
  return ends;
}

/** The turning circle a road end gets, if there's room. */
export function culDeSacFor(end: RoadEnd, radius = CUL_DE_SAC_RADIUS): Disc {
  return { x: end.tipX + end.dx * (radius - 2.5), z: end.tipZ + end.dz * (radius - 2.5), r: radius };
}

/** Grid squares whose middles fall inside a circle (grown by `grow` metres). */
export function discCells(d: Disc, grow = 0): GridCell[] {
  const out: GridCell[] = [];
  const r = d.r + grow;
  for (let gx = Math.floor((d.x - r) / STREET_CELL); gx <= Math.ceil((d.x + r) / STREET_CELL); gx++) {
    for (let gz = Math.floor((d.z - r) / STREET_CELL); gz <= Math.ceil((d.z + r) / STREET_CELL); gz++) {
      if ((gx * STREET_CELL - d.x) ** 2 + (gz * STREET_CELL - d.z) ** 2 <= r * r) out.push({ gridX: gx, gridZ: gz });
    }
  }
  return out;
}

export function planStreets(tiles: readonly CentralWorldGroundTile[], options: { blocked?: ReadonlySet<string>; bridges?: ReadonlySet<string>; culDeSacs?: boolean } = {}): StreetPlan {
  const roads = new Set(tiles.filter((t) => t.tileType === "road").map((t) => cellKey(t.gridX, t.gridZ)));
  const water = new Set(tiles.filter((t) => t.tileType === "water").map((t) => cellKey(t.gridX, t.gridZ)));
  const runs = runLengths(roads);
  const junctionCells = new Set([...roads].filter((k) => { const r = runs.get(k)!; return r.x >= 3 && r.z >= 3; }));
  const junctions = groupJunctions(roads, junctionCells);
  const ends = roadEnds(roads);
  const culDeSacs: Disc[] = [];
  if (options.culDeSacs !== false) {
    for (const end of ends) {
      const disc = culDeSacFor(end);
      // Room for the circle and its footpath: no water, nothing built, no other road.
      const clear = discCells(disc, FOOTPATH_WIDTH).every(({ gridX, gridZ }) => {
        const k = cellKey(gridX, gridZ);
        return !water.has(k) && !options.blocked?.has(k) && (!roads.has(k) || Math.abs((gridX * STREET_CELL - end.tipX) * end.dx + (gridZ * STREET_CELL - end.tipZ) * end.dz) < 10 && (gridX * STREET_CELL - end.tipX) * end.dx + (gridZ * STREET_CELL - end.tipZ) * end.dz < 0);
      });
      if (clear) culDeSacs.push(disc);
    }
  }
  const field = streetField(roads, culDeSacs);
  return { roads, bridges: new Set(options.bridges ?? []), junctionCells, junctions, ends, culDeSacs, field, classes: field ? classifyCells(field) : null };
}

function groupJunctions(roads: ReadonlySet<string>, junctionCells: ReadonlySet<string>): Junction[] {
  const seen = new Set<string>(), out: Junction[] = [];
  for (const start of junctionCells) {
    if (seen.has(start)) continue;
    const cells: GridCell[] = [], queue = [start];
    seen.add(start);
    while (queue.length) {
      const key = queue.pop()!;
      const [gx, gz] = key.split(":").map(Number);
      cells.push({ gridX: gx, gridZ: gz });
      for (const [dx, dz] of SIDES) { const k = cellKey(gx + dx, gz + dz); if (junctionCells.has(k) && !seen.has(k)) { seen.add(k); queue.push(k); } }
    }
    const arms: Junction["arms"] = [];
    for (const [dx, dz] of SIDES) {
      const armCells: GridCell[] = [];
      for (const c of cells) { const k = cellKey(c.gridX + dx, c.gridZ + dz); if (roads.has(k) && !junctionCells.has(k)) armCells.push({ gridX: c.gridX + dx, gridZ: c.gridZ + dz }); }
      if (armCells.length) arms.push({ dx, dz, cells: armCells });
    }
    const centreX = cells.reduce((s, c) => s + c.gridX, 0) / cells.length * STREET_CELL, centreZ = cells.reduce((s, c) => s + c.gridZ, 0) / cells.length * STREET_CELL;
    out.push({ cells, arms, centreX, centreZ });
  }
  return out;
}

/* ───────── Road markings ───────── */

/** A flat painted rectangle: centre, size along its own x (length) and z (width), turned by `angle` about y. */
export type Marking = { x: number; z: number; length: number; width: number; angle: number; kind: "dash" | "edge" | "zebra" | "stop" | "arrow" | "bike" };

export function streetMarkings(plan: StreetPlan, style: { dashEvery?: number; dashLength?: number; crossings?: boolean } = {}): Marking[] {
  const { roads, junctionCells } = plan;
  const out: Marking[] = [];
  const nearJunction = (gx: number, gz: number, reach: number) => {
    for (let x = -reach; x <= reach; x++) for (let z = -reach; z <= reach; z++) if (junctionCells.has(cellKey(gx + x, gz + z))) return true;
    return false;
  };
  const nearEnd = (x: number, z: number) => plan.culDeSacs.some((d) => Math.hypot(x - d.x, z - d.z) < d.r + 2) || plan.ends.some((e) => Math.hypot(x - e.tipX, z - e.tipZ) < 3);
  const dashEvery = style.dashEvery ?? 2, dashLength = style.dashLength ?? 1.15;
  // Centre dashes down two-square roads, drawn from the -x / -z square of each pair.
  for (const key of roads) {
    const [gx, gz] = key.split(":").map(Number);
    for (const [dx, dz] of [[0, 1], [1, 0]] as const) {
      // The road's middle is the edge shared with the square at +(dx, dz), and the road is exactly two across.
      if (!roads.has(cellKey(gx + dx, gz + dz)) || roads.has(cellKey(gx - dx, gz - dz)) || roads.has(cellKey(gx + 2 * dx, gz + 2 * dz))) continue;
      if (nearJunction(gx, gz, 1) || nearJunction(gx + dx, gz + dz, 1)) continue;
      const along = dz === 1 ? gx : gz; // the road runs along x when its pair is across z
      if (((along % dashEvery) + dashEvery) % dashEvery !== 0) continue;
      const x = gx * STREET_CELL + dx * STREET_CELL / 2 + (dz === 1 ? (dashEvery - 1) * STREET_CELL / 2 : 0);
      const z = gz * STREET_CELL + dz * STREET_CELL / 2 + (dx === 1 ? (dashEvery - 1) * STREET_CELL / 2 : 0);
      if (nearEnd(x, z)) continue;
      out.push({ x, z, length: dashLength * (dashEvery > 1 ? 1.6 : 1), width: 0.14, angle: dz === 1 ? 0 : Math.PI / 2, kind: "dash" });
    }
  }
  if (style.crossings !== false) {
    for (const j of plan.junctions) {
      if (j.arms.length < 3) continue;
      for (const arm of j.arms) {
        // Stripes across the arm's first square row, running the way traffic does.
        const alongX = arm.dx !== 0;
        const across = arm.cells.map((c) => alongX ? c.gridZ : c.gridX);
        const lo = Math.min(...across) * STREET_CELL - STREET_CELL / 2, hi = Math.max(...across) * STREET_CELL + STREET_CELL / 2;
        const at = (alongX ? arm.cells[0].gridX : arm.cells[0].gridZ) * STREET_CELL + (alongX ? arm.dx : arm.dz) * 0.35;
        for (let s = lo + 0.55; s < hi - 0.3; s += 0.72) {
          out.push(alongX ? { x: at, z: s, length: 1.5, width: 0.38, angle: 0, kind: "zebra" } : { x: s, z: at, length: 1.5, width: 0.38, angle: Math.PI / 2, kind: "zebra" });
        }
        // A stop line before the crossing on the lane coming in (we drive on the left).
        const stopAt = at + (alongX ? arm.dx : arm.dz) * 1.25;
        const mid = (lo + hi) / 2;
        // Heading into the junction is -arm direction; the left-hand lane is on the side of `left`.
        const hx = -arm.dx, hz = -arm.dz, leftX = hz, leftZ = -hx;
        const laneMid = mid + (alongX ? leftZ : leftX) * (hi - lo) / 4;
        out.push(alongX ? { x: stopAt, z: laneMid, length: 0.3, width: (hi - lo) / 2 - 0.5, angle: 0, kind: "stop" } : { x: laneMid, z: stopAt, length: 0.3, width: (hi - lo) / 2 - 0.5, angle: Math.PI / 2, kind: "stop" });
      }
    }
  }
  return out;
}

/* ───────── What sits along the street ───────── */

export type StreetSpot = { x: number; z: number; /** Faces the road (radians about y, model +z towards the road). */ yaw: number };

const KINDS = ["open", "lot", "footpath", "road"] as const;
export type CellKind = (typeof KINDS)[number];
function kindAt(field: StreetField, gx: number, gz: number) {
  const sd = fieldAt(field, gx * STREET_CELL, gz * STREET_CELL);
  return sd < 0 ? 3 : sd < FOOTPATH_WIDTH ? 2 : sd < FOOTPATH_WIDTH + 14 ? 1 : 0;
}
function classifyCells(field: StreetField) {
  const minX = Math.ceil(field.x0 / STREET_CELL), minZ = Math.ceil(field.z0 / STREET_CELL);
  const w = Math.floor((field.x0 + (field.cols - 1) * field.step) / STREET_CELL) - minX + 1, h = Math.floor((field.z0 + (field.rows - 1) * field.step) / STREET_CELL) - minZ + 1;
  const kind = new Uint8Array(w * h);
  for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) kind[z * w + x] = kindAt(field, minX + x, minZ + z);
  return { minX, minZ, w, h, kind };
}
/** Squares of each kind, by the field at their middle: road < 0 <= footpath < 2 <= lot (up to 14 m back). */
export function cellClass(plan: StreetPlan, gx: number, gz: number): CellKind {
  const c = plan.classes;
  if (!c) return "open";
  const x = gx - c.minX, z = gz - c.minZ;
  if (x < 0 || z < 0 || x >= c.w || z >= c.h) return "open";
  return KINDS[c.kind[z * c.w + x]];
}

/**
 * Lot squares inside town blocks: everything a flood from the edge of `bounds` can't reach without
 * crossing a road or footpath. Open land round the town stays meadow.
 */
export function enclosedLots(plan: StreetPlan, bounds: { minX: number; maxX: number; minZ: number; maxZ: number }) {
  const open = (gx: number, gz: number) => { const c = cellClass(plan, gx, gz); return c === "lot" || c === "open"; };
  const reached = new Set<string>(), queue: Array<[number, number]> = [];
  for (let gx = bounds.minX; gx <= bounds.maxX; gx++) for (const gz of [bounds.minZ, bounds.maxZ]) queue.push([gx, gz]);
  for (let gz = bounds.minZ; gz <= bounds.maxZ; gz++) for (const gx of [bounds.minX, bounds.maxX]) queue.push([gx, gz]);
  while (queue.length) {
    const [gx, gz] = queue.pop()!;
    const k = cellKey(gx, gz);
    if (reached.has(k) || gx < bounds.minX || gx > bounds.maxX || gz < bounds.minZ || gz > bounds.maxZ || !open(gx, gz)) continue;
    reached.add(k);
    for (const [dx, dz] of SIDES) queue.push([gx + dx, gz + dz]);
  }
  const out: GridCell[] = [];
  for (let gx = bounds.minX; gx <= bounds.maxX; gx++) for (let gz = bounds.minZ; gz <= bounds.maxZ; gz++) {
    if (!reached.has(cellKey(gx, gz)) && cellClass(plan, gx, gz) === "lot") out.push({ gridX: gx, gridZ: gz });
  }
  return out;
}

/**
 * Lamps and street trees along every straight stretch of kerb: lamps every `lampEvery` metres,
 * trees halfway between, both on the verge just behind the kerb, kept clear of junction corners,
 * doorways and anything built.
 */
export function streetDressing(plan: StreetPlan, keepClear: (x: number, z: number) => boolean, options: { lampEvery?: number; trees?: boolean; lamps?: boolean; benches?: boolean } = {}) {
  const lampEvery = options.lampEvery ?? 16;
  const lamps: StreetSpot[] = [], trees: StreetSpot[] = [], benches: StreetSpot[] = [], signals: StreetSpot[] = [];
  if (!plan.field) return { lamps, trees, benches, signals };
  const { roads, junctionCells } = plan;
  // Kerb lines: for each side, a run of square edges where road meets non-road.
  type Run = { line: number; from: number; to: number; nx: number; nz: number };
  const edges = new Map<string, number[]>();
  for (const key of roads) {
    const [gx, gz] = key.split(":").map(Number);
    if (junctionCells.has(key)) continue;
    for (const [dx, dz] of SIDES) {
      if (roads.has(cellKey(gx + dx, gz + dz))) continue;
      const line = dx !== 0 ? gx * STREET_CELL + dx : gz * STREET_CELL + dz;
      const id = `${dx}:${dz}:${line}`;
      if (!edges.has(id)) edges.set(id, []);
      edges.get(id)!.push(dx !== 0 ? gz : gx);
    }
  }
  const runs: Run[] = [];
  for (const [id, alongs] of edges) {
    const [nx, nz, line] = id.split(":").map(Number);
    alongs.sort((a, b) => a - b);
    let start = alongs[0], prev = alongs[0];
    for (let i = 1; i <= alongs.length; i++) {
      const a = alongs[i];
      if (a === prev + 1) { prev = a; continue; }
      runs.push({ line, from: start * STREET_CELL - STREET_CELL / 2, to: prev * STREET_CELL + STREET_CELL / 2, nx, nz });
      start = a; prev = a;
    }
  }
  const verge = 0.75;
  const clearOfJunctions = (x: number, z: number) => plan.junctions.every((j) => j.cells.every((c) => Math.hypot(c.gridX * STREET_CELL - x, c.gridZ * STREET_CELL - z) > 4.2));
  for (const run of runs) {
    const length = run.to - run.from;
    if (length < 6) continue;
    // Stagger the two sides of a road so lamps alternate.
    const phase = (run.nx + run.nz > 0 ? 0 : lampEvery / 2);
    const first = Math.ceil((run.from + 3 - phase) / lampEvery) * lampEvery + phase;
    const place = (along: number, list: StreetSpot[]) => {
      if (along < run.from + 2.5 || along > run.to - 2.5) return;
      const x = run.nx !== 0 ? run.line + run.nx * verge : along;
      const z = run.nz !== 0 ? run.line + run.nz * verge : along;
      if (!clearOfJunctions(x, z) || !keepClear(x, z)) return;
      // On a curve or a cul-de-sac the kerb isn't where the square edge is: skip.
      const sd = fieldAt(plan.field!, x, z);
      if (sd < 0.35 || sd > 1.3) return;
      if (plan.culDeSacs.some((d) => Math.hypot(x - d.x, z - d.z) < d.r + 3)) return;
      list.push({ x, z, yaw: Math.atan2(-run.nx, -run.nz) });
    };
    let n = 0;
    for (let a = first; a <= run.to; a += lampEvery, n++) {
      if (options.lamps !== false) place(a, lamps);
      if (options.trees !== false) place(a + lampEvery / 2, trees);
      // Every other gap gets a bench, facing across the footpath, a step from the tree.
      if (options.benches && n % 2 === 1) place(a + lampEvery / 2 + 3, benches);
    }
  }
  // Traffic lights on two opposite corners of every crossroads, on the footpath where the kerb curves.
  for (const j of plan.junctions) {
    if (j.arms.length < 4) continue;
    for (const [dx, dz] of [[1, 1], [-1, -1]] as const) {
      const len = Math.SQRT2;
      for (let t = 2; t < 12; t += 0.25) {
        const x = j.centreX + (STREET_CELL / 2) * dx + dx * t / len, z = j.centreZ + (STREET_CELL / 2) * dz + dz * t / len;
        if (fieldAt(plan.field, x, z) >= 0.75) { signals.push({ x, z, yaw: Math.atan2(-dx, -dz) }); break; }
      }
    }
  }
  return { lamps, trees, benches, signals };
}

export type StreetSurroundings = ReturnType<typeof streetDressing> & {
  /** Empty lot squares inside town blocks: mown lawn, not bare ground. */
  lawns: GridCell[];
  /** Low fence along empty street frontage: each square with the directions its rails run. */
  fences: Array<{ gridX: number; gridZ: number; dirs: Array<[number, number]> }>;
};

/**
 * Everything the street adds by itself at a street level: lamps (all levels), street trees (2+),
 * benches (3+), traffic lights on crossroads, lawn on empty lots inside blocks and a fence along their
 * frontage. Nothing is placed on a square in `occupied`, in water or within 2.4 m of a doorway.
 */
export function streetSurroundings(plan: StreetPlan, occupied: ReadonlySet<string>, water: ReadonlySet<string>, bounds: { minX: number; maxX: number; minZ: number; maxZ: number }, options: { level?: number; doors?: ReadonlyArray<{ x: number; z: number }>; lots?: boolean; lampEvery?: number } = {}): StreetSurroundings {
  const level = options.level ?? 2, doors = options.doors ?? [], lampEvery = options.lampEvery;
  const square = (x: number, z: number) => cellKey(Math.round(x / STREET_CELL), Math.round(z / STREET_CELL));
  const clear = (x: number, z: number) => !occupied.has(square(x, z)) && doors.every((d) => Math.hypot(d.x - x, d.z - z) > 2.4);
  // Lamps light bridges too; trees and benches keep to dry land.
  const dry = (x: number, z: number) => clear(x, z) && !water.has(square(x, z));
  const lit = streetDressing(plan, clear, { trees: false, lampEvery });
  const dressing = { ...streetDressing(plan, dry, { trees: level >= 2, benches: level >= 3, lamps: false, lampEvery }), lamps: lit.lamps };
  const lawns: GridCell[] = [], fences: StreetSurroundings["fences"] = [];
  if (options.lots === false) return { ...dressing, lawns, fences };
  const inBlocks = new Set(enclosedLots(plan, bounds).map((c) => cellKey(c.gridX, c.gridZ)));
  const free = (gx: number, gz: number) => inBlocks.has(cellKey(gx, gz)) && !occupied.has(cellKey(gx, gz)) && !water.has(cellKey(gx, gz));
  const frontage = (gx: number, gz: number) => free(gx, gz) && SIDES.some(([dx, dz]) => cellClass(plan, gx + dx, gz + dz) === "footpath");
  for (const key of inBlocks) {
    const [gx, gz] = key.split(":").map(Number);
    if (!free(gx, gz)) continue;
    lawns.push({ gridX: gx, gridZ: gz });
    if (!frontage(gx, gz)) continue;
    fences.push({ gridX: gx, gridZ: gz, dirs: SIDES.filter(([dx, dz]) => frontage(gx + dx, gz + dz)).map(([dx, dz]) => [dx, dz] as [number, number]) });
  }
  return { ...dressing, lawns, fences };
}

/* ───────── Buildings that face the street ───────── */

export type SnapItem = { width: number; depth: number; /** Squares of front garden between the building and the footpath. */ setback: number };
export type Rotation = 0 | 90 | 180 | 270;
export type SnappedPlacement = { gridX: number; gridZ: number; rotation: Rotation; /** Front-door point on the footpath edge, and the way out. */ door: { x: number; z: number; dx: number; dz: number } };

const FRONT: Record<Rotation, [number, number]> = { 0: [0, 1], 90: [1, 0], 180: [0, -1], 270: [-1, 0] };

/** The squares a footprint covers (same rule as the hub: an even span sits between grid points). */
export function footprintCells(gridX: number, gridZ: number, width: number, depth: number, rotation: Rotation) {
  const [w, d] = rotation === 90 || rotation === 270 ? [depth, width] : [width, depth];
  const sx = gridX - Math.floor(w / 2), sz = gridZ - Math.floor(d / 2);
  const out: GridCell[] = [];
  for (let x = 0; x < w; x++) for (let z = 0; z < d; z++) out.push({ gridX: sx + x, gridZ: sz + z });
  return { cells: out, minX: sx, minZ: sz, maxX: sx + w - 1, maxZ: sz + d - 1 };
}

/**
 * Where a building dropped near (dropX, dropZ) lands: the nearest spot where its front looks straight
 * onto a footpath (after its front garden), turned to face it, without covering road, footpath, water
 * or anything else. Ties go to spots flush against a neighbour (no thin gaps). Null when nothing fits
 * nearby, so the builder falls back to free placing.
 */
export function snapToStreet(plan: StreetPlan, item: SnapItem, dropX: number, dropZ: number, taken: ReadonlySet<string>, options: { reach?: number; water?: ReadonlySet<string> } = {}): SnappedPlacement | null {
  if (!plan.field) return null;
  const reach = options.reach ?? 9;
  const cls = (gx: number, gz: number) => cellClass(plan, gx, gz);
  let best: { score: number; snap: SnappedPlacement } | null = null;
  for (const rotation of [0, 90, 180, 270] as const) {
    const [fx, fz] = FRONT[rotation];
    for (let ox = -reach; ox <= reach; ox++) for (let oz = -reach; oz <= reach; oz++) {
      const gx = dropX + ox, gz = dropZ + oz;
      const box = footprintCells(gx, gz, item.width, item.depth, rotation);
      // Everything under the building is plain lot, free and dry.
      let ok = true;
      for (const c of box.cells) {
        const kind = cls(c.gridX, c.gridZ);
        if (kind === "road" || kind === "footpath") { ok = false; break; }
      }
      if (ok) for (const c of box.cells) {
        const k = cellKey(c.gridX, c.gridZ);
        if (taken.has(k) || options.water?.has(k)) { ok = false; break; }
      }
      if (!ok) continue;
      // The row in front (after the garden) is footpath along at least 70% of the frontage, and the garden is clear lot.
      const frontRow: GridCell[] = [], garden: GridCell[] = [];
      const span = fx !== 0 ? [box.minZ, box.maxZ] : [box.minX, box.maxX];
      const edge = fx > 0 ? box.maxX : fx < 0 ? box.minX : fz > 0 ? box.maxZ : box.minZ;
      for (let a = span[0]; a <= span[1]; a++) {
        for (let s = 1; s <= item.setback; s++) garden.push(fx !== 0 ? { gridX: edge + fx * s, gridZ: a } : { gridX: a, gridZ: edge + fz * s });
        frontRow.push(fx !== 0 ? { gridX: edge + fx * (item.setback + 1), gridZ: a } : { gridX: a, gridZ: edge + fz * (item.setback + 1) });
      }
      if (garden.some((c) => taken.has(cellKey(c.gridX, c.gridZ)) || cls(c.gridX, c.gridZ) !== "lot")) continue;
      // Curved frontage (a cul-de-sac) counts squares just behind a footpath too.
      const onPath = frontRow.filter((c) => cls(c.gridX, c.gridZ) === "footpath").length;
      const near = frontRow.filter((c) => cls(c.gridX, c.gridZ) === "footpath" || fieldAt(plan.field!, c.gridX * STREET_CELL, c.gridZ * STREET_CELL) < FOOTPATH_WIDTH + 2.2).length;
      if (onPath < 1 || near < frontRow.length * 0.7) continue;
      // Prefer flush neighbours or a real gap; a single empty square between buildings looks untidy.
      let sliver = 0;
      for (const side of [-1, 1]) {
        const at = side < 0 ? span[0] - 1 : span[1] + 1, beyond = side < 0 ? span[0] - 2 : span[1] + 2;
        const mid = fx !== 0 ? Math.round((box.minX + box.maxX) / 2) : Math.round((box.minZ + box.maxZ) / 2);
        const free = (a: number) => !taken.has(fx !== 0 ? cellKey(mid, a) : cellKey(a, mid));
        if (free(at) && !free(beyond)) sliver += 3;
      }
      const centreX = (box.minX + box.maxX) / 2, centreZ = (box.minZ + box.maxZ) / 2;
      const score = Math.hypot(centreX - dropX, centreZ - dropZ) + sliver + (onPath < frontRow.length ? 1.5 : 0);
      if (!best || score < best.score) {
        const doorAlong = fx !== 0 ? (box.minZ + box.maxZ) / 2 : (box.minX + box.maxX) / 2;
        const doorEdge = (edge + (fx || fz) * (item.setback + 0.5)) * STREET_CELL;
        best = { score, snap: { gridX: gx, gridZ: gz, rotation, door: fx !== 0 ? { x: doorEdge, z: doorAlong * STREET_CELL, dx: fx, dz: 0 } : { x: doorAlong * STREET_CELL, z: doorEdge, dx: 0, dz: fz } } };
      }
    }
  }
  return best?.snap ?? null;
}

/* ───────── Drawing a road with a finger ───────── */

export type StrokeResult = {
  /** Road squares to add (bridge squares included). */
  cells: GridCell[];
  /** Water squares the road crosses (it becomes a bridge there). */
  bridges: GridCell[];
  /** Squares the stroke wanted but something built is in the way (shown red; the road stops short). */
  blocked: GridCell[];
  /** The tidy centre line, for the preview: axis-aligned points in world metres. */
  centreLine: Array<[number, number]>;
  /** Snapped onto an existing road at the start and/or end. */
  joined: { start: boolean; end: boolean };
};

/** Two-square roads are centred on the line between two squares: world metres 4k + 1. */
const snapCentre = (v: number) => Math.round((v - 1) / 4) * 4 + 1;

function simplify(points: Array<[number, number]>, tolerance: number): Array<[number, number]> {
  if (points.length < 3) return points;
  const [ax, az] = points[0], [bx, bz] = points[points.length - 1];
  const len = Math.hypot(bx - ax, bz - az) || 1;
  let worst = 0, index = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const [px, pz] = points[i];
    const d = Math.abs((bx - ax) * (az - pz) - (ax - px) * (bz - az)) / len;
    if (d > worst) { worst = d; index = i; }
  }
  if (worst <= tolerance) return [points[0], points[points.length - 1]];
  return [...simplify(points.slice(0, index + 1), tolerance).slice(0, -1), ...simplify(points.slice(index), tolerance)];
}

/**
 * If a finger end is on or within about 5 m of a road, move it onto that road's centre line and say which way
 * the road runs, so the new road leaves it square (a T-junction) instead of running alongside it.
 */
function landOnRoad(point: [number, number], roads: ReadonlySet<string>): { at: [number, number]; roadAlongX: boolean } | null {
  let best: { d: number; gx: number; gz: number } | null = null;
  const cx = Math.round(point[0] / STREET_CELL), cz = Math.round(point[1] / STREET_CELL);
  for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) {
    if (!roads.has(cellKey(cx + dx, cz + dz))) continue;
    const d = Math.hypot((cx + dx) * STREET_CELL - point[0], (cz + dz) * STREET_CELL - point[1]);
    if (d <= 6.5 && (!best || d < best.d)) best = { d, gx: cx + dx, gz: cz + dz };
  }
  if (!best) return null;
  const run = (dx: number, dz: number) => { let n = 1; for (let k = 1; roads.has(cellKey(best!.gx + dx * k, best!.gz + dz * k)); k++) n++; for (let k = 1; roads.has(cellKey(best!.gx - dx * k, best!.gz - dz * k)); k++) n++; return n; };
  const roadAlongX = run(1, 0) >= run(0, 1);
  // The road's middle: between its two squares across.
  const acrossLow = (dx: number, dz: number) => { let k = 0; while (roads.has(cellKey(best!.gx - dx * (k + 1), best!.gz - dz * (k + 1)))) k++; return k; };
  if (roadAlongX) {
    const low = best.gz - acrossLow(0, 1);
    return { at: [snapCentre(point[0]), (low + 0.5) * STREET_CELL], roadAlongX };
  }
  const low = best.gx - acrossLow(1, 0);
  return { at: [(low + 0.5) * STREET_CELL, snapCentre(point[1])], roadAlongX };
}

/**
 * Turns a finger drag (world metres) into a tidy two-lane road: straight runs on the grid, one neat
 * corner for a diagonal drag, ends that start or finish on a road join it square (a T-junction),
 * bridges over water, and a stop short of anything built.
 */
export function tidyRoadStroke(points: Array<[number, number]>, existing: ReadonlySet<string>, water: ReadonlySet<string>, built: ReadonlySet<string>): StrokeResult {
  const result: StrokeResult = { cells: [], bridges: [], blocked: [], centreLine: [], joined: { start: false, end: false } };
  if (points.length < 2) return result;
  const simple = simplify(points, 3.5);
  const startOn = landOnRoad(simple[0], existing), endOn = landOnRoad(simple[simple.length - 1], existing);
  result.joined = { start: Boolean(startOn), end: Boolean(endOn) };
  const ends: Array<[number, number]> = simple.map(([x, z]) => [snapCentre(x), snapCentre(z)]);
  if (startOn) ends[0] = startOn.at;
  if (endOn) ends[ends.length - 1] = endOn.at;
  // Axis-aligned corners: a leg that leans less than about 18 degrees just straightens; a real
  // diagonal bends once. Off a road, the first stretch leaves it square; otherwise it bends the way
  // the finger first moved.
  const corners: Array<[number, number]> = [ends[0]];
  for (let i = 1; i < ends.length; i++) {
    const [px, pz] = corners[corners.length - 1];
    let [tx, tz] = ends[i];
    const last = i === ends.length - 1;
    if (tx === px && tz === pz) continue;
    if (tx !== px && tz !== pz) {
      const lean = Math.abs(tx - px) / Math.abs(tz - pz);
      // Arriving on a road, the last stretch must meet it square, so never just straighten.
      let arrive = Boolean(last && endOn);
      // Arriving nearly square already: slide the end along the road it lands on instead of bending.
      const onRoadAt = (x: number, z: number) => existing.has(cellKey(Math.round((x - 1) / STREET_CELL), Math.round((z - 1) / STREET_CELL)));
      if (arrive && lean > 3 && !endOn!.roadAlongX && onRoadAt(tx, pz)) { tz = pz; arrive = false; ends[i] = [tx, tz]; }
      else if (arrive && lean < 1 / 3 && endOn!.roadAlongX && onRoadAt(px, tz)) { tx = px; arrive = false; ends[i] = [tx, tz]; }
      if (tx === px || tz === pz) { corners.push([tx, tz]); continue; }
      if (!arrive && lean > 3) tz = pz;
      else if (!arrive && lean < 1 / 3) tx = px;
      else {
        let firstAlongX: boolean;
        if (i === 1 && startOn) firstAlongX = !startOn.roadAlongX;
        else if (arrive) firstAlongX = endOn!.roadAlongX;
        else {
          const from = simple[i - 1];
          const lead = points.find((p) => Math.hypot(p[0] - from[0], p[1] - from[1]) > 5) ?? simple[i];
          firstAlongX = Math.abs(lead[0] - from[0]) >= Math.abs(lead[1] - from[1]);
        }
        corners.push(firstAlongX ? [tx, pz] : [px, tz]);
      }
    }
    corners.push([tx, tz]);
  }
  // Lay two squares across along each run, in order, stopping at the first thing built in the way.
  const seen = new Set<string>();
  const add = (c: GridCell) => {
    const k = cellKey(c.gridX, c.gridZ);
    if (seen.has(k) || existing.has(k)) return;
    seen.add(k);
    result.cells.push(c);
    if (water.has(k)) result.bridges.push(c);
  };
  const line: Array<[number, number]> = [corners[0]];
  for (let i = 1; i < corners.length; i++) {
    const [ax, az] = corners[i - 1], [bx, bz] = corners[i];
    const alongX = az === bz;
    const from = alongX ? ax : az, to = alongX ? bx : bz, dir = Math.sign(to - from);
    // Squares are centred on even metres; the road covers the squares either side of its odd centre line.
    const pairAt = (along: number): GridCell[] => alongX
      ? [{ gridX: along / STREET_CELL, gridZ: (az - 1) / STREET_CELL }, { gridX: along / STREET_CELL, gridZ: (az + 1) / STREET_CELL }]
      : [{ gridX: (ax - 1) / STREET_CELL, gridZ: along / STREET_CELL }, { gridX: (ax + 1) / STREET_CELL, gridZ: along / STREET_CELL }];
    // From one square-centre past the start corner to one past the end corner (so corners fill in).
    const first = from - dir, lastAlong = to + dir;
    for (let along = first; dir > 0 ? along <= lastAlong : along >= lastAlong; along += dir * STREET_CELL) {
      const pair = pairAt(along);
      if (pair.some((c) => built.has(cellKey(c.gridX, c.gridZ)))) {
        // Show the rest of this stretch in red, and end the road one square short.
        for (let rest = along; dir > 0 ? rest <= lastAlong : rest >= lastAlong; rest += dir * STREET_CELL) result.blocked.push(...pairAt(rest));
        line.push(alongX ? [along - dir * 3, az] : [ax, along - dir * 3]);
        result.centreLine = line;
        result.joined.end = false;
        return result;
      }
      pair.forEach(add);
    }
    line.push([bx, bz]);
  }
  result.centreLine = line;
  return result;
}
