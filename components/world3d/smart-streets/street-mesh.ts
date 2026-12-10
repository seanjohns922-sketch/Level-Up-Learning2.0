// Meshes cut from the smart-streets distance field (MOCKUP). A "band" is every point whose field value
// lies between two limits, triangulated by clipping each field square against those limits with
// linear interpolation (neighbouring squares share their cut points, so there are no cracks). Whole
// squares inside the band are merged into row strips, so a long straight road is a handful of quads.
import * as THREE from "three";
import type { StreetField } from "@/lib/world3d/smart-streets";

type Vtx = { x: number; z: number; v: number[] };

/** Clip a polygon to values[k] <= limit (sign 1) or >= limit (sign -1). */
function clip(poly: Vtx[], k: number, limit: number, sign: 1 | -1): Vtx[] {
  const out: Vtx[] = [];
  const inside = (p: Vtx) => sign * (p.v[k] - limit) <= 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const ia = inside(a), ib = inside(b);
    if (ia) out.push(a);
    if (ia !== ib) {
      const t = (limit - a.v[k]) / (b.v[k] - a.v[k]);
      out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, v: a.v.map((va, n) => va + (b.v[n] - va) * t) });
    }
  }
  return out;
}

export type BandLimit = { field: Float32Array; min?: number; max?: number };

/**
 * A flat mesh (in the xz plane, y = 0, facing up) of every point that meets all the limits. Extra
 * fields must share the street field's sampling. UVs are world metres / uvScale.
 */
export function bandGeometry(field: StreetField, limits: BandLimit[], uvScale = 1): THREE.BufferGeometry {
  const { x0, z0, step, cols, rows } = field;
  const pos: number[] = [], uv: number[] = [];
  const tri = (a: Vtx, b: Vtx, c: Vtx) => {
    // Counter-clockwise seen from above (+y): xz winding must be clockwise in (x, z).
    for (const p of [a, c, b]) { pos.push(p.x, 0, p.z); uv.push(p.x / uvScale, -p.z / uvScale); }
  };
  const inAll = (i: number) => limits.every((l) => (l.min === undefined || l.field[i] >= l.min) && (l.max === undefined || l.field[i] <= l.max));
  const outAny = (idx: number[]) => limits.some((l) => (l.max !== undefined && idx.every((i) => l.field[i] > l.max!)) || (l.min !== undefined && idx.every((i) => l.field[i] < l.min!)));
  for (let j = 0; j < rows - 1; j++) {
    let runStart = -1;
    const flush = (end: number) => {
      if (runStart < 0) return;
      const xa = x0 + runStart * step, xb = x0 + end * step, za = z0 + j * step, zb = za + step;
      const v = { v: [] as number[] };
      tri({ x: xa, z: za, ...v }, { x: xb, z: za, ...v }, { x: xb, z: zb, ...v });
      tri({ x: xa, z: za, ...v }, { x: xb, z: zb, ...v }, { x: xa, z: zb, ...v });
      runStart = -1;
    };
    for (let i = 0; i < cols - 1; i++) {
      const idx = [j * cols + i, j * cols + i + 1, (j + 1) * cols + i + 1, (j + 1) * cols + i];
      if (idx.every(inAll)) { if (runStart < 0) runStart = i; continue; }
      flush(i);
      if (outAny(idx)) continue;
      const xa = x0 + i * step, za = z0 + j * step;
      let poly: Vtx[] = [
        { x: xa, z: za, v: limits.map((l) => l.field[idx[0]]) },
        { x: xa + step, z: za, v: limits.map((l) => l.field[idx[1]]) },
        { x: xa + step, z: za + step, v: limits.map((l) => l.field[idx[2]]) },
        { x: xa, z: za + step, v: limits.map((l) => l.field[idx[3]]) },
      ];
      limits.forEach((l, k) => {
        if (l.max !== undefined) poly = clip(poly, k, l.max, 1);
        if (l.min !== undefined && poly.length) poly = clip(poly, k, l.min, -1);
      });
      for (let t = 1; t + 1 < poly.length; t++) tri(poly[0], poly[t], poly[t + 1]);
    }
    flush(cols - 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  const normals = new Float32Array(pos.length);
  for (let i = 1; i < normals.length; i += 3) normals[i] = 1;
  g.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  g.computeBoundingSphere();
  return g;
}

/**
 * Upright walls where the field crosses `level` (a kerb face, a footpath edge), from y0 to y1, facing
 * towards larger field values (outward) unless `inward`. Only where `keep` (another field) is within limits.
 */
export function contourWallGeometry(field: StreetField, level: number, y0: number, y1: number, options: { inward?: boolean; keep?: BandLimit[] } = {}): THREE.BufferGeometry {
  const { x0, z0, step, cols, rows, sd } = field;
  const pos: number[] = [], nor: number[] = [];
  const keepAt = (x: number, z: number) => {
    if (!options.keep?.length) return true;
    const i = Math.min(cols - 1, Math.max(0, Math.round((x - x0) / step))), j = Math.min(rows - 1, Math.max(0, Math.round((z - z0) / step)));
    const k = j * cols + i;
    return options.keep.every((l) => (l.min === undefined || l.field[k] >= l.min) && (l.max === undefined || l.field[k] <= l.max));
  };
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
    const idx = [j * cols + i, j * cols + i + 1, (j + 1) * cols + i + 1, (j + 1) * cols + i];
    const xa = x0 + i * step, za = z0 + j * step;
    const corners = [[xa, za], [xa + step, za], [xa + step, za + step], [xa, za + step]];
    const cuts: Array<[number, number]> = [];
    for (let e = 0; e < 4; e++) {
      const a = sd[idx[e]] - level, b = sd[idx[(e + 1) % 4]] - level;
      if ((a < 0) === (b < 0)) continue;
      const t = a / (a - b);
      const [ax, az] = corners[e], [bx, bz] = corners[(e + 1) % 4];
      cuts.push([ax + (bx - ax) * t, az + (bz - az) * t]);
    }
    if (cuts.length < 2) continue;
    const pairs = cuts.length === 4 ? [[cuts[0], cuts[1]], [cuts[2], cuts[3]]] : [[cuts[0], cuts[1]]];
    for (const [p, q] of pairs) {
      const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2;
      if (!keepAt(mx, mz)) continue;
      // Outward = up the field's slope.
      const gx = (sd[idx[1]] + sd[idx[2]]) - (sd[idx[0]] + sd[idx[3]]), gz = (sd[idx[3]] + sd[idx[2]]) - (sd[idx[0]] + sd[idx[1]]);
      let nx = -(q[1] - p[1]), nz = q[0] - p[0];
      const len = Math.hypot(nx, nz) || 1; nx /= len; nz /= len;
      if (nx * gx + nz * gz < 0) { nx = -nx; nz = -nz; }
      if (options.inward) { nx = -nx; nz = -nz; }
      // Wind so the face points along (nx, nz).
      const [a, b] = (q[0] - p[0]) * nz - (q[1] - p[1]) * nx > 0 ? [p, q] : [q, p];
      pos.push(a[0], y0, a[1], b[0], y0, b[1], b[0], y1, b[1], a[0], y0, a[1], b[0], y1, b[1], a[0], y1, a[1]);
      for (let k = 0; k < 6; k++) nor.push(nx, 0, nz);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.computeBoundingSphere();
  return g;
}

/** A field of the same sampling that is negative inside a set of grid squares (water, bridges). */
export function cellSetField(field: StreetField, cells: ReadonlySet<string>, cell = 2): Float32Array {
  const out = new Float32Array(field.cols * field.rows);
  for (let j = 0; j < field.rows; j++) for (let i = 0; i < field.cols; i++) {
    const x = field.x0 + i * field.step, z = field.z0 + j * field.step;
    const gx = Math.round(x / cell), gz = Math.round(z / cell);
    if (!cells.has(`${gx}:${gz}`)) { out[j * field.cols + i] = field.step / 2; continue; }
    // Inside: negative by the distance to the square's nearest edge (so a band can stop at its edge).
    const ex = cell / 2 - Math.abs(x - gx * cell), ez = cell / 2 - Math.abs(z - gz * cell);
    out[j * field.cols + i] = -Math.min(ex, ez);
  }
  return out;
}
