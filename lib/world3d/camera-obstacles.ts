import * as THREE from "three";

/** How close the camera may come to the explorer's head when a wall is in the way. */
const MIN_CAMERA_DISTANCE = 1.6;
/** The camera stops this far in front of a wall, so its near plane never cuts into it. */
const WALL_GAP = 0.45;

const meshBox = new THREE.Box3();

/**
 * World boxes of every object tagged `userData={{ cameraObstacle: true }}` (the tag the other worlds use too):
 * anything the follow camera must not pass through or hide the explorer behind.
 * Only meshes count; sprites, points and lines don't block the view.
 */
export function collectCameraObstacleBoxes(scene: THREE.Object3D, into: THREE.Box3[] = []) {
  into.length = 0;
  scene.traverse((object) => {
    if (object.userData.cameraObstacle !== true) return;
    // World matrices are current: the renderer refreshed them for the last frame.
    const box = new THREE.Box3();
    object.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      const instanced = mesh as THREE.InstancedMesh;
      if (instanced.isInstancedMesh) {
        if (!instanced.boundingBox) instanced.computeBoundingBox();
        meshBox.copy(instanced.boundingBox!);
      } else {
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        meshBox.copy(mesh.geometry.boundingBox!);
      }
      box.union(meshBox.applyMatrix4(mesh.matrixWorld));
    });
    if (!box.isEmpty()) into.push(box);
  });
  return into;
}

/** An upright cylinder the camera stays out of: a stand-in for a tree's crown or trunk, or a post. */
export type CameraPost = { x: number; z: number; r: number; bottom: number; top: number };

/**
 * Many upright posts packed into one flat array, five numbers each (x, z, radius, bottom, top).
 * For scenery too plentiful to tag one mesh at a time (a valley's hundreds of scattered trees):
 * no scene objects, no boxes to collect, and testing them all is a quick loop with no allocation.
 */
export type CameraPosts = Float32Array;
const POST_STRIDE = 5;
export const NO_CAMERA_POSTS: CameraPosts = new Float32Array(0);

export function packCameraPosts(posts: readonly CameraPost[]): CameraPosts {
  const packed = new Float32Array(posts.length * POST_STRIDE);
  posts.forEach((post, i) => packed.set([post.x, post.z, post.r, post.bottom, post.top], i * POST_STRIDE));
  return packed;
}

/**
 * How far along a ray (from `origin`, unit `direction`) it first enters any post, within `reach`;
 * Infinity if it enters none. Posts the origin stands inside are ignored, like boxes.
 */
export function firstPostHit(origin: THREE.Vector3, direction: THREE.Vector3, reach: number, posts: CameraPosts) {
  const dx = direction.x, dy = direction.y, dz = direction.z, flat = dx * dx + dz * dz;
  // Looking straight up or down, the ray runs along the posts, never into their sides.
  if (flat < 1e-8) return Infinity;
  const endX = origin.x + dx * reach, endZ = origin.z + dz * reach;
  const minX = Math.min(origin.x, endX), maxX = Math.max(origin.x, endX), minZ = Math.min(origin.z, endZ), maxZ = Math.max(origin.z, endZ);
  let nearest = Infinity;
  for (let i = 0; i < posts.length; i += POST_STRIDE) {
    const cx = posts[i], cz = posts[i + 1], r = posts[i + 2];
    // Most posts are nowhere near the ray: a bounding-box check skips them.
    if (cx + r < minX || cx - r > maxX || cz + r < minZ || cz - r > maxZ) continue;
    // Where the ray crosses the post's circle seen from above (t in metres along the ray)...
    const ox = origin.x - cx, oz = origin.z - cz, half = ox * dx + oz * dz, c = ox * ox + oz * oz - r * r;
    const disc = half * half - flat * c;
    if (disc < 0 || (c > 0 && half >= 0)) continue;
    const root = Math.sqrt(disc);
    let enter = (-half - root) / flat, leave = (-half + root) / flat;
    // ...and where it is between the post's bottom and top.
    if (Math.abs(dy) > 1e-8) {
      const a = (posts[i + 3] - origin.y) / dy, b = (posts[i + 4] - origin.y) / dy;
      enter = Math.max(enter, Math.min(a, b));
      leave = Math.min(leave, Math.max(a, b));
    } else if (origin.y < posts[i + 3] || origin.y > posts[i + 4]) continue;
    // Starting inside (enter <= 0), or missing it, or meeting it beyond the camera: no block.
    if (enter <= 0 || enter > leave || enter >= reach) continue;
    nearest = Math.min(nearest, enter);
  }
  return nearest;
}

const ray = new THREE.Ray();
const hit = new THREE.Vector3();

/**
 * Moves `camera` (in place) toward `head` so no obstacle box or post sits between them.
 * Boxes and posts the head is inside are ignored: standing in a doorway never slams the camera in.
 */
export function pullCameraIn(head: THREE.Vector3, camera: THREE.Vector3, boxes: readonly THREE.Box3[], posts: CameraPosts = NO_CAMERA_POSTS) {
  const distance = head.distanceTo(camera);
  if (distance <= MIN_CAMERA_DISTANCE || (!boxes.length && !posts.length)) return camera;
  ray.origin.copy(head);
  ray.direction.subVectors(camera, head).divideScalar(distance);
  let nearest = distance;
  for (const box of boxes) {
    if (box.containsPoint(head) || !ray.intersectBox(box, hit)) continue;
    nearest = Math.min(nearest, head.distanceTo(hit) - WALL_GAP);
  }
  nearest = Math.min(nearest, firstPostHit(head, ray.direction, distance, posts) - WALL_GAP);
  if (nearest >= distance) return camera;
  return camera.copy(head).addScaledVector(ray.direction, Math.max(MIN_CAMERA_DISTANCE, nearest));
}

/** Points tested along the line from the explorer to the camera, and the gap kept above the ground. */
const GROUND_SAMPLES = 10;
const GROUND_GAP = 1;
const groundProbe = new THREE.Vector3();

/**
 * Moves `camera` (in place) toward `head` until the whole line between them stays above
 * `solidHeightAt` (the height of solid ground, cliffs included), so the camera never ends up
 * inside a cliff or hillside the explorer has their back to.
 */
export function keepCameraOutOfGround(head: THREE.Vector3, camera: THREE.Vector3, solidHeightAt: (x: number, z: number) => number) {
  const distance = head.distanceTo(camera);
  if (distance <= MIN_CAMERA_DISTANCE) return camera;
  for (let k = 1; k <= GROUND_SAMPLES; k++) {
    groundProbe.lerpVectors(head, camera, k / GROUND_SAMPLES);
    if (groundProbe.y >= solidHeightAt(groundProbe.x, groundProbe.z) + GROUND_GAP) continue;
    const keep = Math.max(MIN_CAMERA_DISTANCE / distance, (k - 1) / GROUND_SAMPLES);
    return camera.lerpVectors(head, camera, keep);
  }
  return camera;
}
