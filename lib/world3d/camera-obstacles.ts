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

const ray = new THREE.Ray();
const hit = new THREE.Vector3();

/**
 * Moves `camera` (in place) toward `head` so no obstacle box sits between them.
 * Boxes the head is inside are ignored: standing in a doorway never slams the camera in.
 */
export function pullCameraIn(head: THREE.Vector3, camera: THREE.Vector3, boxes: readonly THREE.Box3[]) {
  const distance = head.distanceTo(camera);
  if (distance <= MIN_CAMERA_DISTANCE || !boxes.length) return camera;
  ray.origin.copy(head);
  ray.direction.subVectors(camera, head).divideScalar(distance);
  let nearest = distance;
  for (const box of boxes) {
    if (box.containsPoint(head) || !ray.intersectBox(box, hit)) continue;
    nearest = Math.min(nearest, head.distanceTo(hit) - WALL_GAP);
  }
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
