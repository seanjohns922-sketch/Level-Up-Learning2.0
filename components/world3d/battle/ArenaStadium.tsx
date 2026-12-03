"use client";
// The Battle Arena's building (our own design): a real indoor stadium round the bowl. A polished concrete
// floor ringed by LED boards, two tiers of seats packed with a crowd that bobs, jumps and throws its arms up
// for every right answer (and does the wave before the battle), camera flashes popping in the stands, aisle
// lights, a glowing ribbon board, suites at the back, a steel roof of trusses and floodlights, a centre-hung
// scoreboard, beams of light cutting through haze, and the lighting rig itself: key, team and rim spots, a
// reflection map for the metal and gloss, and bloom. The whole crowd is one instanced mesh moved on the GPU,
// and every still part is baked into a few draw calls, so it stays inside an iPad's budget.
import { Environment, Lightformer, Sparkles } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { Bloom, EffectComposer, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { BOWL_R, CYAN, GOLD, LIME, LOWER, PODIUM_X, ROOF_Y, UPPER, VIOLET, WALL_R } from "@/components/world3d/battle/arena-layout";
import { MergeStatic } from "@/components/world3d/MergeStatic";
import { canvasTexture, hash01 } from "@/components/world3d/three-build-utils";
import { RELIQ_LETTERS_PATH, RELIQ_Q_PATH } from "@/lib/brand-reliq-logo-paths";

/** Which side a cheer or celebration is for: -1 your (violet) fans, 1 your friend's (lime), 0 everyone. */
export type CrowdSide = -1 | 0 | 1;

const LOGO_VIOLET = "#C94DF2";
/** Where the tunnels the players walk out of cut through the lower stands (each side, at z = 0). */
const TUNNEL_HALF_WIDTH = 2.6, TUNNEL_ROWS = 5;
const AISLES = 12;

// ---------------------------------------------------------------------------------------------------------
// Painted textures
// ---------------------------------------------------------------------------------------------------------

/** The real RELIQ logo artwork (the brand's own paths), `height` pixels tall. Returns its width. */
function drawLogo(g: CanvasRenderingContext2D, x: number, y: number, height: number) {
  const s = height / 79;
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.fillStyle = "#ffffff"; g.fill(new Path2D(RELIQ_LETTERS_PATH));
  g.fillStyle = LOGO_VIOLET; g.fill(new Path2D(RELIQ_Q_PATH));
  g.restore();
  return 279 * s;
}

/** The fine dark grid of an LED panel, laid over a painted screen. */
function ledGrid(g: CanvasRenderingContext2D, w: number, h: number, pitch = 4) {
  g.fillStyle = "rgba(0,0,0,.32)";
  for (let x = 0; x < w; x += pitch) g.fillRect(x, 0, 1, h);
  for (let y = 0; y < h; y += pitch) g.fillRect(0, y, w, 1);
}

/** Speckled concrete, sealed and polished: grey noise for the floor and the stands. */
function concreteTexture(tone: string, repeat: [number, number]) {
  return canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = tone; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      const light = hash01(i, 12.9) > 0.5;
      g.fillStyle = light ? "rgba(255,255,255,.05)" : "rgba(0,0,0,.08)";
      const size = 1 + hash01(i, 77.1) * 2.5;
      g.fillRect(hash01(i, 3.3) * w, hash01(i, 9.7) * h, size, size);
    }
  }, { repeat, anisotropy: 8 });
}

/** A scrolling LED ribbon: the logo, BATTLE ARENA and violet and lime chevrons racing round. `inside`: seen from
 * inside its ring, so the picture is flipped back to read the right way. */
function ribbonTexture(height: number, repeat: number, inside = true) {
  const texture = canvasTexture(2048, height, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, "#160b33"); bg.addColorStop(1, "#05030c");
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    const unit = w / 2;
    g.font = `900 ${Math.round(h * 0.4)}px Montserrat, Arial`; g.textBaseline = "middle";
    for (let k = 0; k < 2; k++) {
      const x0 = k * unit;
      const logoEnd = x0 + 48 + drawLogo(g, x0 + 48, h * 0.22, h * 0.56);
      g.fillStyle = GOLD; g.fillText("BATTLE ARENA", logoEnd + 56, h * 0.54);
      const chevrons = logoEnd + 56 + g.measureText("BATTLE ARENA").width + 56;
      for (let c = 0; c < 6; c++) {
        const cx = chevrons + c * 30 + (c < 3 ? 0 : 24), colour = c < 3 ? VIOLET : LIME, dir = c < 3 ? 1 : -1;
        g.fillStyle = colour;
        g.beginPath(); g.moveTo(cx, h * 0.2); g.lineTo(cx + dir * 22, h * 0.5); g.lineTo(cx, h * 0.8); g.lineTo(cx + dir * 10, h * 0.8); g.lineTo(cx + dir * 32, h * 0.5); g.lineTo(cx + dir * 10, h * 0.2); g.closePath(); g.fill();
      }
    }
    ledGrid(g, w, h);
  }, { repeat: [inside ? -repeat : repeat, 1], anisotropy: 8 });
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

/** The suites at the back of the upper tier: a band of warm glass boxes with people in some. */
function suitesTexture() {
  return canvasTexture(512, 64, (g, w, h) => {
    g.fillStyle = "#07060d"; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) {
      const x = i * 64 + 4, warm = hash01(i, 5.5) > 0.25;
      const glass = g.createLinearGradient(0, 8, 0, h - 6);
      glass.addColorStop(0, warm ? "#ffcf8a" : "#5a6a9a"); glass.addColorStop(1, warm ? "#6a3a1a" : "#1a2040");
      g.fillStyle = glass; g.fillRect(x, 8, 56, h - 16);
      g.fillStyle = "rgba(0,0,0,.55)";
      for (let p = 0; p < 3; p++) if (hash01(i * 3 + p, 8.1) > 0.4) { const px = x + 8 + p * 16; g.fillRect(px, h - 30, 9, 22); g.beginPath(); g.arc(px + 4.5, h - 34, 5, 0, Math.PI * 2); g.fill(); }
    }
  }, { repeat: [-36, 1] });
}

/** The ribbed steel panels of the outer wall. */
function wallTexture() {
  return canvasTexture(64, 256, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, "#12131e"); grad.addColorStop(0.5, "#1c1e2c"); grad.addColorStop(1, "#12131e");
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    g.fillStyle = "rgba(255,255,255,.05)"; g.fillRect(w / 2 - 1, 0, 2, h);
    g.fillStyle = "rgba(0,0,0,.4)"; g.fillRect(0, 0, 2, h);
  }, { repeat: [-90, 1] });
}

/** A soft round glow: the haze lying over the floor, and the sparks off the beams (BattleArena). */
export function glowTexture() {
  return canvasTexture(128, 128, (g, w, h) => {
    const grad = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grad.addColorStop(0, "rgba(255,255,255,1)"); grad.addColorStop(0.5, "rgba(255,255,255,.35)"); grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
  });
}

/** Makes a texture once on the client and frees it when the component goes. */
export function useTexture(make: () => THREE.Texture, deps: readonly unknown[] = []) {
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the maker is rebuilt only when `deps` change
  const texture = useMemo(() => (typeof document === "undefined" ? null : make()), deps);
  useEffect(() => () => texture?.dispose(), [texture]);
  return texture;
}

/** A canvas texture redrawn whenever `deps` change (the scoreboard). */
function useCanvasTexture(width: number, height: number, draw: (g: CanvasRenderingContext2D) => void, deps: readonly unknown[]) {
  const texture = useTexture(() => canvasTexture(width, height, () => undefined), [width, height]);
  useEffect(() => {
    if (!texture) return;
    draw((texture.image as HTMLCanvasElement).getContext("2d")!);
    texture.needsUpdate = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `deps` are what the drawing shows
  }, [texture, ...deps]);
  return texture;
}

/** Slides a board's picture round by `by`, so it scrolls (every mesh sharing that picture scrolls with it). */
function scrollBoard(board: THREE.Mesh | null, by: number) {
  const map = (board?.material as THREE.MeshBasicMaterial | undefined)?.map;
  if (map) map.offset.x = (map.offset.x + by) % 1;
}

// ---------------------------------------------------------------------------------------------------------
// Seats, the crowd and the flashes
// ---------------------------------------------------------------------------------------------------------

type Slot = { x: number; y: number; z: number; angle: number; tier: 0 | 1; row: number };
type Fan = Slot & { phase: number; team: CrowdSide; energy: number; shirt: string; skin: string };

/** Every seat in both tiers (made once, the same every time), leaving gaps for the aisles and tunnels. */
function makeSlots(): Slot[] {
  const out: Slot[] = [];
  const tiers = [LOWER, UPPER] as const;
  tiers.forEach((tier, t) => {
    for (let row = 0; row < tier.rows; row++) {
      const r = tier.inner + row * tier.run + tier.run * 0.55, y = tier.base + row * tier.rise;
      const n = Math.floor((Math.PI * 2 * r) / 0.82);
      for (let i = 0; i < n; i++) {
        const angle = (i / n) * Math.PI * 2;
        const toAisle = Math.abs(((angle * AISLES) / (Math.PI * 2)) % 1 - 0.5) * ((Math.PI * 2 * r) / AISLES); // aisles sit half-way between whole steps
        if (toAisle < 0.6) continue;
        const x = Math.cos(angle) * r, z = Math.sin(angle) * r;
        if (t === 0 && row < TUNNEL_ROWS && Math.abs(z) < TUNNEL_HALF_WIDTH) continue;
        out.push({ x, y, z, angle, tier: t as 0 | 1, row });
      }
    }
  });
  return out;
}

const SHIRTS = ["#f4f4f4", "#38e1ff", "#ffd27a", "#ff7ab6", "#8892a6", "#3a3f55"], SKINS = ["#f2c9a0", "#c98e62", "#8d5a3b", "#ffdcb8", "#e0ac7e"];
/** The fans: most seats full, most in your colour on your side and your friend's on theirs. */
function makeFans(slots: Slot[]): Fan[] {
  const out: Fan[] = [];
  slots.forEach((slot, i) => {
    const rand = (salt: number) => hash01(i, salt);
    if (rand(1.7) > (slot.tier === 0 ? 0.9 : 0.82)) return;
    const team: CrowdSide = slot.x < -5 ? -1 : slot.x > 5 ? 1 : 0;
    const teamShirt = team === -1 ? VIOLET : team === 1 ? LIME : null;
    const shirt = teamShirt && rand(2.9) < (slot.tier === 0 ? 0.68 : 0.5) ? teamShirt : SHIRTS[Math.floor(rand(4.1) * SHIRTS.length)];
    out.push({ ...slot, phase: rand(6.3) * Math.PI * 2, team, energy: 0.55 + rand(8.8) * 0.45, shirt, skin: SKINS[Math.floor(rand(10.2) * SKINS.length)] });
  });
  return out;
}

/** Tags every vertex of a part: skin (1) or shirt (0), and which arm it is (-1, 1) or neither (0). */
function tagPart(geometry: THREE.BufferGeometry, skin: number, arm: number) {
  const n = geometry.attributes.position.count;
  geometry.setAttribute("aPart", new THREE.Float32BufferAttribute(new Float32Array(n).fill(skin), 1));
  geometry.setAttribute("aArm", new THREE.Float32BufferAttribute(new Float32Array(n).fill(arm), 1));
  return geometry;
}
/** One fan, sitting, facing +z: a body, a head and two arms that the crowd shader lifts. About 100 triangles. */
function fanGeometry() {
  const parts = [
    tagPart(new THREE.CylinderGeometry(0.19, 0.25, 0.62, 7).translate(0, 0.31, 0), 0, 0),
    tagPart(new THREE.SphereGeometry(0.16, 8, 6).translate(0, 0.8, 0.02), 1, 0),
    tagPart(new THREE.BoxGeometry(0.09, 0.5, 0.1).translate(-0.27, 0.36, 0), 0, -1),
    tagPart(new THREE.BoxGeometry(0.09, 0.5, 0.1).translate(0.27, 0.36, 0), 0, 1),
  ];
  const merged = mergeGeometries(parts)!;
  parts.forEach((part) => part.dispose());
  return merged;
}
/** A seat: pan and back, facing +z. */
function seatGeometry() {
  const parts = [new THREE.BoxGeometry(0.5, 0.07, 0.42).translate(0, 0.42, 0.02), new THREE.BoxGeometry(0.5, 0.48, 0.05).translate(0, 0.62, -0.2)];
  const merged = mergeGeometries(parts)!;
  parts.forEach((part) => part.dispose());
  return merged;
}

/** Places one instance per slot, standing at the slot (plus `lift`) and facing the middle. */
function placeInstances(mesh: THREE.InstancedMesh, slots: readonly Slot[], lift = 0) {
  const dummy = new THREE.Object3D();
  slots.forEach((slot, i) => {
    dummy.position.set(slot.x, slot.y + lift, slot.z);
    dummy.lookAt(0, slot.y + lift, 0);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
}

// The crowd shader: each fan bobs on its own beat; a cheer makes them jump and throw their arms up (their
// side most), a celebration keeps the winners' side going, and the wave rolls round before the battle.
const CROWD_COMMON = /* glsl */ `
attribute vec4 aFan;
attribute vec3 aSkin;
attribute float aPart;
attribute float aArm;
uniform float uTime, uCheerAt, uCheerSide, uCelebrate, uCelebrateSide, uWave;
float crowdSideBoost(float side) { return (side == 0.0 || aFan.y == 0.0) ? 0.7 : (aFan.y == side ? 1.0 : 0.15); }
`;
const CROWD_MOTION = /* glsl */ `
float cSince = uTime - uCheerAt;
float cBurst = clamp(1.0 - cSince / 2.4, 0.0, 1.0) * step(0.0, cSince) * crowdSideBoost(uCheerSide);
float cParty = uCelebrate * crowdSideBoost(uCelebrateSide) * (0.6 + 0.4 * sin(uTime * 3.0 + aFan.x));
float cExcite = max(cBurst, cParty) * aFan.w;
float cWave = uWave * smoothstep(0.8, 1.0, sin(aFan.z - uTime * 1.7));
float cIdle = smoothstep(0.94, 1.0, sin(uTime * 0.6 + aFan.x * 5.0)) * 0.8;
float cLift = clamp(max(max(cExcite, cWave), cIdle), 0.0, 1.0);
float cAngle = aArm * (cLift * 2.7 + sin(uTime * 10.0 + aFan.x) * 0.3 * cExcite);
mat2 cRot = mat2(cos(cAngle), sin(cAngle), -sin(cAngle), cos(cAngle));
`;
type CrowdUniforms = Record<"uTime" | "uCheerAt" | "uCheerSide" | "uCelebrate" | "uCelebrateSide" | "uWave", THREE.IUniform<number>>;
/** The crowd's material; its shader's inputs ride on `userData.crowd`. */
function crowdMaterial() {
  const uniforms: CrowdUniforms = { uTime: { value: 0 }, uCheerAt: { value: -10 }, uCheerSide: { value: 0 }, uCelebrate: { value: 0 }, uCelebrateSide: { value: 0 }, uWave: { value: 0 } };
  const material = new THREE.MeshStandardMaterial({ roughness: 0.75, metalness: 0, envMapIntensity: DIM_REFLECTIONS });
  material.userData.crowd = uniforms;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${CROWD_COMMON}`)
      .replace("#include <beginnormal_vertex>", `${CROWD_MOTION}\n#include <beginnormal_vertex>\nif (aArm != 0.0) objectNormal.xy = cRot * objectNormal.xy;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
if (aArm != 0.0) { vec2 pivot = vec2(aArm * 0.27, 0.6); transformed.xy = pivot + cRot * (transformed.xy - pivot); }
transformed.y += max(0.0, sin(uTime * (2.6 + cExcite * 8.0) + aFan.x)) * (0.025 + cExcite * 0.34 + cWave * 0.5);
transformed.x += sin(uTime * 1.3 + aFan.x * 3.0) * 0.035;`)
      .replace("#include <color_vertex>", "#include <color_vertex>\nvColor.rgb = mix(vColor.rgb, aSkin, aPart);");
  };
  material.customProgramCacheKey = () => "battle-crowd";
  return material;
}

// Camera flashes popping round the stands: a few all the time, a storm when the crowd cheers.
const FLASH_VERTEX = /* glsl */ `
attribute float aPhase;
uniform float uTime, uBurst, uSize;
varying float vFlash;
void main() {
  float rate = 0.3 + fract(aPhase * 7.31) * 0.5;
  float beat = uTime * rate + aPhase;
  float cycle = fract(beat);
  float pick = fract(sin(floor(beat) * 12.9898 + aPhase * 78.233) * 43758.5453);
  vFlash = step(1.0 - (0.07 + uBurst * 0.55), pick) * (1.0 - smoothstep(0.0, 0.07, cycle));
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = uSize * vFlash / max(1.0, -mv.z);
  gl_Position = projectionMatrix * mv;
}`;
const FLASH_FRAGMENT = /* glsl */ `
varying float vFlash;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d) * vFlash;
  gl_FragColor = vec4(vec3(1.0, 0.97, 0.9) * a * 4.0, a);
}`;

/** One frame of the crowd: the time, a new cheer (and for whom), the wave and any celebration. */
function driveCrowd(material: THREE.Material, flashes: THREE.Points | null, beat: { t: number; dt: number; cheerSide: CrowdSide | null; wave: boolean; celebrateSide: CrowdSide | null }) {
  const crowd = material.userData.crowd as CrowdUniforms, flash = (flashes?.material as THREE.ShaderMaterial | undefined)?.uniforms;
  const { t, dt } = beat;
  if (beat.cheerSide !== null) { crowd.uCheerAt.value = t; crowd.uCheerSide.value = beat.cheerSide; }
  crowd.uTime.value = t;
  crowd.uWave.value = THREE.MathUtils.damp(crowd.uWave.value, beat.wave ? 1 : 0, 2, dt);
  crowd.uCelebrate.value = THREE.MathUtils.damp(crowd.uCelebrate.value, beat.celebrateSide === null ? 0 : 1, 1.5, dt);
  if (beat.celebrateSide !== null) crowd.uCelebrateSide.value = beat.celebrateSide;
  if (!flash) return;
  flash.uTime.value = t;
  flash.uBurst.value = Math.max(1 - (t - crowd.uCheerAt.value) / 2.5, crowd.uCelebrate.value * 0.6, 0);
}

/** Seats, fans and flashes. `cheer` changes each time the crowd should cheer. */
function Crowd({ cheer, mySurges, friendSurges, wave, celebrateSide }: { cheer: number; mySurges: number; friendSurges: number; wave: boolean; celebrateSide: CrowdSide | null }) {
  const seats = useRef<THREE.InstancedMesh>(null), fans = useRef<THREE.InstancedMesh>(null);
  const { slots, crowd, fanGeo, seatGeo, flashGeo } = useMemo(() => {
    const allSlots = makeSlots(), people = makeFans(allSlots);
    const body = fanGeometry();
    body.setAttribute("aFan", new THREE.InstancedBufferAttribute(new Float32Array(people.flatMap((f) => [f.phase, f.team, f.angle, f.energy])), 4));
    body.setAttribute("aSkin", new THREE.InstancedBufferAttribute(new Float32Array(people.flatMap((f) => new THREE.Color(f.skin).toArray())), 3));
    const flashes = new THREE.BufferGeometry();
    const flashing = people.filter((_, i) => i % 3 === 0);
    flashes.setAttribute("position", new THREE.Float32BufferAttribute(flashing.flatMap((f) => [f.x * 0.98, f.y + 1.2, f.z * 0.98]), 3));
    flashes.setAttribute("aPhase", new THREE.Float32BufferAttribute(flashing.map((_, i) => hash01(i, 41.3) * 10), 1));
    return { slots: allSlots, crowd: people, fanGeo: body, seatGeo: seatGeometry(), flashGeo: flashes };
  }, []);
  const fanMaterial = useMemo(() => crowdMaterial(), []);
  const flashes = useRef<THREE.Points>(null);
  const flashStart = useMemo(() => ({ uTime: { value: 0 }, uBurst: { value: 0 }, uSize: { value: 260 } }), []);
  useEffect(() => () => { fanGeo.dispose(); seatGeo.dispose(); flashGeo.dispose(); fanMaterial.dispose(); }, [fanGeo, seatGeo, flashGeo, fanMaterial]);

  useLayoutEffect(() => {
    if (seats.current) placeInstances(seats.current, slots);
    if (fans.current) {
      placeInstances(fans.current, crowd, 0.42);
      const colour = new THREE.Color();
      crowd.forEach((fan, i) => fans.current?.setColorAt(i, colour.set(fan.shirt)));
      if (fans.current.instanceColor) fans.current.instanceColor.needsUpdate = true;
    }
  }, [slots, crowd]);

  const seen = useRef({ cheer, mine: mySurges, theirs: friendSurges });
  useFrame(({ clock }, dt) => {
    const s = seen.current, cheered = cheer !== s.cheer;
    if (cheered) seen.current = { cheer, mine: mySurges, theirs: friendSurges };
    driveCrowd(fanMaterial, flashes.current, { t: clock.elapsedTime, dt, wave, celebrateSide, cheerSide: !cheered ? null : mySurges > s.mine ? -1 : friendSurges > s.theirs ? 1 : 0 });
  });

  return (
    <group>
      <instancedMesh ref={seats} args={[seatGeo, undefined, slots.length]}><meshStandardMaterial color="#262b47" roughness={0.45} metalness={0.05} envMapIntensity={DIM_REFLECTIONS} /></instancedMesh>
      <instancedMesh ref={fans} args={[fanGeo, fanMaterial, crowd.length]} />
      <points ref={flashes} geometry={flashGeo} frustumCulled={false}>
        <shaderMaterial vertexShader={FLASH_VERTEX} fragmentShader={FLASH_FRAGMENT} uniforms={flashStart} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </points>
    </group>
  );
}

/** Little amber lights on the front of every aisle step. */
function AisleLights() {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const steps = useMemo(() => [LOWER, UPPER].flatMap((tier) => Array.from({ length: AISLES * tier.rows }, (_, i) => {
    const row = i % tier.rows, angle = (Math.floor(i / tier.rows) / AISLES + 0.5 / AISLES) * Math.PI * 2, r = tier.inner + row * tier.run + 0.06;
    return { x: Math.cos(angle) * r, y: tier.base + row * tier.rise - 0.06, z: Math.sin(angle) * r, angle };
  })), []);
  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    steps.forEach((step, i) => { dummy.position.set(step.x, step.y, step.z); dummy.rotation.set(0, -step.angle, 0); dummy.updateMatrix(); mesh.current?.setMatrixAt(i, dummy.matrix); });
    if (mesh.current) { mesh.current.instanceMatrix.needsUpdate = true; mesh.current.computeBoundingSphere(); }
  }, [steps]);
  return <instancedMesh ref={mesh} args={[undefined, undefined, steps.length]}><boxGeometry args={[0.06, 0.05, 1.0]} /><meshBasicMaterial color={new THREE.Color("#ffb347").multiplyScalar(2.2)} toneMapped={false} /></instancedMesh>;
}

// ---------------------------------------------------------------------------------------------------------
// The building
// ---------------------------------------------------------------------------------------------------------

/** A tier of stands swept round from its stepped profile, from `floor` up. */
function tierGeometry(tier: typeof LOWER | typeof UPPER, floor: number) {
  const profile: THREE.Vector2[] = [new THREE.Vector2(tier.inner, floor)];
  for (let i = 0; i < tier.rows; i++) {
    const r = tier.inner + i * tier.run, y = tier.base + i * tier.rise;
    profile.push(new THREE.Vector2(r, y), new THREE.Vector2(r + tier.run, y));
  }
  profile.push(new THREE.Vector2(tier.inner + tier.rows * tier.run, floor));
  return new THREE.LatheGeometry(profile, 128);
}

/** Polar angle → a point on a circle (matching CylinderGeometry, which measures theta from +z). */
const onCircle = (r: number, theta: number, y: number): [number, number, number] => [Math.sin(theta) * r, y, Math.cos(theta) * r];
/** Turns an object at `from` so its -z faces `to` (for fittings that shine where they point). */
function aimAt(from: readonly [number, number, number], to: readonly [number, number, number]) {
  const m = new THREE.Matrix4().lookAt(new THREE.Vector3(...from), new THREE.Vector3(...to), new THREE.Vector3(0, 1, 0));
  return new THREE.Euler().setFromRotationMatrix(m);
}

const STEEL = { color: "#3b4252", metalness: 0.75, roughness: 0.38 } as const;
/** Big dull surfaces take only a little of the reflection map, so the room stays dark round the light. */
const DIM_REFLECTIONS = 0.35;
const FLOODLIGHTS = Array.from({ length: 20 }, (_, i) => {
  const theta = (i / 20) * Math.PI * 2 + 0.08, at = onCircle(18, theta, ROOF_Y - 3);
  return { at, turn: aimAt(at, [Math.sin(theta) * 3, 0, Math.cos(theta) * 3]) };
});

/** Everything that never moves: floor, stands, walls, suites, roof, trusses, floodlights and banners. */
function Structure() {
  const floor = useTexture(() => concreteTexture("#22242f", [6, 6]));
  const stands = useTexture(() => concreteTexture("#1c1e29", [48, 1]));
  const wall = useTexture(wallTexture);
  const suites = useTexture(suitesTexture);
  const { lower, upper } = useMemo(() => ({ lower: tierGeometry(LOWER, 0), upper: tierGeometry(UPPER, UPPER.base - 2.2) }), []);
  const truss = (theta: number) => {
    const inner = 6, outer = WALL_R - 0.3, length = outer - inner, mid = (inner + outer) / 2;
    return (
      <group key={theta} rotation={[0, theta, 0]}>
        <mesh position={[0, ROOF_Y - 0.4, mid]}><boxGeometry args={[0.35, 0.3, length]} /><meshStandardMaterial {...STEEL} /></mesh>
        <mesh position={[0, ROOF_Y - 1.9, mid + 2]}><boxGeometry args={[0.3, 0.25, length - 4]} /><meshStandardMaterial {...STEEL} /></mesh>
        {Array.from({ length: 9 }, (_, k) => <mesh key={k} position={[0, ROOF_Y - 1.15, inner + 3 + k * ((length - 4) / 9)]} rotation={[k % 2 ? 0.7 : -0.7, 0, 0]}><boxGeometry args={[0.12, 1.9, 0.12]} /><meshStandardMaterial {...STEEL} /></mesh>)}
      </group>
    );
  };
  return (
    <MergeStatic>
      {/* The floor: sealed concrete with a glowing ring round the bowl. */}
      <mesh position={[0, -0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><circleGeometry args={[LOWER.inner + 0.5, 72]} /><meshStandardMaterial map={floor ?? undefined} color="#ffffff" roughness={0.22} metalness={0.1} /></mesh>
      <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[BOWL_R + 4.6, BOWL_R + 4.8, 128]} /><meshBasicMaterial color={CYAN} toneMapped={false} /></mesh>
      {/* Team halves painted round each podium. */}
      {([[-1, VIOLET], [1, LIME]] as const).map(([side, colour]) => (
        <mesh key={side} position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[BOWL_R + 1.8, BOWL_R + 2.0, 64, 1, side < 0 ? Math.PI * 0.62 : -Math.PI * 0.38, Math.PI * 0.76]} /><meshBasicMaterial color={colour} toneMapped={false} /></mesh>
      ))}
      {/* Stands, both tiers. */}
      <mesh geometry={lower} receiveShadow><meshStandardMaterial map={stands ?? undefined} color="#ffffff" roughness={0.7} envMapIntensity={DIM_REFLECTIONS} side={THREE.DoubleSide} /></mesh>
      <mesh geometry={upper} receiveShadow><meshStandardMaterial map={stands ?? undefined} color="#ffffff" roughness={0.7} envMapIntensity={DIM_REFLECTIONS} side={THREE.DoubleSide} /></mesh>
      {/* Glass rails along the front of the upper tier. */}
      <mesh position={[0, UPPER.base + 0.45, 0]}><cylinderGeometry args={[UPPER.inner - 0.15, UPPER.inner - 0.15, 0.9, 128, 1, true]} /><meshStandardMaterial color="#9fc8ff" transparent opacity={0.12} roughness={0.05} metalness={0.2} side={THREE.DoubleSide} depthWrite={false} /></mesh>
      {/* The back of the bowl: a walkway, the outer wall and the roof. */}
      <mesh position={[0, ROOF_Y / 2, 0]}><cylinderGeometry args={[WALL_R, WALL_R, ROOF_Y, 96, 1, true]} /><meshStandardMaterial map={wall ?? undefined} color="#ffffff" roughness={0.55} metalness={0.5} side={THREE.BackSide} /></mesh>
      <mesh position={[0, 17.4, 0]}><cylinderGeometry args={[WALL_R - 0.35, WALL_R - 0.35, 2.6, 96, 1, true]} /><meshBasicMaterial map={suites ?? undefined} color="#d9d0c4" side={THREE.BackSide} toneMapped={false} /></mesh>
      <mesh position={[0, 16.0, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[WALL_R - 0.45, 0.12, 6, 128]} /><meshStandardMaterial {...STEEL} /></mesh>
      <mesh position={[0, ROOF_Y, 0]} rotation={[Math.PI / 2, 0, 0]}><circleGeometry args={[WALL_R + 0.1, 72]} /><meshStandardMaterial color="#090a12" roughness={0.9} side={THREE.DoubleSide} /></mesh>
      {Array.from({ length: 16 }, (_, i) => truss((i / 16) * Math.PI * 2))}
      {[7, 18, 30].map((r) => <mesh key={r} position={[0, ROOF_Y - 1.9, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[r, 0.16, 6, 96]} /><meshStandardMaterial {...STEEL} /></mesh>)}
      {/* The lighting ring: a catwalk of floodlights all aimed at the bowl. */}
      <mesh position={[0, ROOF_Y - 3.6, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[18, 0.22, 6, 96]} /><meshStandardMaterial {...STEEL} /></mesh>
      {FLOODLIGHTS.map(({ at, turn }, i) => (
        <group key={i} position={at} rotation={turn}>
          <mesh><boxGeometry args={[0.9, 0.9, 0.7]} /><meshStandardMaterial color="#1b1e27" metalness={0.6} roughness={0.4} /></mesh>
          <mesh position={[0, 0, -0.36]}><circleGeometry args={[0.36, 16]} /><meshBasicMaterial color={new THREE.Color("#fff3dc").multiplyScalar(4)} toneMapped={false} side={THREE.DoubleSide} /></mesh>
        </group>
      ))}
      {/* Team banners hanging from the roof. */}
      {Array.from({ length: 12 }, (_, i) => {
        const theta = (i / 12) * Math.PI * 2 + Math.PI / 12, colour = Math.sin(theta) < 0 ? VIOLET : LIME;
        return <mesh key={i} position={onCircle(33, theta, ROOF_Y - 4.6)} rotation={[0, theta + Math.PI, 0]}><planeGeometry args={[2.2, 5.6]} /><meshStandardMaterial color={colour} emissive={colour} emissiveIntensity={0.25} roughness={0.8} side={THREE.DoubleSide} /></mesh>;
      })}
    </MergeStatic>
  );
}

/** The LED boards: round the floor (with gaps for the tunnels) and along the front of the upper tier. */
function RibbonBoards() {
  const low = useTexture(() => ribbonTexture(128, 3));
  const high = useTexture(() => ribbonTexture(128, 6));
  const lowBoard = useRef<THREE.Mesh>(null), highBoard = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => { scrollBoard(lowBoard.current, dt * 0.025); scrollBoard(highBoard.current, -dt * 0.012); });
  const gap = 0.2, glow = useMemo(() => new THREE.Color("#ffffff").multiplyScalar(1.15), []);
  return (
    <group>
      {[Math.PI / 2 + gap, Math.PI * 1.5 + gap].map((start, i) => (
        <mesh key={start} ref={i === 0 ? lowBoard : undefined} position={[0, 0.55, 0]}><cylinderGeometry args={[LOWER.inner - 0.15, LOWER.inner - 0.15, 1.1, 96, 1, true, start, Math.PI - gap * 2]} /><meshBasicMaterial map={low ?? undefined} color={glow} side={THREE.BackSide} toneMapped={false} /></mesh>
      ))}
      <mesh ref={highBoard} position={[0, UPPER.base - 1.25, 0]}><cylinderGeometry args={[UPPER.inner - 0.1, UPPER.inner - 0.1, 1.9, 128, 1, true]} /><meshBasicMaterial map={high ?? undefined} color={glow} side={THREE.BackSide} toneMapped={false} /></mesh>
    </group>
  );
}

/** The centre-hung scoreboard: both names and scores on all four sides, LED rings above and below. */
function Scoreboard({ myName, friendName, myScore, friendScore }: { myName: string; friendName: string; myScore: number; friendScore: number | null }) {
  const face = useCanvasTexture(1024, 512, (g) => {
    const bg = g.createLinearGradient(0, 0, 0, 512);
    bg.addColorStop(0, "#0d1022"); bg.addColorStop(1, "#05060c");
    g.fillStyle = bg; g.fillRect(0, 0, 1024, 512);
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillStyle = GOLD; g.font = "900 60px Montserrat, Arial"; g.fillText("BATTLE ARENA", 512, 66);
    const panel = (x: number, top: string, bottom: string) => { const grad = g.createLinearGradient(0, 130, 0, 470); grad.addColorStop(0, top); grad.addColorStop(1, bottom); g.fillStyle = grad; g.fillRect(x, 130, 420, 340); };
    panel(40, "#b86bff", "#5b1fa6"); panel(564, "#a6ff3a", "#3f7d00");
    g.font = "900 44px Montserrat, Arial";
    g.fillStyle = "#fff"; g.fillText(myName.toUpperCase().slice(0, 14), 250, 186);
    g.fillStyle = "#0d2a10"; g.fillText(friendName.toUpperCase().slice(0, 14), 774, 186);
    g.font = "900 176px Montserrat, Arial";
    g.fillStyle = "#fff"; g.fillText(String(myScore), 250, 340);
    g.fillStyle = "#0d2a10"; g.fillText(friendScore === null ? "?" : String(friendScore), 774, 340);
    g.fillStyle = "#fff"; g.font = "900 58px Montserrat, Arial"; g.fillText("VS", 512, 300);
    ledGrid(g, 1024, 512);
  }, [myName, friendName, myScore, friendScore]);
  const ring = useTexture(() => ribbonTexture(64, 2, false));
  const ringBoard = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => scrollBoard(ringBoard.current, dt * 0.05));
  const screen = useMemo(() => new THREE.Color("#ffffff").multiplyScalar(0.92), []);
  return (
    <group position={[0, 12.5, 0]}>
      <mesh><boxGeometry args={[7.3, 3.9, 7.3]} /><meshStandardMaterial color="#10131b" metalness={0.8} roughness={0.32} /></mesh>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} rotation={[0, (i * Math.PI) / 2, 0]} position={[Math.sin((i * Math.PI) / 2) * 3.66, 0, Math.cos((i * Math.PI) / 2) * 3.66]}>
          <planeGeometry args={[6.8, 3.4]} /><meshBasicMaterial map={face ?? undefined} color={screen} toneMapped={false} />
        </mesh>
      ))}
      {[-2.4, 2.4].map((y, i) => (
        <group key={y} position={[0, y, 0]}>
          <mesh ref={i === 0 ? ringBoard : undefined}><cylinderGeometry args={[4.4, 4.4, 0.75, 64, 1, true]} /><meshBasicMaterial map={ring ?? undefined} color={screen} toneMapped={false} side={THREE.FrontSide} /></mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, y > 0 ? 0.4 : -0.4, 0]}><ringGeometry args={[3.6, 4.45, 64]} /><meshStandardMaterial color="#10131b" metalness={0.8} roughness={0.32} side={THREE.DoubleSide} /></mesh>
        </group>
      ))}
      <mesh position={[0, -2.85, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[4.45, 0.07, 6, 64]} /><meshBasicMaterial color={new THREE.Color(CYAN).multiplyScalar(2)} toneMapped={false} /></mesh>
      {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <mesh key={`${sx}${sz}`} position={[sx * 3, (ROOF_Y - 12.5 + 2.8) / 2, sz * 3]}><cylinderGeometry args={[0.04, 0.04, ROOF_Y - 12.5 - 2.8, 6]} /><meshStandardMaterial {...STEEL} /></mesh>))}
    </group>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Light and air
// ---------------------------------------------------------------------------------------------------------

// A shaft of light through the haze: brightest where you look across it and near the lamp, fading to its edges.
const SHAFT_VERTEX = /* glsl */ `
varying vec3 vNormal; varying vec3 vView; varying float vAlong;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vNormal = normalize(normalMatrix * normal); vView = normalize(-mv.xyz); vAlong = uv.y;
  gl_Position = projectionMatrix * mv;
}`;
const SHAFT_FRAGMENT = /* glsl */ `
uniform vec3 uColour; uniform float uStrength;
varying vec3 vNormal; varying vec3 vView; varying float vAlong;
void main() {
  float facing = abs(dot(normalize(vNormal), normalize(vView)));
  float a = pow(facing, 2.5) * mix(0.25, 1.0, vAlong * vAlong) * uStrength;
  gl_FragColor = vec4(uColour * a, a);
}`;
/** How lit a light is, 0 (off) to 1, shared by a lamp and its shaft so they come up together. */
type LightLevel = { current: number };
const FULL: LightLevel = { current: 1 };

function LightShaft({ from, to, colour, width, strength, level = FULL }: { from: readonly [number, number, number]; to: readonly [number, number, number]; colour: string; width: number; strength: number; level?: LightLevel }) {
  const { middle, turn, length } = useMemo(() => {
    const start = new THREE.Vector3(...from), end = new THREE.Vector3(...to);
    return { middle: start.clone().lerp(end, 0.5), turn: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), start.clone().sub(end).normalize()), length: start.distanceTo(end) };
  }, [from, to]);
  const uniforms = useMemo(() => ({ uColour: { value: new THREE.Color(colour) }, uStrength: { value: 0 } }), [colour]);
  const material = useRef<THREE.ShaderMaterial>(null);
  useFrame(() => { if (material.current) material.current.uniforms.uStrength.value = strength * level.current; });
  return (
    <mesh position={middle} quaternion={turn}>
      <cylinderGeometry args={[0.3, width, length, 28, 1, true]} />
      <shaderMaterial ref={material} vertexShader={SHAFT_VERTEX} fragmentShader={SHAFT_FRAGMENT} uniforms={uniforms} transparent depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} />
    </mesh>
  );
}

/** A light level that eases up to full when `on` (a lamp warming up) and down when it isn't. */
function useLightLevel(on: boolean, rate = 5) {
  const level = useRef<number>(on ? 1 : 0);
  useFrame((_, dt) => { level.current = THREE.MathUtils.damp(level.current, on ? 1 : 0, rate, dt); });
  return level;
}

/** A spotlight aimed at a point, with its shaft showing in the haze (`haze`: how strongly). Off until `on`. */
function Spot({ from, at, colour, intensity, angle = 0.32, shadow = false, haze = 0.11, on }: { from: readonly [number, number, number]; at: readonly [number, number, number]; colour: string; intensity: number; angle?: number; shadow?: boolean; haze?: number; on: boolean }) {
  const target = useMemo(() => { const aim = new THREE.Object3D(); aim.position.set(...at); return aim; }, [at]);
  const lamp = useRef<THREE.SpotLight>(null);
  // The lamp's brightness follows its level each frame (the lamp itself stays in the scene, so no shader rebuilds).
  const level = useLightLevel(on);
  useFrame(() => { if (lamp.current) lamp.current.intensity = intensity * level.current; });
  return (
    <group>
      <primitive object={target} />
      <spotLight ref={lamp} position={[...from]} target={target} color={colour} intensity={0} angle={angle} penumbra={0.65} distance={70} decay={1.2}
        castShadow={shadow} shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004} shadow-normalBias={0.02} shadow-camera-near={6} shadow-camera-far={40} />
      <LightShaft from={from} to={at} colour={colour} width={0.8 * Math.tan(angle) * Math.hypot(from[0] - at[0], from[1] - at[1], from[2] - at[2])} strength={haze} level={level} />
    </group>
  );
}
/** The spots, each in a bank that comes on in turn in the intro: 1 the key and rims, 2 your podium, 3 your friend's. */
const SPOTS = [
  { bank: 1, from: [0, ROOF_Y - 3, 0], at: [0, 0.5, 0], colour: "#f3f7ff", intensity: 320, angle: 0.42, shadow: true, haze: 0.035 },
  { bank: 2, from: [-8, ROOF_Y - 3.5, 7], at: [-PODIUM_X, 2, 0], colour: VIOLET, intensity: 520 },
  { bank: 3, from: [8, ROOF_Y - 3.5, -7], at: [PODIUM_X, 2, 0], colour: LIME, intensity: 520 },
  // Rim lights from across the bowl: they catch the edges of the tops and podiums from the camera's side.
  { bank: 1, from: [26, 15, -16], at: [0, 1.5, 0], colour: "#a9d8ff", intensity: 420, angle: 0.3 },
  { bank: 1, from: [-8, 15, -28], at: [0, 1.5, 0], colour: "#ffd6a8", intensity: 300, angle: 0.3 },
] as const;
/** Every bank of lights on. */
export const ALL_LIGHTS = 3;

/** Beams sweeping round the stands from the lighting ring, for show (they start once every bank is on). */
function SweepingBeams({ on }: { on: boolean }) {
  const group = useRef<THREE.Group>(null);
  const level = useLightLevel(on, 2);
  useFrame((_, dt) => { if (group.current) group.current.rotation.y += dt * 0.22; });
  return (
    <group ref={group}>
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const a = (i / 6) * Math.PI * 2, colour = [VIOLET, CYAN, LIME][i % 3];
        const from = [Math.cos(a) * 12, ROOF_Y - 3, Math.sin(a) * 12] as const, to = [Math.cos(a) * 26, 3, Math.sin(a) * 26] as const;
        return <LightShaft key={i} from={from} to={to} colour={colour} width={2.2} strength={0.16} level={level} />;
      })}
    </group>
  );
}

const HAZE_LAYERS: { at: [number, number, number]; size: number; colour: string; opacity: number }[] = [
  { at: [0, 1.2, 0], size: 44, colour: "#6d5cff", opacity: 0.11 },
  { at: [6, 3.2, -4], size: 30, colour: "#a9c8ff", opacity: 0.06 },
  { at: [-7, 2.4, 5], size: 28, colour: "#b27aff", opacity: 0.07 },
  { at: [0, 6.5, 0], size: 52, colour: "#4a3c9a", opacity: 0.05 },
];
/** Haze: soft drifting layers over the floor and dust glinting in the light over the bowl. */
function Haze() {
  const glow = useTexture(glowTexture);
  const group = useRef<THREE.Group>(null);
  useFrame((_, dt) => { if (group.current) group.current.rotation.y += dt * 0.03; });
  return (
    <group>
      <group ref={group}>
        {HAZE_LAYERS.map(({ at, size, colour, opacity }, i) => (
          <mesh key={i} position={at} rotation={[-Math.PI / 2, 0, i]}>
            <planeGeometry args={[size, size]} />
            <meshBasicMaterial map={glow ?? undefined} color={colour} transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
          </mesh>
        ))}
      </group>
      <Sparkles count={140} scale={[22, 13, 22]} position={[0, 7, 0]} size={2.2} speed={0.18} opacity={0.55} color="#fff1d6" noise={0.6} />
    </group>
  );
}

/** The lighting rig: a dim night room, the reflection map for metal and gloss, and the spotlights (`banks` of them on). */
function Lights({ banks }: { banks: number }) {
  return (
    <>
      <ambientLight intensity={0.1} color="#9aa4ff" />
      <hemisphereLight args={["#6a5cff", "#120a1f", 0.3]} />
      <Environment resolution={128} frames={1} background={false} environmentIntensity={0.5}>
        <color attach="background" args={["#05040b"]} />
        <Lightformer form="ring" intensity={3} color="#fff4e0" position={[0, 14, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[18, 18, 1]} />
        <Lightformer intensity={2.2} color={VIOLET} position={[-20, 5, 0]} rotation={[0, Math.PI / 2, 0]} scale={[30, 5, 1]} />
        <Lightformer intensity={2.2} color={LIME} position={[20, 5, 0]} rotation={[0, -Math.PI / 2, 0]} scale={[30, 5, 1]} />
        <Lightformer intensity={1.2} color={CYAN} position={[0, 5, -20]} scale={[30, 4, 1]} />
        <Lightformer intensity={1.2} color="#ffd6a8" position={[0, 5, 20]} rotation={[0, Math.PI, 0]} scale={[30, 4, 1]} />
      </Environment>
      {SPOTS.map(({ bank, ...spot }) => <Spot key={spot.from.join()} {...spot} on={banks >= bank} />)}
    </>
  );
}

/** Bloom on everything that glows, a vignette, and the film-style tone curve (the composer replaces the renderer's). */
function PostFx() {
  return (
    <EffectComposer multisampling={4}>
      <Bloom intensity={0.45} luminanceThreshold={1.2} luminanceSmoothing={0.3} mipmapBlur radius={0.65} />
      <Vignette offset={0.3} darkness={0.62} eskil={false} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  );
}

export type ArenaStadiumProps = {
  /** Changes each time the crowd should cheer; the surges say whose side it's for. */
  cheer: number; mySurges: number; friendSurges: number;
  /** The wave rolls round the stands (before the battle). */
  wave: boolean;
  /** Once it's over: whose fans celebrate (0 both, for a draw), or null. */
  celebrateSide: CrowdSide | null;
  myName: string; friendName: string; myScore: number; friendScore: number | null;
  /** How many banks of floodlights are on (they bang on one by one in the intro); ALL_LIGHTS for every one. */
  lights?: number;
};

/** The whole building round the bowl, lit, hazy and full. Mount inside a <Canvas> with shadows on. */
export function ArenaStadium({ cheer, mySurges, friendSurges, wave, celebrateSide, myName, friendName, myScore, friendScore, lights = ALL_LIGHTS }: ArenaStadiumProps) {
  return (
    <>
      <color attach="background" args={["#05040b"]} />
      <fogExp2 attach="fog" args={["#120a26", 0.0105]} />
      <Lights banks={lights} />
      <Structure />
      <RibbonBoards />
      <AisleLights />
      <Crowd cheer={cheer} mySurges={mySurges} friendSurges={friendSurges} wave={wave} celebrateSide={celebrateSide} />
      <SweepingBeams on={lights >= ALL_LIGHTS} />
      <Haze />
      <Scoreboard myName={myName} friendName={friendName} myScore={myScore} friendScore={friendScore} />
      <PostFx />
    </>
  );
}
