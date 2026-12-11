import * as THREE from "three";
import { DecalGeometry } from "three/examples/jsm/geometries/DecalGeometry.js";
import type { FaceType } from "@/lib/avatar/outfit";
import { acquireFaceTexture } from "./drawn-face";

/** What the head itself shows: skin colour, which face, and the brow colour (the hair's shade). */
export type HeadLook = { skin: string; face: FaceType; brows: string };

/** Sculpted face parts the drawn face replaces (matched on material name), plus the sculpted brows. */
const SCULPTED_FACE = new Set(["Eye white", "Iris", "Pupil", "Smile", "Ear blush"]);
const materialName = (mesh: THREE.Mesh) => (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material)?.name;

type Shapes = { skin: THREE.BufferGeometry; face: THREE.BufferGeometry };
/** The smoothed head and the face decal depend only on the sculpt, so they are made once and shared. */
const SHAPES = new WeakMap<THREE.Object3D, Shapes>();

/**
 * The explorer head with a drawn face: the sculpted head with its nose smoothed away and its eyes,
 * mouth and brows replaced by one flat drawing. Hair is added separately (it changes more often).
 * `faceSize` is the face texture's pixel size: 512 in the worlds, 1024 for close-ups.
 */
export function createDrawnFaceHead(scene: THREE.Object3D, look: HeadLook, faceSize: 512 | 1024 = 512) {
  const source = scene.getObjectByName("Head");
  if (!source) throw new Error("Explorer head asset is missing its Head pivot");
  const root = source.clone(true);
  // The asset face is centred .32 above its pivot; the explorer face is at 1.12.
  root.position.set(0, 0.8, 0);
  root.updateMatrixWorld(true);

  let skin: THREE.Mesh | undefined, eyes: THREE.Mesh | undefined;
  root.traverse(node => {
    if (node.name === "WardrobeHair" || node.name === "Head_Hair") node.visible = false;
    if (!(node instanceof THREE.Mesh)) return;
    const name = materialName(node);
    if (name === "Eye white") eyes = node;
    if (name === "Skin" && node.name.startsWith("Head_")) skin = node;
    if (SCULPTED_FACE.has(name ?? "")) node.visible = false;
    // The head casts a shadow but takes none: a hat brim's shadow smudges across a drawn face.
    node.castShadow = node.visible;
    node.receiveShadow = false;
  });
  if (!skin || !eyes) throw new Error("Explorer head asset is missing its skin or eyes");

  let shapes = SHAPES.get(source);
  if (!shapes) SHAPES.set(source, shapes = shapeHead(root, skin, eyes));

  const materials: THREE.Material[] = [];
  const skinMaterial = (skin.material as THREE.MeshStandardMaterial).clone();
  skinMaterial.color.set(look.skin);
  // Matte skin, front faces only: the smoothed nose leaves a few inside-out triangles under the new surface.
  skinMaterial.roughness = Math.max(skinMaterial.roughness, 0.88);
  skinMaterial.side = THREE.FrontSide;
  materials.push(skinMaterial);
  root.traverse(node => {
    if (node instanceof THREE.Mesh && materialName(node) === "Skin") node.material = skinMaterial;
  });
  skin.geometry = shapes.skin;

  const face = acquireFaceTexture(look.face, look.brows, faceSize);
  const faceMaterial = new THREE.MeshStandardMaterial({
    map: face.texture, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, roughness: 0.85,
  });
  materials.push(faceMaterial);
  // The face hangs off the head root, not the skin, so worlds that merge still meshes (StaticMerge)
  // can fold the skin into a batch without hiding the face with it.
  const decal = new THREE.Mesh(shapes.face, faceMaterial);
  decal.name = "DrawnFace";
  root.add(decal);

  return {
    root,
    dispose: () => { materials.forEach(material => material.dispose()); face.release(); },
  };
}

/** Smooths the nose away and lays a square decal over the front of the face (in the head root's space), sized from the sculpted eyes. */
function shapeHead(root: THREE.Object3D, skin: THREE.Mesh, eyes: THREE.Mesh): Shapes {
  const geometry = flattenNose(skin.geometry.clone());
  // Build the decal against the smoothed head, in the head's own space.
  const probe = new THREE.Mesh(geometry, skin.material);
  probe.matrixWorld.copy(skin.matrixWorld);
  const eyeBox = new THREE.Box3().setFromObject(eyes);
  const headQuat = skin.getWorldQuaternion(new THREE.Quaternion());
  const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(headQuat);
  const eyeCentre = eyeBox.getCenter(new THREE.Vector3());
  // The drawing's eyes are 156 units apart in its 512 frame; match the sculpted eye spacing.
  const size = (eyeBox.getSize(new THREE.Vector3()).x * 0.66 * 512) / 156;
  const centre = eyeCentre.clone().add(new THREE.Vector3(0, -(0.5 - 222 / 512) * size, 0).applyQuaternion(headQuat));
  const hit = new THREE.Raycaster(centre.clone().addScaledVector(forward, 1), forward.clone().negate()).intersectObject(probe, false)[0];
  const face = new DecalGeometry(probe, hit?.point ?? centre, new THREE.Euler().setFromQuaternion(headQuat), new THREE.Vector3(size, size, 0.5));
  face.applyMatrix4(root.matrixWorld.clone().invert());
  return { skin: geometry, face };
}

/**
 * Drawn faces have no nose. Rebuilds that patch of the face from a smooth surface fitted to the
 * cheeks around it (least squares: z = a + b·dx² + c·dy + d·dy²), and shades the patch from that
 * surface so no outline of the old nose shows.
 */
function flattenNose(geometry: THREE.BufferGeometry) {
  geometry.computeBoundingBox();
  const bb = geometry.boundingBox!, midX = (bb.min.x + bb.max.x) / 2, front = bb.max.z;
  const p = geometry.getAttribute("position"), v = new THREE.Vector3();
  let noseY = 0, count = 0;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    if (v.z > front - 0.05 && Math.abs(v.x - midX) < 0.06) { noseY += v.y; count++; }
  }
  noseY /= Math.max(1, count);
  const reach = (x: number, y: number) => Math.hypot((x - midX) / 0.16, (y - noseY) / 0.13);
  const near = (z: number) => z > front - 0.2;

  const rows: number[][] = [], zs: number[] = [];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const r = reach(v.x, v.y);
    if (near(v.z) && r > 1.3 && r < 1.9) { const dx = v.x - midX, dy = v.y - noseY; rows.push([1, dx * dx, dy, dy * dy]); zs.push(v.z); }
  }
  const [a, b, c, d] = leastSquares(rows, zs);
  const fit = (dx: number, dy: number) => a + b * dx * dx + c * dy + d * dy * dy;

  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const r = reach(v.x, v.y);
    if (r >= 1.3 || !near(v.z)) continue;
    p.setZ(i, THREE.MathUtils.lerp(v.z, fit(v.x - midX, v.y - noseY), 1 - THREE.MathUtils.smoothstep(r, 0.8, 1.3)));
  }
  p.needsUpdate = true;
  geometry.computeVertexNormals();

  const n = geometry.getAttribute("normal"), smooth = new THREE.Vector3(), current = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const r = reach(v.x, v.y);
    if (r >= 1.3 || !near(v.z)) continue;
    const dx = v.x - midX, dy = v.y - noseY;
    smooth.set(-2 * b * dx, -(c + 2 * d * dy), 1).normalize();
    current.fromBufferAttribute(n, i).lerp(smooth, 1 - THREE.MathUtils.smoothstep(r, 0.9, 1.3)).normalize();
    n.setXYZ(i, current.x, current.y, current.z);
  }
  n.needsUpdate = true;
  return geometry;
}

/** Solves the normal equations for a small least-squares fit (Gauss-Jordan with partial pivoting). */
function leastSquares(rows: number[][], ys: number[]) {
  const k = rows[0]?.length ?? 0;
  const m = Array.from({ length: k }, (_, i) => [
    ...Array.from({ length: k }, (_, j) => rows.reduce((sum, row) => sum + row[i] * row[j], 0)),
    rows.reduce((sum, row, r) => sum + row[i] * ys[r], 0),
  ]);
  for (let col = 0; col < k; col++) {
    const pivot = m.reduce((best, row, r) => (r >= col && Math.abs(row[col]) > Math.abs(m[best][col]) ? r : best), col);
    [m[col], m[pivot]] = [m[pivot], m[col]];
    for (let r = 0; r < k; r++) {
      if (r === col) continue;
      const f = m[r][col] / m[col][col];
      for (let j = col; j <= k; j++) m[r][j] -= f * m[col][j];
    }
  }
  return m.map((row, i) => row[k] / row[i]);
}
