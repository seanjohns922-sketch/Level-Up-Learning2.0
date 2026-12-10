// drei's <RoundedBox> works out its smooth-edged shape again for every copy, which is slow when a
// street has hundreds of lamps and fences. This builds the same shape once per size and shares it.
import { ExtrudeGeometry, Shape, type BufferGeometry } from "three";
import { toCreasedNormals } from "three-stdlib";

const EPS = 0.00001;
const CREASE_ANGLE = 0.4;
const BEVEL_SEGMENTS = 4;
const shared = new Map<string, BufferGeometry>();

// The same outline drei draws: a rounded rectangle pushed out to the box's depth.
function outline(width: number, height: number, radius: number) {
  const shape = new Shape();
  const r = radius - EPS;
  shape.absarc(EPS, EPS, EPS, -Math.PI / 2, -Math.PI, true);
  shape.absarc(EPS, height - r * 2, EPS, Math.PI, Math.PI / 2, true);
  shape.absarc(width - r * 2, height - r * 2, EPS, Math.PI / 2, 0, true);
  shape.absarc(width - r * 2, EPS, EPS, 0, -Math.PI / 2, true);
  return shape;
}

/** A rounded box matching drei's <RoundedBox args radius smoothness>, shared between every copy of that size. Never dispose it. */
export function roundedBoxGeometry(width: number, height: number, depth: number, radius: number, smoothness: number): BufferGeometry {
  const key = [width, height, depth, radius, smoothness].map((n) => Math.round(n * 1e4)).join(":");
  const cached = shared.get(key);
  if (cached) return cached;
  const geometry = new ExtrudeGeometry(outline(width, height, radius), {
    depth: depth - radius * 2,
    bevelEnabled: true,
    bevelSegments: BEVEL_SEGMENTS * 2,
    steps: 1,
    bevelSize: radius - EPS,
    bevelThickness: radius,
    curveSegments: smoothness,
  });
  geometry.center();
  const finished = toCreasedNormals(geometry, CREASE_ANGLE);
  shared.set(key, finished);
  return finished;
}
