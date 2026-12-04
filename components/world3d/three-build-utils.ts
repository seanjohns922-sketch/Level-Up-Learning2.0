// Small helpers shared by the code-built 3D scenery (the bigger hub, the
// treehouse and its rooms). Client-only: canvas textures need the DOM.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** A stable pseudo-random number in [0, 1) for index i, so scenery is identical on every load. */
export function hash01(i: number, salt = 311.7) {
  const x = Math.sin(i * 127.1 + salt) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Remembers a pure builder's result for the life of the page, keyed by its first argument (any
 * further arguments must follow from the first), so a world mounted again (back from a lesson, or
 * a level revisited) reuses its terrain and placements instead of working them out again. A
 * geometry kept this way may still be disposed on unmount: three uploads it again when next drawn.
 */
export function rememberBuilds<K, R extends unknown[], V>(build: (key: K, ...rest: R) => V): (key: K, ...rest: R) => V {
  const built = new Map<K, V>();
  return (key, ...rest) => {
    if (!built.has(key)) built.set(key, build(key, ...rest));
    return built.get(key) as V;
  };
}

/** A texture painted with the 2D canvas API. */
export function canvasTexture(width: number, height: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, { repeat, anisotropy = 4 }: { repeat?: [number, number]; anisotropy?: number } = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (context) draw(context, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  if (repeat) {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(...repeat);
  }
  return texture;
}

/** Pale ghost gum bark: cream with soft peeling patches. Larger sizes are used up close (inside the treehouse). */
export function ghostGumBarkTexture(repeat: [number, number], size: 128 | 256 = 128) {
  return canvasTexture(size, size * 2, (g, w, h) => {
    const k = size / 128;
    g.fillStyle = "#ece5d6";
    g.fillRect(0, 0, w, h);
    g.globalAlpha = 0.55;
    for (let i = 0; i < 40 * k; i++) {
      g.fillStyle = ["#d8cdb8", "#f8f4ea", "#cbbd9f", "#efe3c6"][i % 4];
      g.beginPath();
      g.ellipse(hash01(i) * w, hash01(i + 9) * h, (4 + hash01(i + 3) * 12) * k, (16 + hash01(i + 5) * 50) * k, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
  }, { repeat, anisotropy: size === 256 ? 8 : 4 });
}

/** A copy of a material that takes its colour from the vertices. Marked so its owner can free it (see disposeBaked). */
function vertexColourMaterial(material: THREE.Material) {
  const copy = material.clone() as THREE.MeshStandardMaterial;
  copy.vertexColors = true;
  copy.color.set(0xffffff);
  copy.userData = { baked: true };
  return copy;
}

/**
 * Bakes meshes into one mesh per bucket (by default, per material). Geometry is
 * moved into `toLocal` space when given. Each baked mesh keeps the material and
 * shadow flags of the first mesh in its bucket. Sources are left untouched.
 * With `colourOf`, a mesh's colour can be baked into its vertices instead, so meshes
 * that differ only in colour share one draw (keyOf must then bucket them together,
 * apart from meshes without a baked colour).
 */
export function bakeMeshes(meshes: THREE.Mesh[], { toLocal, keyOf = (mesh) => mesh.material as THREE.Material, colourOf }: { toLocal?: THREE.Matrix4; keyOf?: (mesh: THREE.Mesh) => unknown; colourOf?: (mesh: THREE.Mesh) => THREE.Color | null } = {}) {
  const buckets = new Map<unknown, { first: THREE.Mesh; coloured: boolean; geometries: THREE.BufferGeometry[] }>();
  const transform = new THREE.Matrix4();
  for (const mesh of meshes) {
    transform.copy(mesh.matrixWorld);
    if (toLocal) transform.premultiply(toLocal);
    const geometry = (mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()).applyMatrix4(transform);
    for (const name of Object.keys(geometry.attributes)) if (!["position", "normal", "uv"].includes(name)) geometry.deleteAttribute(name);
    if (!geometry.attributes.normal) geometry.computeVertexNormals();
    if (!geometry.attributes.uv) geometry.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(geometry.attributes.position.count * 2), 2));
    const colour = colourOf?.(mesh) ?? null;
    if (colour) {
      const colours = new Float32Array(geometry.attributes.position.count * 3);
      for (let i = 0; i < colours.length; i += 3) { colours[i] = colour.r; colours[i + 1] = colour.g; colours[i + 2] = colour.b; }
      geometry.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
    }
    const key = keyOf(mesh);
    if (!buckets.has(key)) buckets.set(key, { first: mesh, coloured: Boolean(colour), geometries: [] });
    buckets.get(key)!.geometries.push(geometry);
  }
  const out = new THREE.Group();
  buckets.forEach(({ first, coloured, geometries }) => {
    const merged = mergeGeometries(geometries, false);
    geometries.forEach((geometry) => geometry.dispose());
    if (!merged) return;
    const mesh = new THREE.Mesh(merged, coloured ? vertexColourMaterial(first.material as THREE.Material) : first.material);
    mesh.castShadow = first.castShadow;
    mesh.receiveShadow = first.receiveShadow;
    out.add(mesh);
  });
  return out;
}

/** Draws nothing on screen; the shadow caster below uses it so a baked structure casts in one call. */
const SHADOW_ONLY_MATERIAL = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

/** Cut-out materials (leaves, fences) need their own shadow shapes, so they keep casting themselves. */
const hasCutOutShadow = (material: THREE.Material) => material.alphaTest > 0 || Boolean((material as THREE.MeshStandardMaterial).alphaMap);

/**
 * Hands the shadows of baked meshes to one invisible mesh. The shadow pass draws per mesh, whatever the
 * material, so a structure baked into 30 looks would cost 30 shadow draws; this makes it one, with the
 * same shapes, so shadows look exactly the same. Does nothing when fewer than two meshes cast.
 */
export function addShadowCaster(baked: THREE.Group) {
  const casters = baked.children.filter((child): child is THREE.Mesh => (child as THREE.Mesh).isMesh && child.castShadow && !hasCutOutShadow((child as THREE.Mesh).material as THREE.Material));
  if (casters.length < 2) return;
  const merged = mergeGeometries(casters.map((mesh) => {
    const shape = new THREE.BufferGeometry();
    shape.setAttribute("position", mesh.geometry.attributes.position);
    return shape;
  }), false);
  if (!merged) return;
  casters.forEach((mesh) => { mesh.castShadow = false; });
  const caster = new THREE.Mesh(merged, SHADOW_ONLY_MATERIAL);
  caster.castShadow = true;
  caster.raycast = () => {};
  baked.add(caster);
}

/**
 * Bakes a group of static meshes built in code into one mesh per material, so a
 * whole structure draws in a handful of calls. Source geometries are disposed;
 * the result receives shadows and, unless told not to, casts them (in one draw).
 */
export function mergeByMaterial(group: THREE.Group, { castShadow = true }: { castShadow?: boolean } = {}) {
  group.updateMatrixWorld(true);
  const meshes: THREE.Mesh[] = [];
  group.traverse((object) => { if ((object as THREE.Mesh).isMesh) meshes.push(object as THREE.Mesh); });
  const out = bakeMeshes(meshes);
  meshes.forEach((mesh) => mesh.geometry.dispose());
  out.children.forEach((mesh) => { mesh.castShadow = castShadow; mesh.receiveShadow = true; });
  if (castShadow) addShadowCaster(out);
  return out;
}

/** Frees what bakeMeshes made under an object: every geometry, and the vertex-colour materials it created. */
export function disposeBaked(root: THREE.Object3D) {
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.dispose();
    const material = mesh.material as THREE.Material;
    if (material.userData.baked) material.dispose();
  });
}

/** Frees the geometry of every mesh under an object. Materials are disposed by their owner. */
export function disposeGeometries(root: THREE.Object3D) {
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (mesh.isMesh) mesh.geometry.dispose();
  });
}
