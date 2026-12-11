"use client";

import { Suspense, useRef } from "react";
import { createRoot, extend, useFrame, useThree, type ReconcilerRoot } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { DEFAULT_OUTFIT, type AvatarOutfit } from "@/lib/avatar/outfit";
import { ExplorerAvatar } from "@/components/world3d/ExplorerAvatar";
import { EXPLORER_HEAD_MODEL } from "@/components/world3d/ExplorerHead";

/**
 * The portrait studio: one hidden 3D scene that photographs the real explorer, so every flat picture
 * of an explorer (outfit page, shop, dashboards, lesson screens, friends) matches the 3D worlds
 * exactly. Pictures are taken one at a time on a single WebGL context and cached as image URLs.
 */

export type PortraitFraming = "full" | "head";
type Outfit = Required<AvatarOutfit>;
type Job = { outfit: Outfit; framing: PortraitFraming; pixels: number; done: (url: string | null) => void };

/** Picture sizes are rounded up to these steps so nearby sizes share one picture. */
const SIZE_STEPS = [96, 160, 256, 384, 512, 768];
/** Full figures are drawn 3 wide by 4 tall; head crops are square. */
const ASPECT: Record<PortraitFraming, number> = { full: 3 / 4, head: 1 };
const MAX_CACHED = 240;

const cache = new Map<string, Promise<string | null>>();
const queue: Job[] = [];
let studio: { root: ReconcilerRoot<HTMLCanvasElement>; canvas: HTMLCanvasElement } | null = null;
let busy = false;

/** The cache key: the full look (defaults filled in), the framing and the size step. */
const keyFor = (outfit: Outfit, framing: PortraitFraming, pixels: number) =>
  `${framing}|${pixels}|${JSON.stringify(Object.keys(outfit).sort().map(k => outfit[k as keyof Outfit]))}`;

/** The size step for a picture `cssHeight` pixels tall on this screen. */
export function portraitPixels(cssHeight: number) {
  const ratio = typeof window === "undefined" ? 1 : Math.min(2, window.devicePixelRatio || 1);
  const wanted = cssHeight * ratio;
  return SIZE_STEPS.find(step => step >= wanted) ?? SIZE_STEPS[SIZE_STEPS.length - 1];
}

/**
 * A picture of `outfit` as an image URL (a transparent PNG), or null when this device can't draw 3D.
 * `pixels` is the picture's height in pixels; use portraitPixels() to pick it.
 */
export function requestPortrait(look: AvatarOutfit, framing: PortraitFraming, pixels: number): Promise<string | null> {
  const outfit = { ...DEFAULT_OUTFIT, ...look } as Outfit;
  const key = keyFor(outfit, framing, pixels);
  const cached = cache.get(key);
  if (cached) {
    // Most recently used goes to the back, so the oldest pictures are the ones let go.
    cache.delete(key);
    cache.set(key, cached);
    return cached;
  }
  const picture = new Promise<string | null>(done => { queue.push({ outfit, framing, pixels, done }); });
  cache.set(key, picture);
  trimCache();
  void next();
  return picture;
}

function trimCache() {
  while (cache.size > MAX_CACHED) {
    const [oldest, picture] = cache.entries().next().value as [string, Promise<string | null>];
    cache.delete(oldest);
    void picture.then(url => { if (url) URL.revokeObjectURL(url); });
  }
}

async function next() {
  if (busy) return;
  const job = queue.shift();
  if (!job) return;
  busy = true;
  try {
    job.done(await photograph(job));
  } catch {
    job.done(null);
  } finally {
    busy = false;
    void next();
  }
}

async function photograph({ outfit, framing, pixels }: Job) {
  const height = pixels, width = Math.round(pixels * ASPECT[framing]);
  if (!studio) {
    // A <Canvas> registers three's objects for JSX on mount; this studio has no <Canvas>, so it registers them itself.
    extend(THREE as unknown as Parameters<typeof extend>[0]);
    const canvas = document.createElement("canvas");
    studio = { canvas, root: createRoot(canvas) };
  }
  const { root, canvas } = studio;
  await root.configure({
    gl: { alpha: true, antialias: true, preserveDrawingBuffer: true, powerPreference: "low-power" },
    size: { width, height, top: 0, left: 0 },
    dpr: 1,
    camera: { fov: 20, near: 0.1, far: 50 },
    frameloop: "always",
    flat: false,
  });
  const ready = new Promise<void>(resolve => {
    root.render(<Studio key={keyFor(outfit, framing, pixels)} outfit={outfit} framing={framing} onReady={resolve} />);
  });
  await ready;
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/png"));
  return blob ? URL.createObjectURL(blob) : null;
}

function Studio({ outfit, framing, onReady }: { outfit: Outfit; framing: PortraitFraming; onReady: () => void }) {
  return <>
    <hemisphereLight args={["#ffffff", "#b9a58a", 1.25]} />
    <directionalLight position={[2.5, 5, 6]} intensity={2.1} />
    <directionalLight position={[-4, 3, -4]} intensity={0.8} color="#ffe7c2" />
    <Suspense fallback={null}>
      <Photograph outfit={outfit} framing={framing} onReady={onReady} />
    </Suspense>
  </>;
}

/** How many frames the explorer settles before the picture is framed, then taken. */
const SETTLE_FRAMES = 4;

function Photograph({ outfit, framing, onReady }: { outfit: Outfit; framing: PortraitFraming; onReady: () => void }) {
  // Waits (with the explorer) until the head model has loaded, so no picture shows a half-built head.
  useGLTF(EXPLORER_HEAD_MODEL);
  const group = useRef<THREE.Group>(null);
  const still = useRef(false);
  const frames = useRef(0);
  const { camera, size } = useThree();
  useFrame(() => {
    const avatar = group.current;
    if (!avatar) return;
    frames.current++;
    if (frames.current === SETTLE_FRAMES) frame(camera as THREE.PerspectiveCamera, avatar, framing, size.width / size.height);
    if (frames.current === SETTLE_FRAMES + 2) onReady();
  });
  // A quarter turn so the face, hair and outfit all show, like a character select screen.
  return <group ref={group} rotation={[0, framing === "head" ? 0.18 : 0.32, 0]}>
    <ExplorerAvatar avatar={outfit} movingRef={still} faceSize={framing === "head" ? 512 : 1024} />
  </group>;
}

/** Points the camera so the explorer (or just their head and shoulders) fills the picture. */
function frame(camera: THREE.PerspectiveCamera, avatar: THREE.Object3D, framing: PortraitFraming, aspect: number) {
  avatar.updateWorldMatrix(true, true);
  const box = new THREE.Box3();
  avatar.traverse(node => {
    // The soft ground shadow is wider than the explorer; leave it out of the framing.
    if (node instanceof THREE.Mesh && node.visible && !(node.material as THREE.Material).transparent) box.expandByObject(node);
  });
  if (framing === "head") {
    const head = avatar.getObjectByName("explorer-head");
    if (head) {
      const headBox = new THREE.Box3().setFromObject(head);
      box.min.y = headBox.min.y - (headBox.max.y - headBox.min.y) * 0.12;
      box.max.y = Math.max(headBox.max.y, box.min.y + 0.1);
      box.min.x = Math.max(box.min.x, headBox.min.x - 0.04);
      box.max.x = Math.min(box.max.x, headBox.max.x + 0.04);
    }
  }
  const centre = box.getCenter(new THREE.Vector3()), extent = box.getSize(new THREE.Vector3());
  const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const distance = Math.max(extent.y / 2 / tan, extent.x / 2 / (tan * aspect)) * 1.04 + extent.z * 0.35;
  camera.aspect = aspect;
  camera.position.set(centre.x, centre.y + distance * 0.08, centre.z + distance);
  camera.lookAt(centre);
  camera.updateProjectionMatrix();
}
