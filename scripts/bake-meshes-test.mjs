// Merged ("baked") models draw the same triangles in the same places as the parts they came from, in
// fewer draws and less memory, and their shadows are cast in one draw without showing in the picture.
import assert from "node:assert/strict";
import * as THREE from "three";
import { addShadowCaster, bakeMeshes } from "../components/world3d/three-build-utils.ts";

const red = new THREE.MeshStandardMaterial({ color: "#ff0000", roughness: 0.8 });
const blue = new THREE.MeshStandardMaterial({ color: "#0000ff", roughness: 0.8 });
const glass = new THREE.MeshStandardMaterial({ color: "#ffffff", transparent: true, opacity: 0.4 });
const textured = new THREE.MeshStandardMaterial({ map: new THREE.Texture() });

function part(geometry, material, x) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, 0, 0);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.updateMatrixWorld(true);
  return mesh;
}
const triangles = (geometry) => (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;
const painted = (mesh) => {
  const m = mesh.material;
  return m.map || m.transparent ? null : m.color;
};
const keyOf = (mesh) => (painted(mesh) ? "painted" : mesh.material.uuid);

const parts = [
  part(new THREE.BoxGeometry(1, 1, 1), red, 0),
  part(new THREE.BoxGeometry(1, 1, 1), blue, 3),
  part(new THREE.SphereGeometry(0.5, 8, 6), glass, 6),
];
const sourceTriangles = parts.reduce((total, mesh) => total + triangles(mesh.geometry), 0);

// Scenery (one mesh per look): red and blue share a painted draw, glass keeps its own.
const separate = bakeMeshes(parts, { keyOf, colourOf: painted });
assert.equal(separate.children.length, 2);
assert.equal(separate.children.reduce((total, mesh) => total + triangles(mesh.geometry), 0), sourceTriangles, "every triangle kept");

// A building (shared geometry): one mesh, a part per look, the same triangles.
const shared = bakeMeshes(parts, { keyOf, colourOf: painted, shareGeometry: true });
assert.equal(shared.children.length, 1);
const building = shared.children[0];
assert.ok(Array.isArray(building.material) && building.material.length === 2);
assert.equal(building.geometry.groups.length, 2);
assert.equal(triangles(building.geometry), sourceTriangles);

// Painted colours moved into the vertices on a vertex-colour copy of the look.
assert.ok(building.material[0].vertexColors);
const colour = building.geometry.attributes.color;
assert.ok(colour.normalized && colour.array instanceof Uint16Array, "colours in 16 bits");
assert.ok(Math.abs(colour.getX(0) - red.color.r) < 1e-4 && colour.getZ(0) < 1e-4, "first part is red");

// Smaller in memory: normals in bytes, a 16-bit index, and no texture coordinates without a texture.
assert.ok(building.geometry.attributes.normal.array instanceof Int8Array && building.geometry.attributes.normal.normalized);
assert.ok(building.geometry.index.array instanceof Uint16Array);
assert.equal(building.geometry.attributes.uv, undefined);

// Parts land where they stood: the blue box spans x 2.5 to 3.5.
building.geometry.computeBoundingBox();
assert.ok(Math.abs(building.geometry.boundingBox.max.x - 6.5) < 1e-6 && Math.abs(building.geometry.boundingBox.min.x + 0.5) < 1e-6);

// A textured look keeps its texture coordinates (in half floats).
const withTexture = bakeMeshes([part(new THREE.PlaneGeometry(1, 1), textured, 0), part(new THREE.PlaneGeometry(1, 1), textured, 2)]);
assert.ok(withTexture.children[0].geometry.attributes.uv.isFloat16BufferAttribute);

// Shadows: a shared mesh gets one invisible caster using the very same shape data, which opens for the
// shadow pass and shuts for the picture.
addShadowCaster(shared);
const caster = shared.children[1];
assert.equal(building.castShadow, false);
assert.ok(caster.castShadow);
assert.equal(caster.geometry.attributes.position, building.geometry.attributes.position, "nothing copied");
assert.ok(caster.geometry.boundingSphere, "bounds ready before the data is let go");
caster.onBeforeShadow();
assert.equal(caster.geometry.drawRange.count, Infinity);
caster.onBeforeRender();
assert.ok(caster.geometry.drawRange.count < 0, "skipped in the picture");

// Separate meshes are copied into one caster; one draw on its own needs no caster.
addShadowCaster(separate);
assert.equal(separate.children.length, 3);
assert.equal(triangles(separate.children[2].geometry), sourceTriangles);
const single = bakeMeshes([parts[0]], { keyOf, colourOf: painted });
addShadowCaster(single);
assert.equal(single.children.length, 1);

// A part painted per point (its own colour attribute, like the play places) keeps those colours, even
// when merged with plain painted parts.
const perPoint = new THREE.BoxGeometry(1, 1, 1);
const green = new Float32Array(perPoint.attributes.position.count * 3).map((_, i) => (i % 3 === 1 ? 0.8 : 0.1));
perPoint.setAttribute("color", new THREE.Float32BufferAttribute(green, 3));
const pointPainted = part(perPoint, new THREE.MeshStandardMaterial({ vertexColors: true }), 9);
const mixed = bakeMeshes([parts[0], pointPainted], { keyOf, colourOf: (mesh) => (mesh.material.vertexColors ? null : painted(mesh)) });
const colourOfMerged = [];
mixed.traverse((child) => { if (child.isMesh) { const c = child.geometry.getAttribute("color"); for (let i = 0; i < c.count; i += 1) colourOfMerged.push([c.getX(i), c.getY(i), c.getZ(i)].map((v) => Math.round(v * 10) / 10).join(",")); } });
assert.ok(colourOfMerged.includes("0.1,0.8,0.1"), "per-point colours survive the merge");
assert.ok(colourOfMerged.includes("1,0,0"), "plain painted parts keep their colour");
assert.ok(!colourOfMerged.every((c) => c === "1,1,1"), "nothing turns white");

console.log("bake-meshes: ok");
