// The explorer look: the free face and hairstyle lists match every look the outfit type allows, every
// face draws, and the real head model builds a drawn-face head (nose smoothed, sculpted face hidden,
// shapes and textures shared and freed). Run: npm run qa:explorer-look
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import Module, { createRequire } from "node:module";
import ts from "typescript";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

const require = createRequire(import.meta.url), cache = new Map();
/** Loads a TypeScript module from the app (resolving "@/" paths) the way the app sees it. */
function load(file) {
  file = path.resolve(file);
  if (cache.has(file)) return cache.get(file).exports;
  const m = new Module(file);
  cache.set(file, m);
  m.require = name => {
    if (name === "three") return THREE;
    if (name.startsWith(".") || name.startsWith("@/")) {
      const base = name.startsWith("@/") ? path.resolve(name.slice(2)) : path.resolve(path.dirname(file), name);
      const found = [base, `${base}.ts`, `${base}.tsx`].find(f => fs.existsSync(f) && fs.statSync(f).isFile());
      if (found) return load(found);
    }
    return require(name);
  };
  m._compile(ts.transpileModule(fs.readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, file);
  return m.exports;
}

/** A canvas stand-in that counts drawing calls, so faces can be painted without a browser. */
const drawn = { calls: 0 };
const context = new Proxy({}, {
  get: (_, key) => (key === "canvas" ? undefined : () => { drawn.calls++; }),
  set: () => true,
});
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => context }) };

// 1. The lists kids choose from cover every face and hairstyle the outfit type allows, once each.
const outfitSource = fs.readFileSync("lib/avatar/outfit.ts", "utf8");
const union = name => [...outfitSource.match(new RegExp(`export type ${name} =([^;]+);`))[1].matchAll(/"([A-Za-z]+)"/g)].map(m => m[1]).sort();
const { FACE_OPTIONS, HAIR_STYLE_OPTIONS } = load("lib/avatar/explorer-looks.ts");
assert.deepEqual(FACE_OPTIONS.map(([face]) => face).sort(), union("FaceType"), "Every face is on the outfit page exactly once");
assert.deepEqual(HAIR_STYLE_OPTIONS.map(([style]) => style).sort(), union("HairStyle"), "Every hairstyle is on the outfit page exactly once");
for (const [, label] of [...FACE_OPTIONS, ...HAIR_STYLE_OPTIONS]) assert.ok(label.trim().length > 1, "Every choice has a name");

// 2. Every face has a drawing, and drawing it paints something.
const { DRAWN_FACES, paintFace, acquireFaceTexture } = load("lib/avatar/drawn-face.ts");
assert.deepEqual([...DRAWN_FACES].sort(), union("FaceType"), "Every face has a drawing");
for (const face of DRAWN_FACES) {
  const before = drawn.calls;
  paintFace(face, "#2e1a0e");
  assert.ok(drawn.calls - before > 4, `${face} draws a face`);
}
console.log(`PASS: ${FACE_OPTIONS.length} faces and ${HAIR_STYLE_OPTIONS.length} hairstyles, all listed and all drawn.`);

// 3. The real head model becomes a drawn-face head.
const bytes = fs.readFileSync("public/avatars/models/codemaster-premium.glb");
assert.ok(bytes.length < 2_000_000, "Head model stays under 2 MB");
const gltf = await new Promise((resolve, reject) => new GLTFLoader().parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), "", resolve, reject));
const { createDrawnFaceHead } = load("lib/avatar/drawn-face-head.ts");
const look = { skin: "#f1c8a6", face: "smile", brows: "#2e1a0e" };
const first = createDrawnFaceHead(gltf.scene, look);
const second = createDrawnFaceHead(gltf.scene, { ...look, skin: "#6b4127" });

const meshes = head => { const list = []; head.traverse(n => { if (n.isMesh) list.push(n); }); return list; };
const skinOf = head => meshes(head).find(n => n.name.startsWith("Head_") && n.material.name === "Skin");
const faceOf = head => head.getObjectByName("DrawnFace");
for (const head of [first.root, second.root]) {
  const shown = meshes(head).filter(n => { for (let p = n; p; p = p.parent) if (!p.visible) return false; return true; });
  for (const part of ["Eye white", "Iris", "Pupil", "Smile"]) assert.ok(!shown.some(n => n.material.name === part), `The sculpted ${part} is hidden`);
  assert.ok(faceOf(head)?.material.map, "The drawn face is on the head");
  assert.equal(faceOf(head).parent, head, "The face hangs off the head root, so merged worlds never hide it");
}
const box = new THREE.Box3().setFromObject(first.root);
assert.ok(box.min.y > 0.6 && box.max.y < 1.6, "The head sits on the explorer's neck");

const skinA = skinOf(first.root), skinB = skinOf(second.root);
assert.equal(skinA.geometry, skinB.geometry, "Every head shares one smoothed skin shape");
assert.equal(faceOf(first.root).geometry, faceOf(second.root).geometry, "Every head shares one face shape");
assert.notEqual(skinA.material, skinB.material, "Each explorer has their own skin colour");
assert.equal(skinA.material.side, THREE.FrontSide, "Inside-out triangles left by the smoothed nose stay hidden");

// The nose is gone: across the front of the face, nothing stands proud of the smooth cheeks.
const original = gltf.scene.getObjectByName("Head").clone(true);
const sculpted = meshes(original).find(n => n.name.startsWith("Head_") && n.material.name === "Skin").geometry;
const frontMost = geometry => { geometry.computeBoundingBox(); return geometry.boundingBox.max.z; };
assert.ok(frontMost(skinA.geometry) < frontMost(sculpted) - 0.02, "The nose no longer sticks out of the face");

// Face textures are shared by everyone wearing the same face, and freed when the last one goes.
const shared = acquireFaceTexture("smile", "#2e1a0e");
assert.equal(shared.texture, faceOf(first.root).material.map, "Explorers with the same face share one texture");
let freed = 0;
shared.texture.addEventListener("dispose", () => { freed++; });
first.dispose();
second.dispose();
assert.equal(freed, 0, "A face texture someone still wears is kept");
shared.release();
assert.equal(freed, 1, "A face texture nobody wears is freed");
console.log("PASS: drawn-face head built from the real model; nose smoothed, shapes shared, textures freed.");
