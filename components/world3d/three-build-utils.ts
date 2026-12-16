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
 * A copy of a geometry ready to merge: just position, normal and uv, always indexed. Keeping the index
 * (rather than spreading every triangle out) keeps baked models about a third of the size in memory.
 * A geometry without normals gets them per face first, so it shades exactly as it did.
 */
function indexedCopy(source: THREE.BufferGeometry) {
  let geometry = source.clone();
  for (const name of Object.keys(geometry.attributes)) if (!["position", "normal", "uv", "color"].includes(name)) geometry.deleteAttribute(name);
  geometry.morphAttributes = {};
  geometry.clearGroups();
  if (!geometry.attributes.normal) {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    if (flat !== geometry) geometry.dispose();
    geometry = flat;
    geometry.computeVertexNormals();
  }
  if (!geometry.attributes.uv) geometry.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(geometry.attributes.position.count * 2), 2));
  if (!geometry.index) geometry.setIndex(Array.from({ length: geometry.attributes.position.count }, (_, i) => i));
  return geometry;
}

const TEXTURE_SLOTS = ["map", "alphaMap", "aoMap", "bumpMap", "normalMap", "roughnessMap", "metalnessMap", "emissiveMap", "lightMap", "displacementMap", "specularMap"] as const;
function usesTextures(material: THREE.Material) {
  return TEXTURE_SLOTS.some((slot) => Boolean((material as unknown as Record<string, unknown>)[slot]));
}

/** Cut-out materials (leaves, fences) need their own shadow shapes, so they keep casting themselves. */
const hasCutOutShadow = (material: THREE.Material) => material.alphaTest > 0 || Boolean((material as THREE.MeshStandardMaterial).alphaMap);

/**
 * A merged geometry in less memory, drawn the same: normals in bytes, colours in 16 bits, texture
 * coordinates in half floats (or none without a texture), and a 16-bit index when it fits. Baked copies
 * belong to one placed thing each, so on a 2 GB school iPad their size adds up across a town.
 */
function compact(geometry: THREE.BufferGeometry, textured: boolean) {
  const normal = geometry.getAttribute("normal") as THREE.BufferAttribute;
  const normals = new Int8Array(normal.array.length);
  for (let i = 0; i < normals.length; i += 1) normals[i] = Math.round(Math.max(-1, Math.min(1, normal.array[i])) * 127);
  geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 3, true));
  const colour = geometry.getAttribute("color") as THREE.BufferAttribute;
  const colours = new Uint16Array(colour.array.length);
  for (let i = 0; i < colours.length; i += 1) colours[i] = Math.round(Math.max(0, Math.min(1, colour.array[i])) * 65535);
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3, true));
  const uv = geometry.getAttribute("uv") as THREE.BufferAttribute;
  if (textured) {
    const halves = new Uint16Array(uv.array.length);
    for (let i = 0; i < halves.length; i += 1) halves[i] = THREE.DataUtils.toHalfFloat(uv.array[i]);
    geometry.setAttribute("uv", new THREE.Float16BufferAttribute(halves, 2));
  } else geometry.deleteAttribute("uv");
  const index = geometry.index!;
  if (!(index.array instanceof Uint16Array) && geometry.attributes.position.count <= 65535) geometry.setIndex(new THREE.BufferAttribute(Uint16Array.from(index.array), 1));
  return geometry;
}

const WHITE = new THREE.Color(1, 1, 1);

/** The same colour at every point. */
function flatColours(geometry: THREE.BufferGeometry, paint: THREE.Color) {
  const colours = new Float32Array(geometry.attributes.position.count * 3);
  for (let i = 0; i < colours.length; i += 3) { colours[i] = paint.r; colours[i + 1] = paint.g; colours[i + 2] = paint.b; }
  return colours;
}

/** A geometry's own per-point colours as plain RGB (any size or number format), or white without them. */
function ownColours(geometry: THREE.BufferGeometry) {
  const own = geometry.getAttribute("color");
  if (!own) return flatColours(geometry, WHITE);
  const colours = new Float32Array(geometry.attributes.position.count * 3);
  for (let i = 0; i < own.count; i += 1) { colours[i * 3] = own.getX(i); colours[i * 3 + 1] = own.getY(i); colours[i * 3 + 2] = own.getZ(i); }
  return colours;
}

function materialKey(material: THREE.Material, castShadow: boolean, receiveShadow: boolean) {
  const m = material as THREE.MeshStandardMaterial;
  return [
    m.type, m.color?.getHexString(), m.emissive?.getHexString(), m.emissiveIntensity, m.roughness, m.metalness,
    m.map?.uuid, m.transparent, m.opacity, m.side, m.flatShading, m.vertexColors, castShadow, receiveShadow,
  ].join("|");
}

/** Finish steps for sharing a draw: a roughness or metalness 0.05 apart looks the same. */
const FINISH_STEP = 0.05;
const step = (value: number) => Math.round(value / FINISH_STEP) * FINISH_STEP;

/** A plain painted look (no texture, glow or see-through), whose colour can move into the vertices. */
export function plainColour(mesh: THREE.Mesh) {
  const m = mesh.material as THREE.MeshStandardMaterial;
  if (m.type !== "MeshStandardMaterial" || m.map || m.vertexColors || m.transparent || m.emissive.getHex() !== 0) return null;
  return m.color;
}

/** Which draw a mesh shares when baked: plain painted meshes share one per finish, anything else one per look. */
export function lookKey(mesh: THREE.Mesh) {
  const m = mesh.material as THREE.MeshStandardMaterial;
  if (!plainColour(mesh)) return materialKey(m, mesh.castShadow, mesh.receiveShadow);
  return ["painted", step(m.roughness).toFixed(2), step(m.metalness).toFixed(2), m.side, m.flatShading, mesh.castShadow, mesh.receiveShadow].join("|");
}

/**
 * Bakes meshes into one draw per bucket of looks (by default, per material). Geometry is moved into
 * `toLocal` space when given. Each look keeps the material of the first mesh in its bucket. Sources
 * are left untouched.
 * With `colourOf`, a mesh's colour can be baked into its vertices instead, so meshes that differ only in
 * colour share one draw (keyOf must then bucket them together, apart from meshes without a baked colour).
 * With `shareGeometry`, buckets that cast and catch shadows alike share one geometry, drawn a part per
 * look: less memory, and a shadow caster that copies nothing, but the looks are culled together. That
 * suits one compact thing (a building); scenery spread round the camera is better left a mesh per look.
 */
export function bakeMeshes(meshes: THREE.Mesh[], { toLocal, keyOf = (mesh) => mesh.material as THREE.Material, colourOf, shareGeometry = false }: { toLocal?: THREE.Matrix4; keyOf?: (mesh: THREE.Mesh) => unknown; colourOf?: (mesh: THREE.Mesh) => THREE.Color | null; shareGeometry?: boolean } = {}) {
  type Bucket = { first: THREE.Mesh; coloured: boolean; geometries: THREE.BufferGeometry[] };
  const buckets = new Map<unknown, Bucket>();
  const transform = new THREE.Matrix4();
  for (const mesh of meshes) {
    transform.copy(mesh.matrixWorld);
    if (toLocal) transform.premultiply(toLocal);
    const geometry = indexedCopy(mesh.geometry).applyMatrix4(transform);
    // Every part carries a colour so the looks can share a geometry; only vertex-colour looks read it.
    // A part painted per point (its own colour attribute, e.g. the play places) keeps those colours.
    const colour = colourOf?.(mesh) ?? null;
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colour ? flatColours(geometry, colour) : ownColours(geometry), 3));
    const key = keyOf(mesh);
    if (!buckets.has(key)) buckets.set(key, { first: mesh, coloured: Boolean(colour), geometries: [] });
    buckets.get(key)!.geometries.push(geometry);
  }
  // Sharing, looks that treat shadows the same way share a geometry (cut-out looks cast their own shapes).
  const sets = new Map<unknown, Bucket[]>();
  buckets.forEach((bucket, bucketKey) => {
    const { castShadow, receiveShadow } = bucket.first;
    const key = shareGeometry ? `${castShadow}|${receiveShadow}|${hasCutOutShadow(bucket.first.material as THREE.Material)}` : bucketKey;
    sets.set(key, [...(sets.get(key) ?? []), bucket]);
  });
  const out = new THREE.Group();
  sets.forEach((set) => {
    const parts = set.map((bucket) => mergeGeometries(bucket.geometries, false));
    set.forEach((bucket) => bucket.geometries.forEach((geometry) => geometry.dispose()));
    if (parts.some((part) => !part)) { parts.forEach((part) => part?.dispose()); return; }
    const joined = parts.length === 1 ? parts[0]! : mergeGeometries(parts as THREE.BufferGeometry[], true);
    if (parts.length > 1) parts.forEach((part) => part!.dispose());
    if (!joined) return;
    const materials = set.map((bucket) => bucket.coloured ? vertexColourMaterial(bucket.first.material as THREE.Material) : bucket.first.material as THREE.Material);
    const geometry = compact(joined, materials.some(usesTextures));
    const mesh = new THREE.Mesh(geometry, materials.length === 1 ? materials[0] : materials);
    mesh.castShadow = set[0].first.castShadow;
    mesh.receiveShadow = set[0].first.receiveShadow;
    out.add(mesh);
  });
  return out;
}

/** Draws nothing on screen; the shadow caster below uses it so a baked structure casts in one call. */
const SHADOW_ONLY_MATERIAL = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

/**
 * The picture skips a shadow caster: it's drawn in the shadow pass only. Three runs a mesh's
 * onBeforeShadow just before each shadow draw and onBeforeRender just before each picture draw, and
 * skips any draw whose range is negative, so the caster opens its range for shadows and shuts it again.
 */
function shadowOnly(caster: THREE.Mesh) {
  const range = caster.geometry.drawRange;
  caster.onBeforeShadow = () => { range.count = Infinity; };
  caster.onBeforeRender = () => { range.count = -1; };
}

/**
 * The shadow pass draws a mesh once per look, so a baked structure with 30 looks would cost 30 shadow
 * draws. This gives it one invisible caster that casts all its shadows in one draw, with the same
 * shapes, so shadows look exactly the same. A single baked mesh shares its shape data with the caster
 * (nothing copied); several are copied into one. Does nothing when there's only one draw to save.
 */
export function addShadowCaster(baked: THREE.Group) {
  const casters = baked.children.filter((child): child is THREE.Mesh => {
    const mesh = child as THREE.Mesh;
    const looks = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    return Boolean(mesh.isMesh) && mesh.castShadow && !looks.some(hasCutOutShadow);
  });
  const draws = casters.reduce((total, mesh) => total + (Array.isArray(mesh.material) ? mesh.material.length : 1), 0);
  if (draws < 2) return;
  for (const mesh of casters) {
    if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  }
  const outline = (mesh: THREE.Mesh) => {
    const shape = new THREE.BufferGeometry();
    shape.setAttribute("position", mesh.geometry.attributes.position);
    shape.setIndex(mesh.geometry.index);
    return shape;
  };
  const shape = casters.length === 1 ? outline(casters[0]) : mergeGeometries(casters.map(outline), false);
  if (!shape) return;
  if (casters.length === 1) { shape.boundingSphere = casters[0].geometry.boundingSphere; shape.boundingBox = casters[0].geometry.boundingBox; }
  casters.forEach((mesh) => { mesh.castShadow = false; });
  const caster = new THREE.Mesh(shape, SHADOW_ONLY_MATERIAL);
  caster.castShadow = true;
  shadowOnly(caster);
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
    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) if (material.userData.baked) material.dispose();
  });
}

/** Frees the geometry of every mesh under an object. Materials are disposed by their owner. */
export function disposeGeometries(root: THREE.Object3D) {
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (mesh.isMesh) mesh.geometry.dispose();
  });
}
