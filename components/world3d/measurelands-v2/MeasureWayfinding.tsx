"use client";
// Finding your way in Measurelands. A golden tape measure along the streets to this week's place,
// a light beacon over it, week badges over every district, gate banners, a town map at the entrance,
// the Fog over the WHOLE town clearing district by district, and the Lost Tools Hunt pick-ups.
/* eslint-disable react-hooks/immutability */
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { canvasTexture, hash01 } from "@/components/world3d/three-build-utils";
import type { V3 } from "./MeasureKit";
import type { GateLook } from "./MeasureLandmarks";
import {
  DISTRICTS, FINALE_AT, P, RIVER_HALF, RIVER_Z, SLAB, SPAWN, TRAIL, WEEKS, B,
  blockKind, blocksOf, bridgeXs, districtForWeek, districtGate, type Spec, type TownProgress,
} from "./MeasureTown";

const FONT = "ui-rounded, system-ui, -apple-system, sans-serif";
export const GOLD_TAPE = "#ffcc33";

/* ───────────── Where to go next ───────────── */

export type Goal = { at: V3; title: string; sub: string; colour: string; kind: "district" | "finale" | "stone"; district: number };

/** Where the post-test is taken: in front of the Grand Clock Tower. */
export const FINALE_DOOR: V3 = [0, SLAB, FINALE_AT[2] + 18];

/** This week's place: the district gate (Level 2 up), the glowing stone (Ground, Level 1) or the Grand Clock. */
export function currentGoal(s: Spec, progress: TownProgress): Goal | null {
  const { goal } = progress;
  if (!goal) return null;
  if (s.trail) {
    if (goal.kind !== "week") return null;
    return { at: TRAIL[goal.week - 1], title: `WEEK ${goal.week}`, sub: "Walk to the glowing stone", colour: GOLD_TAPE, kind: "stone", district: -1 };
  }
  if (goal.kind === "finale") return { at: FINALE_DOOR, title: "POST-TEST", sub: "Grand Clock Tower", colour: "#c084fc", kind: "finale", district: -1 };
  const i = districtForWeek(goal.week);
  return { at: districtGate(i).at, title: `WEEK ${goal.week}`, sub: DISTRICTS[i].name, colour: DISTRICTS[i].colour, kind: "district", district: i };
}

/** The walk from the welcome arch along the streets (never through houses) to the goal. */
export function routeTo(goal: Goal): [number, number][] {
  const start: [number, number] = [SPAWN[0], SPAWN[2] - 2];
  if (goal.kind === "finale") return [start, [0, 48], [16, 48], [16, FINALE_AT[2] + 16], [0, FINALE_AT[2] + 16], [0, FINALE_AT[2] + 18]];
  const [bi, bj] = DISTRICTS[goal.district].block, side = Math.sign(bi);
  return [start, [0, 48], [side * 16, 48], [side * 16, bj * P], [side * 19.2, bj * P]];
}

/** Rounds each street corner (radius about 5 m) and samples the route every half metre. */
function smoothRoute(pts: [number, number][], radius = 5) {
  const v = pts.map((p) => new THREE.Vector2(p[0], p[1]));
  const line: THREE.Vector2[] = [v[0]];
  for (let k = 1; k < v.length - 1; k++) {
    const a = v[k - 1], c = v[k], b = v[k + 1];
    const r = Math.min(radius, a.distanceTo(c) / 2, b.distanceTo(c) / 2);
    const p0 = c.clone().add(a.clone().sub(c).normalize().multiplyScalar(r)), p1 = c.clone().add(b.clone().sub(c).normalize().multiplyScalar(r));
    for (let q = 0; q <= 8; q++) { const t = q / 8, u = 1 - t; line.push(new THREE.Vector2(u * u * p0.x + 2 * u * t * c.x + t * t * p1.x, u * u * p0.y + 2 * u * t * c.y + t * t * p1.y)); }
  }
  line.push(v[v.length - 1]);
  const out: THREE.Vector2[] = [line[0]];
  for (let k = 1; k < line.length; k++) {
    const a = line[k - 1], b = line[k], n = Math.ceil(a.distanceTo(b) / 0.5);
    for (let q = 1; q <= n; q++) out.push(a.clone().lerp(b, q / n));
  }
  return out;
}

/* ───────────── The golden tape measure on the ground ───────────── */

const TAPE_VERTEX = `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const TAPE_FRAGMENT = `uniform float uTime;uniform float uLen;uniform vec3 uTape;uniform vec3 uInk;uniform vec3 uGlow;varying vec2 vUv;
void main(){
 float x=abs(vUv.x-.5)*2.;float d=vUv.y;
 float body=1.-smoothstep(.9,1.,x);
 float edge=smoothstep(.78,.84,x)*(1.-smoothstep(.9,.95,x));
 float tick=step(fract(d*2.),.08)*step(.5,x)*step(x,.86);
 float big=step(fract(d*.5),.04)*step(.18,x)*step(x,.86);
 float ink=max(max(tick,big),edge);
 float ch=fract((d+x*1.4)/3.5-uTime*.55);
 float chev=smoothstep(.0,.05,ch)*(1.-smoothstep(.16,.24,ch))*step(x,.62);
 float fade=smoothstep(0.,4.,d)*(1.-smoothstep(uLen-1.5,uLen,d));
 vec3 c=mix(uTape,uInk,ink*.9);c=mix(c,uGlow,chev);
 gl_FragColor=vec4(c,body*fade*.95);
}`;

export function TapePath({ route, groundAt }: { route: [number, number][]; groundAt: (x: number, z: number) => number }) {
  const { geo, len } = useMemo(() => {
    const pts = smoothRoute(route), half = 0.75, pos: number[] = [], uv: number[] = [], idx: number[] = [];
    let along = 0;
    pts.forEach((p, k) => {
      const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)], t = b.clone().sub(a).normalize(), nx = -t.y, nz = t.x;
      if (k > 0) along += p.distanceTo(pts[k - 1]);
      const y = groundAt(p.x, p.y) + 0.07;
      pos.push(p.x + nx * half, y, p.y + nz * half, p.x - nx * half, y, p.y - nz * half);
      uv.push(0, along, 1, along);
      if (k > 0) { const o = (k - 1) * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    return { geo: g, len: along };
  }, [route, groundAt]);
  const mat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: TAPE_VERTEX, fragmentShader: TAPE_FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4,
    uniforms: { uTime: { value: 0 }, uLen: { value: 1 }, uTape: { value: new THREE.Color(GOLD_TAPE) }, uInk: { value: new THREE.Color("#3a2410") }, uGlow: { value: new THREE.Color("#fff3c0").multiplyScalar(2.2) } },
  }), []);
  useEffect(() => () => { geo.dispose(); }, [geo]);
  useEffect(() => () => mat.dispose(), [mat]);
  useFrame(({ clock }) => { mat.uniforms.uTime.value = clock.elapsedTime; mat.uniforms.uLen.value = len; });
  return <mesh geometry={geo} material={mat} renderOrder={2} />;
}

/* ───────────── Painted badges, banners and icons ───────────── */

function lockIcon(g: CanvasRenderingContext2D, cx: number, cy: number, s: number, colour: string) {
  g.save(); g.strokeStyle = colour; g.fillStyle = colour; g.lineWidth = s * 0.16; g.lineCap = "round";
  g.beginPath(); g.arc(cx, cy - s * 0.12, s * 0.28, Math.PI, 0); g.lineTo(cx + s * 0.28, cy + s * 0.05); g.moveTo(cx - s * 0.28, cy - s * 0.12); g.lineTo(cx - s * 0.28, cy + s * 0.05); g.stroke();
  g.beginPath(); g.roundRect(cx - s * 0.42, cy + s * 0.02, s * 0.84, s * 0.6, s * 0.1); g.fill();
  g.fillStyle = "rgba(0,0,0,0.45)"; g.beginPath(); g.arc(cx, cy + s * 0.26, s * 0.08, 0, Math.PI * 2); g.fill(); g.fillRect(cx - s * 0.035, cy + s * 0.28, s * 0.07, s * 0.18);
  g.restore();
}
function tickIcon(g: CanvasRenderingContext2D, cx: number, cy: number, s: number, colour: string) {
  g.save(); g.strokeStyle = colour; g.lineWidth = s * 0.2; g.lineCap = "round"; g.lineJoin = "round";
  g.beginPath(); g.moveTo(cx - s * 0.38, cy); g.lineTo(cx - s * 0.1, cy + s * 0.3); g.lineTo(cx + s * 0.42, cy - s * 0.32); g.stroke(); g.restore();
}
function playIcon(g: CanvasRenderingContext2D, cx: number, cy: number, s: number, colour: string) {
  g.save(); g.fillStyle = colour; g.beginPath(); g.moveTo(cx - s * 0.3, cy - s * 0.4); g.lineTo(cx + s * 0.42, cy); g.lineTo(cx - s * 0.3, cy + s * 0.4); g.closePath(); g.fill(); g.restore();
}

/** A floating sign: big title, smaller line, with a pointer underneath. */
function badgeTexture(title: string, sub: string, colour: string, state: GateLook) {
  return canvasTexture(512, 300, (g, w) => {
    const h = 232, dim = state === "locked";
    const fill = state === "completed" ? ["#fff3c4", "#f5c542"] : dim ? ["#5a4a78", "#3a2c54"] : ["#fff8e8", "#ffe6b0"];
    const grad = g.createLinearGradient(0, 0, 0, h); grad.addColorStop(0, fill[0]); grad.addColorStop(1, fill[1]);
    g.fillStyle = state === "current" ? colour : state === "completed" ? "#b7791f" : "#2a1f3c";
    g.beginPath(); g.moveTo(w / 2 - 34, h - 4); g.lineTo(w / 2, h + 60); g.lineTo(w / 2 + 34, h - 4); g.closePath(); g.fill();
    g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, 40); g.fillStyle = grad; g.fill();
    g.lineWidth = 14; g.strokeStyle = state === "current" ? colour : state === "completed" ? "#b7791f" : "#8a78b0"; g.stroke();
    const ink = dim ? "#e4dcf4" : "#3a2410", icon = 92;
    if (state === "locked") lockIcon(g, 86, 104, icon, "#d8cdf0");
    else if (state === "completed") tickIcon(g, 86, 112, icon, "#2f7d32");
    else playIcon(g, 86, 112, icon, colour);
    g.fillStyle = ink; g.textAlign = "left"; g.textBaseline = "middle";
    g.font = `900 ${title.length > 10 ? 58 : 76}px ${FONT}`; g.fillText(title, 150, 88, w - 170);
    g.font = `800 40px ${FONT}`; g.fillStyle = dim ? "#c9bde6" : "#7a4a1c"; g.fillText(sub, 152, 160, w - 172);
  });
}

/** The big banner over each district gate: "WEEKS 1–2" and the district name. */
export function gateBannerTexture(weeks: string, name: string, colour: string, state: GateLook) {
  return canvasTexture(1024, 300, (g, w, h) => {
    const dim = state === "locked";
    const grad = g.createLinearGradient(0, 0, 0, h);
    if (state === "completed") { grad.addColorStop(0, "#ffe9a0"); grad.addColorStop(1, "#d9a032"); }
    else if (dim) { grad.addColorStop(0, "#4b3d66"); grad.addColorStop(1, "#2c2240"); }
    else { grad.addColorStop(0, colour); grad.addColorStop(1, new THREE.Color(colour).multiplyScalar(0.6).getStyle()); }
    g.fillStyle = grad; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 34); g.fill();
    g.lineWidth = 12; g.strokeStyle = state === "completed" ? "#fff6d0" : dim ? "#7d6aa3" : "#fff1c8"; g.stroke();
    const ink = state === "completed" ? "#3a2410" : dim ? "#b9aed6" : "#ffffff";
    g.fillStyle = ink; g.textAlign = "center"; g.textBaseline = "middle";
    g.shadowColor = "rgba(0,0,0,0.35)"; g.shadowBlur = state === "completed" ? 0 : 10;
    g.font = `900 120px ${FONT}`; g.fillText(weeks.toUpperCase(), w / 2 + 40, 112, w - 280);
    g.font = `800 58px ${FONT}`; g.fillText(name.toUpperCase(), w / 2 + 40, 222, w - 280);
    g.shadowBlur = 0;
    if (state === "locked") lockIcon(g, 120, 150, 150, "#b9aed6");
    else if (state === "completed") tickIcon(g, 120, 150, 150, "#2f7d32");
    else playIcon(g, 124, 150, 150, "#ffffff");
  });
}

/* ───────────── Beacon of light over this week's place ───────────── */

const BEAM_VERTEX = `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const BEAM_FRAGMENT = `uniform float uTime;uniform vec3 uCol;uniform float uAlpha;varying vec2 vUv;
void main(){
 float y=vUv.y;
 float body=pow(clamp(1.-y,0.,1.),1.4);
 float band=smoothstep(.82,1.,fract(y*9.-uTime*.6))*.8;
 float edge=pow(abs(sin(vUv.x*3.14159*8.+uTime*.8))*.25+.75,2.);
 gl_FragColor=vec4(uCol*(1.4+band*1.5),(body*.55+band*body*.6)*edge*uAlpha);
}`;

export function Beacon({ at, colour, title, sub, height = 150, alpha = 1, ring = true, radius = 2.4 }: { at: V3; colour: string; title: string; sub: string; height?: number; alpha?: number; ring?: boolean; radius?: number }) {
  const beam = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: BEAM_VERTEX, fragmentShader: BEAM_FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uTime: { value: 0 }, uCol: { value: new THREE.Color(colour) }, uAlpha: { value: alpha } },
  }), [colour, alpha]);
  const badge = useMemo(() => badgeTexture(title, sub, colour, "current"), [title, sub, colour]);
  const sprite = useRef<THREE.Sprite>(null), ringRef = useRef<THREE.Mesh>(null);
  useEffect(() => () => { beam.dispose(); badge.dispose(); }, [beam, badge]);
  useFrame(({ clock, camera }) => {
    const t = clock.elapsedTime;
    beam.uniforms.uTime.value = t;
    if (sprite.current) {
      const d = camera.position.distanceTo(sprite.current.position), w = THREE.MathUtils.clamp(d * 0.17, 9, 34);
      sprite.current.scale.set(w, w * (300 / 512), 1);
      sprite.current.position.y = at[1] + 22 + w * 0.35 + Math.sin(t * 1.6) * 0.8;
    }
    if (ringRef.current) { const k = (t * 0.6) % 1; ringRef.current.scale.setScalar(1 + k * 2.2); (ringRef.current.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.8; }
  });
  return (
    <group>
      <mesh position={[at[0], at[1] + height / 2, at[2]]} material={beam} renderOrder={3}><cylinderGeometry args={[radius, radius, height, 24, 1, true]} /></mesh>
      <mesh position={[at[0], at[1] + height / 2, at[2]]} material={beam} renderOrder={3}><cylinderGeometry args={[radius * 0.3, radius * 0.3, height, 12, 1, true]} /></mesh>
      {ring ? <mesh ref={ringRef} position={[at[0], at[1] + 0.12, at[2]]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[radius, radius * 1.3, 40]} /><meshBasicMaterial color={colour} transparent depthWrite={false} toneMapped={false} fog={false} /></mesh> : null}
      <sprite ref={sprite} position={[at[0], at[1] + 30, at[2]]} renderOrder={20}><spriteMaterial map={badge} transparent depthTest={false} depthWrite={false} fog={false} toneMapped={false} /></sprite>
    </group>
  );
}

/** Week badges floating high over every district (done = gold tick, locked = padlock in the Fog). */
export function DistrictBadges({ districts, skip }: { districts: TownProgress["districts"]; skip: number }) {
  const items = useMemo(() => DISTRICTS.map((d, i) => {
    const { state } = districts[i];
    return { i, state, tex: badgeTexture(`WEEKS ${d.weeks[0]}–${d.weeks[1]}`, state === "completed" ? "Restored!" : state === "locked" ? "In the Fog" : d.name, d.colour, state) };
  }), [districts]);
  useEffect(() => () => items.forEach((x) => x.tex.dispose()), [items]);
  const refs = useRef<(THREE.Sprite | null)[]>([]);
  useFrame(({ camera, clock }) => refs.current.forEach((sp, k) => {
    if (!sp) return;
    const d = camera.position.distanceTo(sp.position), w = THREE.MathUtils.clamp(d * 0.12, 7, 22);
    sp.scale.set(w, w * (300 / 512), 1);
    sp.position.y = 24 + w * 0.3 + Math.sin(clock.elapsedTime * 1.2 + k) * 0.4;
  }));
  return <>{items.map(({ i, tex }) => {
    if (i === skip) return null;
    const [bi, bj] = DISTRICTS[i].block;
    return <sprite key={i} ref={(sp) => { refs.current[i] = sp; }} position={[bi * P, 26, bj * P]} renderOrder={18}><spriteMaterial map={tex} transparent depthWrite={false} fog={false} toneMapped={false} /></sprite>;
  })}</>;
}

/** A soft gold glow rising from districts that are already restored. */
export function GoldAura({ at }: { at: V3 }) {
  const mat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: BEAM_VERTEX, fragmentShader: BEAM_FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uTime: { value: 0 }, uCol: { value: new THREE.Color("#ffc94a") }, uAlpha: { value: 0.2 } },
  }), []);
  useEffect(() => () => mat.dispose(), [mat]);
  useFrame(({ clock }) => { mat.uniforms.uTime.value = clock.elapsedTime * 0.6; });
  return <mesh position={[at[0], at[1] + 11, at[2]]} material={mat}><cylinderGeometry args={[9, 10.5, 22, 32, 1, true]} /></mesh>;
}

/** The big banner (and a padlock while locked) on a district gate. Rendered inside the gate's group. */
export function GateBanner({ i, state }: { i: number; state: GateLook }) {
  const d = DISTRICTS[i];
  const tex = useMemo(() => gateBannerTexture(`Weeks ${d.weeks[0]}–${d.weeks[1]}`, d.name, d.colour, state), [d, state]);
  useEffect(() => () => tex.dispose(), [tex]);
  return (
    <group>
      <mesh position={[0, 8.35, 1.02]}><planeGeometry args={[7.2, 2.1]} /><meshStandardMaterial map={tex} emissiveMap={tex} emissive="#ffffff" emissiveIntensity={state === "locked" ? 0.15 : 0.55} roughness={0.7} /></mesh>
      <mesh position={[0, 8.35, 0.96]}><boxGeometry args={[7.5, 2.35, 0.1]} /><meshStandardMaterial color="#3d2614" roughness={0.8} /></mesh>
      {state === "locked" ? (
        <group position={[0, 3.3, 0.62]}>
          <mesh position={[0, 0.85, 0]}><torusGeometry args={[0.55, 0.13, 8, 20, Math.PI]} /><meshStandardMaterial color="#9a8a6a" metalness={0.7} roughness={0.35} /></mesh>
          <mesh position={[-0.55, 0.62, 0]}><cylinderGeometry args={[0.13, 0.13, 0.5, 8]} /><meshStandardMaterial color="#9a8a6a" metalness={0.7} roughness={0.35} /></mesh>
          <mesh position={[0.55, 0.62, 0]}><cylinderGeometry args={[0.13, 0.13, 0.5, 8]} /><meshStandardMaterial color="#9a8a6a" metalness={0.7} roughness={0.35} /></mesh>
          <mesh><boxGeometry args={[1.5, 1.2, 0.45]} /><meshStandardMaterial color="#6d5a8e" metalness={0.5} roughness={0.4} /></mesh>
          <mesh position={[0, -0.05, 0.24]}><circleGeometry args={[0.14, 12]} /><meshBasicMaterial color="#1a1226" /></mesh>
        </group>
      ) : null}
    </group>
  );
}

/* ───────────── The town map (on a board at the entrance, and in the HUD) ───────────── */

export type MapFrame = { x: (wx: number) => number; y: (wz: number) => number; scale: number };
export function mapFrame(s: Spec, w: number, h: number, top = 0): MapFrame {
  const minX = (s.grid[0] - 0.62) * P, maxX = (s.grid[1] + 0.62) * P, minZ = (s.grid[2] - 0.62) * P, maxZ = Math.max(s.grid[3] + 0.62, 1.75) * P;
  const pad = 8, scale = Math.min((w - pad * 2) / (maxX - minX), (h - top - pad * 2) / (maxZ - minZ));
  const ox = (w - (maxX - minX) * scale) / 2, oy = top + (h - top - (maxZ - minZ) * scale) / 2;
  return { x: (wx) => ox + (wx - minX) * scale, y: (wz) => oy + (wz - minZ) * scale, scale };
}

/** Paints the whole town from above: blocks, river, districts with their weeks, the tower and the route. */
export function drawTownMap(g: CanvasRenderingContext2D, w: number, h: number, s: Spec, progress: TownProgress, opts: { title?: string; you?: boolean; route?: [number, number][] | null }) {
  const { victory } = progress;
  const top = opts.title ? h * 0.12 : 0, f = mapFrame(s, w, h, top), k = f.scale;
  g.fillStyle = "#f3e2bc"; g.beginPath(); g.roundRect(0, 0, w, h, Math.min(w, h) * 0.05); g.fill();
  if (opts.title) {
    g.fillStyle = "#3a2410"; g.font = `900 ${Math.round(top * 0.55)}px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(opts.title, w / 2, top * 0.58);
  }
  const [i0, i1, j0, j1] = s.grid;
  // Streets under the whole town, then the blocks on top.
  g.fillStyle = "#e2c896"; g.fillRect(f.x((i0 - 0.5) * P), f.y((j0 - 0.5) * P), (i1 - i0 + 1) * P * k, (Math.max(j1, 1) - j0 + 1.1) * P * k);
  const rect = (cx: number, cz: number, sz: number) => [f.x(cx - sz / 2), f.y(cz - sz / 2), sz * k, sz * k] as const;
  blocksOf(s).forEach(([i, j]) => {
    const kind = blockKind(i, j, s);
    if (kind === "district" || kind === "finale") return;
    const [x, y, ww, hh] = rect(i * P, j * P, B);
    g.fillStyle = kind === "green" || kind === "park" ? "#9cc96a" : kind === "square" ? "#efdcb2" : kind === "high" ? "#ead6a8" : "#c98f66";
    g.beginPath(); g.roundRect(x, y, ww, hh, 4 * k); g.fill();
    if (kind === "square") { g.fillStyle = "#5fb8d8"; g.beginPath(); g.arc(f.x(i * P), f.y(j * P), 4.5 * k, 0, Math.PI * 2); g.fill(); }
    if (kind === "terrace" || kind === "cottages" || kind === "civic") { g.fillStyle = "rgba(90,40,20,0.25)"; g.fillRect(x + ww * 0.15, y + hh * 0.15, ww * 0.7, hh * 0.7); }
  });
  // The river and its bridges.
  g.fillStyle = "#5aa8d6"; g.fillRect(f.x((i0 - 0.62) * P), f.y(RIVER_Z - RIVER_HALF), (i1 - i0 + 1.24) * P * k, RIVER_HALF * 2 * k);
  g.fillStyle = "#c9a576"; bridgeXs(s).forEach((bx) => g.fillRect(f.x(bx - (bx === 0 ? 4 : 3)), f.y(RIVER_Z - RIVER_HALF - 0.6), (bx === 0 ? 8 : 6) * k, (RIVER_HALF * 2 + 1.2) * k));
  // The Grand Clock Tower (in the Fog until the post-test is passed).
  {
    const [x, y, ww, hh] = rect(FINALE_AT[0], FINALE_AT[2], B);
    g.fillStyle = victory ? "#f5c542" : "#6b4a9a"; g.beginPath(); g.roundRect(x, y, ww, hh, 4 * k); g.fill();
    const cx = f.x(FINALE_AT[0]), cy = f.y(FINALE_AT[2]), r = 6 * k;
    g.fillStyle = victory ? "#3a2410" : "#f1e8ff"; g.beginPath(); g.moveTo(cx, cy - r * 1.4); g.lineTo(cx + r * 0.8, cy - r * 0.2); g.lineTo(cx - r * 0.8, cy - r * 0.2); g.closePath(); g.fill();
    g.fillRect(cx - r * 0.6, cy - r * 0.2, r * 1.2, r * 1.3);
    g.fillStyle = victory ? "#f5c542" : "#6b4a9a"; g.beginPath(); g.arc(cx, cy + r * 0.35, r * 0.35, 0, Math.PI * 2); g.fill();
    if (!s.trail) { g.fillStyle = victory ? "#3a2410" : "#ffffff"; g.font = `900 ${Math.max(9, Math.round(4.4 * k))}px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(victory ? "RESTORED" : "FINAL", cx, cy + r * 1.75); }
  }
  // The four districts with their weeks.
  if (!s.trail) DISTRICTS.forEach((d, i) => {
    const { state } = progress.districts[i], [bi, bj] = d.block, [x, y, ww, hh] = rect(bi * P, bj * P, B);
    g.save();
    if (state === "current") { g.shadowColor = d.colour; g.shadowBlur = 6 * k; }
    g.fillStyle = state === "completed" ? "#f5c542" : state === "current" ? d.colour : "#8d80ad";
    g.beginPath(); g.roundRect(x, y, ww, hh, 4 * k); g.fill(); g.restore();
    if (state === "current") { g.lineWidth = Math.max(2, 1.6 * k); g.strokeStyle = "#ffffff"; g.stroke(); }
    const cx = f.x(bi * P), cy = f.y(bj * P), fs = Math.max(10, Math.round(6.2 * k));
    g.fillStyle = state === "completed" ? "#3a2410" : "#ffffff"; g.font = `900 ${fs}px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(`${d.weeks[0]}–${d.weeks[1]}`, cx, cy - fs * 0.45);
    const ic = fs * 1.1;
    if (state === "locked") lockIcon(g, cx, cy + fs * 0.35, ic, "#efe8ff");
    else if (state === "completed") tickIcon(g, cx, cy + fs * 0.6, ic, "#2f7d32");
    else playIcon(g, cx, cy + fs * 0.6, ic, "#ffffff");
  });
  // Ground and Level 1: the eight stepping stones, numbered.
  if (s.trail) TRAIL.forEach(([x, , z], q) => {
    const done = progress.stones[q] === "done", now = progress.stones[q] === "current", r = Math.max(6, 2.2 * k);
    g.save(); if (now) { g.shadowColor = GOLD_TAPE; g.shadowBlur = 10; }
    g.fillStyle = done ? "#f5c542" : now ? "#ffffff" : "#8d80ad"; g.strokeStyle = now ? "#d97706" : "#3a2410"; g.lineWidth = now ? 3 : 1.5;
    g.beginPath(); g.arc(f.x(x), f.y(z), r, 0, Math.PI * 2); g.fill(); g.stroke(); g.restore();
    g.fillStyle = done || now ? "#3a2410" : "#ffffff"; g.font = `900 ${Math.round(r * 1.2)}px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(q + 1), f.x(x), f.y(z) + 1);
  });
  // The route, as a dashed gold tape with an arrowhead.
  if (opts.route && opts.route.length > 1) {
    const r = opts.route;
    g.save(); g.lineCap = "round"; g.lineJoin = "round";
    g.strokeStyle = "#3a2410"; g.lineWidth = Math.max(4, 2.6 * k); g.beginPath(); r.forEach(([x, z], q) => (q ? g.lineTo(f.x(x), f.y(z)) : g.moveTo(f.x(x), f.y(z)))); g.stroke();
    g.strokeStyle = GOLD_TAPE; g.lineWidth = Math.max(2.4, 1.6 * k); g.setLineDash([3 * k, 2 * k]); g.stroke(); g.setLineDash([]);
    const [ax, az] = r[r.length - 2], [bx, bz] = r[r.length - 1], ang = Math.atan2(f.y(bz) - f.y(az), f.x(bx) - f.x(ax)), hx = f.x(bx), hy = f.y(bz), a = Math.max(7, 4 * k);
    g.fillStyle = GOLD_TAPE; g.strokeStyle = "#3a2410"; g.lineWidth = 2;
    g.beginPath(); g.moveTo(hx + Math.cos(ang) * a, hy + Math.sin(ang) * a); g.lineTo(hx + Math.cos(ang + 2.4) * a, hy + Math.sin(ang + 2.4) * a); g.lineTo(hx + Math.cos(ang - 2.4) * a, hy + Math.sin(ang - 2.4) * a); g.closePath(); g.fill(); g.stroke();
    g.restore();
  }
  if (opts.you) {
    const cx = f.x(SPAWN[0]), cy = f.y(SPAWN[2]), r = Math.max(8, 4.2 * k);
    g.fillStyle = "#e8453c"; g.strokeStyle = "#ffffff"; g.lineWidth = 3; g.beginPath();
    for (let q = 0; q < 10; q++) { const a = (q / 10) * Math.PI * 2 - Math.PI / 2, rr = q % 2 ? r * 0.45 : r; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
    g.closePath(); g.fill(); g.stroke();
    g.fillStyle = "#3a2410"; g.font = `900 ${Math.max(11, Math.round(4 * k))}px ${FONT}`; g.textAlign = "left"; g.textBaseline = "middle"; g.fillText("YOU ARE HERE", cx + r + 4, cy);
  }
}

/** The painted town map on a little roofed board by the welcome arch. */
export function MapBoard({ s, progress, route, at, ry }: { s: Spec; progress: TownProgress; route: [number, number][] | null; at: V3; ry: number }) {
  const tex = useMemo(() => canvasTexture(768, 900, (g, w, h) => drawTownMap(g, w, h, s, progress, { title: "MEASURELANDS MAP", you: true, route })), [s, progress, route]);
  useEffect(() => () => tex.dispose(), [tex]);
  const W = 3.4, H = 4;
  return (
    <group position={at} rotation={[0, ry, 0]}>
      {[-1, 1].map((sx) => <mesh key={sx} position={[sx * (W / 2 + 0.12), (H + 1.4) / 2, -0.05]}><boxGeometry args={[0.22, H + 1.4, 0.22]} /><meshStandardMaterial color="#5a3a22" roughness={0.8} /></mesh>)}
      <mesh position={[0, 1.2 + H / 2, -0.08]}><boxGeometry args={[W + 0.3, H + 0.3, 0.12]} /><meshStandardMaterial color="#3d2614" roughness={0.8} /></mesh>
      <mesh position={[0, 1.2 + H / 2, 0]}><planeGeometry args={[W, H]} /><meshStandardMaterial map={tex} emissiveMap={tex} emissive="#ffffff" emissiveIntensity={0.28} roughness={0.8} /></mesh>
      <mesh position={[0, H + 1.65, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.5, 0.5, W + 0.9, 3]} /><meshStandardMaterial color="#8a3b2a" roughness={0.7} /></mesh>
    </group>
  );
}

/* ───────────── The Fog over the whole town, clearing district by district ───────────── */

const FOG_VERTEX = `attribute float aZone;attribute float aSeed;uniform float uClear[5];uniform float uTime;uniform float uSize;uniform float uScale;
varying float vA;varying float vSeed;
void main(){
 float c=uClear[int(aZone+.5)];
 vA=smoothstep(c,c+.15,aSeed*.96+.02);
 vec3 p=position;p.x+=sin(uTime*.12+aSeed*40.)*2.5;p.z+=cos(uTime*.1+aSeed*23.)*2.;p.y+=sin(uTime*.25+aSeed*31.)*.5;
 vec4 mv=modelViewMatrix*vec4(p,1.);float d=-mv.z;
 vA*=smoothstep(4.,16.,d);vSeed=aSeed;
 gl_PointSize=uSize*(.7+aSeed*.6)*uScale/max(d,.1);
 gl_Position=projectionMatrix*mv;
}`;
const FOG_FRAGMENT = `uniform vec3 uColA;uniform vec3 uColB;uniform float uOpacity;varying float vA;varying float vSeed;
void main(){float r=length(gl_PointCoord-.5)*2.;float a=pow(max(0.,1.-r),1.8);if(a*vA<.003)discard;gl_FragColor=vec4(mix(uColA,uColB,fract(vSeed*7.3)),a*vA*uOpacity);}`;

/** Which part of town a block belongs to: the nearest district (0–3), or the Grand Clock (4). */
function zoneOf(i: number, j: number) {
  if (j <= -4 || (j === -3 && i === 0)) return 4;
  let best = 0, bestD = Infinity;
  DISTRICTS.forEach((d, k) => { const dd = Math.hypot(i - d.block[0], (j - d.block[1]) * 1.1); if (dd < bestD - 1e-6) { bestD = dd; best = k; } });
  return best;
}

export function zoneClear(s: Spec, progress: TownProgress) {
  const done = progress.victory || (s.trail && progress.cleared >= WEEKS);
  return progress.districts.map((d) => (done ? 1 : d.progress)).concat(done ? 1 : 0);
}

export function WorldFog({ s, progress, night }: { s: Spec; progress: TownProgress; night: boolean }) {
  const { size, viewport } = useThree();
  const geo = useMemo(() => {
    const pos: number[] = [], zone: number[] = [], seed: number[] = [];
    let n = 0;
    const [i0, i1, j0, j1] = s.grid;
    for (let i = i0 - 1; i <= i1 + 1; i++) for (let j = j0 - 1; j <= Math.max(j1, 1) + 1; j++) {
      const z = zoneOf(Math.max(i0, Math.min(i1, i)), Math.max(j0, Math.min(j1, j))), outside = i < i0 || i > i1 || j < j0 || j > j1;
      const count = outside ? 34 : 70;
      for (let q = 0; q < count; q++, n++) {
        const tall = hash01(n, 811) > 0.86;
        pos.push((i + hash01(n, 812) - 0.5) * P, 0.4 + Math.pow(hash01(n, 813), 2.4) * (tall ? 22 : 9), (j + hash01(n, 814) - 0.5) * P);
        zone.push(z); seed.push(hash01(n, 815));
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("aZone", new THREE.Float32BufferAttribute(zone, 1)); g.setAttribute("aSeed", new THREE.Float32BufferAttribute(seed, 1));
    return g;
  }, [s]);
  const target = useMemo(() => zoneClear(s, progress), [s, progress]);
  const mat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: FOG_VERTEX, fragmentShader: FOG_FRAGMENT, transparent: true, depthWrite: false,
    uniforms: { uClear: { value: [0, 0, 0, 0, 0] }, uTime: { value: 0 }, uSize: { value: 15 }, uScale: { value: 400 }, uOpacity: { value: 0.34 },
      uColA: { value: new THREE.Color(night ? "#4c2a8a" : "#8a63d8") }, uColB: { value: new THREE.Color(night ? "#6d4bb0" : "#c9b4f2") } },
  }), [night]);
  const started = useRef(false);
  useEffect(() => () => geo.dispose(), [geo]);
  useEffect(() => () => mat.dispose(), [mat]);
  useFrame(({ clock }, delta) => {
    const u = mat.uniforms, c = u.uClear.value as number[];
    // Start at the right amount, then roll the Fog back smoothly when weeks change.
    target.forEach((t, k) => { c[k] = started.current ? THREE.MathUtils.damp(c[k], t, 1.2, delta) : t; });
    started.current = true;
    u.uTime.value = clock.elapsedTime; u.uScale.value = (size.height * viewport.dpr) / 2;
  });
  return <points geometry={geo} material={mat} frustumCulled={false} renderOrder={1} />;
}

/* ───────────── The Lost Tools Hunt ───────────── */

/** Runs inside the canvas: walking up to a lost tool picks it up. */
export function LostToolPickup({ playerRef, tools, found, onFind }: {
  playerRef: React.RefObject<{ x: number; z: number }>; tools: { at: V3 }[]; found: boolean[]; onFind: (i: number) => void;
}) {
  // Remembers pick-ups already reported, so one isn't reported twice before `found` catches up.
  const fired = useRef(new Set<number>());
  useEffect(() => { fired.current = new Set(found.flatMap((f, i) => (f ? [i] : []))); }, [found]);
  useFrame(() => {
    const { x, z } = playerRef.current;
    tools.forEach((t, i) => {
      if (fired.current.has(i) || Math.hypot(t.at[0] - x, t.at[2] - z) >= 2.8) return;
      fired.current.add(i);
      onFind(i);
    });
  });
  return null;
}
