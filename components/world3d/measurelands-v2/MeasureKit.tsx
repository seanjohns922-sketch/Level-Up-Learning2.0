"use client";
// The building kit for a from-scratch, fully 3D Measurelands. No panoramas:
// the sky, cobbles, timber-framed houses, water, flags, birds and floating instruments are all built
// here. Inspired by the painted level art: a storybook town of rulers, scales, hourglasses and clocks.
/* eslint-disable react-hooks/immutability */
import { useFrame } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { Bloom, Vignette } from "@react-three/postprocessing";
import { WorldPostEffects } from "@/components/world3d/WorldRendering";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { canvasTexture, hash01 } from "@/components/world3d/three-build-utils";
import { softDotTexture } from "@/components/world3d/VolcanicKit";

export type V3 = [number, number, number];
export const ML = {
  gold: "#e8b54a",
  brass: "#c9973f",
  plum: "#5b2a6e",
  parchment: "#f6e7c1",
  ink: "#2a1a0e",
  fog: "#8b5cf6",
  wood: "#7a4e2c",
  darkWood: "#3d2614",
  iron: "#2a2420",
  lamp: "#ffc46b",
} as const;

export const MEASURE_LEVELS = ["Prep", "Year 1", "Year 2", "Year 3", "Year 4", "Year 5", "Year 6"] as const;
export type MeasureLevel = (typeof MEASURE_LEVELS)[number];
export const levelLabel = (l: MeasureLevel) => (l === "Prep" ? "Ground" : `Level ${l.slice(5)}`);

/* ───────────── Per-level light and sky (from each level's painting) ───────────── */

export type Theme = {
  top: string; horizon: string; bottom: string; sun: V3; sunColour: string; cloud: string; cloudShade: string; clouds: number; rays: number; night: boolean;
  hemiSky: string; hemiGround: string; hemi: number; sunLight: string; sunI: number; ambient: number; fog: string; fogFar: number; glow: number; water: string; grass: string; exposure: number;
  /** Optional tints so each level arrives looking different: roof colour and wall colour. */
  roof?: string; walls?: string;
};
export const THEMES: Record<MeasureLevel, Theme> = {
  // Ground: a bright garden morning with pink candy-floss clouds.
  Prep: { top: "#4f97e0", horizon: "#ffd9b8", bottom: "#c7d7a0", sun: [0.1, 0.18, -1], sunColour: "#ffe2a8", cloud: "#ffe1e4", cloudShade: "#d99aae", clouds: 0.55, rays: 0.15, night: false, hemiSky: "#cfe6ff", hemiGround: "#7a8f4a", hemi: 1.05, sunLight: "#fff0d0", sunI: 2.3, ambient: 0.25, fog: "#e9d6c0", fogFar: 520, glow: 0.35, water: "#4fb8d8", grass: "#8fc25a", exposure: 1.05 },
  // Level 1: dusk over the hamlet, violet and peach.
  "Year 1": { top: "#38407e", horizon: "#ffad78", bottom: "#6b6a7a", sun: [-0.35, 0.06, -1], sunColour: "#ffb070", cloud: "#f6b6a4", cloudShade: "#6d5a8e", clouds: 0.5, rays: 0.2, night: false, hemiSky: "#b4a6e0", hemiGround: "#4b4a3a", hemi: 0.85, sunLight: "#ffb27a", sunI: 1.8, ambient: 0.22, fog: "#b48a9a", fogFar: 480, glow: 1.4, water: "#6a7fc0", grass: "#6f9a4c", exposure: 1.05 },
  // Level 2: a blazing sunburst behind the clock spire, autumn trees, mountains.
  "Year 2": { top: "#3d86d9", horizon: "#fff1c4", bottom: "#a6b98a", sun: [0, 0.2, -1], sunColour: "#fff0a8", cloud: "#ffffff", cloudShade: "#b8c6dc", clouds: 0.3, rays: 1, night: false, hemiSky: "#d6ebff", hemiGround: "#7d8a48", hemi: 1.1, sunLight: "#fff2c8", sunI: 2.4, ambient: 0.25, fog: "#e6e4c8", fogFar: 560, glow: 0.35, water: "#4aa6d6", grass: "#88b84e", exposure: 1.05 },
  // Level 3: golden hour over the timber-framed town.
  "Year 3": { top: "#5e9ed8", horizon: "#ffd890", bottom: "#b4ad80", sun: [0.45, 0.12, -1], sunColour: "#ffd27a", cloud: "#fff4e0", cloudShade: "#c9a88e", clouds: 0.35, rays: 0.55, night: false, hemiSky: "#d8e6f4", hemiGround: "#7a6e44", hemi: 1.0, sunLight: "#ffdc9c", sunI: 2.3, ambient: 0.25, fog: "#e8d4a8", fogFar: 560, glow: 0.6, water: "#4b9ec4", grass: "#86ad4e", exposure: 1.05 },
  // Level 4: a crisp autumn morning in the scholar town: blue sky, copper-green roofs, red and gold trees.
  "Year 4": { top: "#2f7fe0", horizon: "#d9ecff", bottom: "#b8c49a", sun: [-0.55, 0.3, -0.8], sunColour: "#fff6dc", cloud: "#ffffff", cloudShade: "#aebfd8", clouds: 0.45, rays: 0.35, night: false, hemiSky: "#d4e8ff", hemiGround: "#7a6a40", hemi: 1.1, sunLight: "#fff1d8", sunI: 2.4, ambient: 0.25, fog: "#d6e2ec", fogFar: 600, glow: 0.4, water: "#3f9ad8", grass: "#9cba52", exposure: 1.05, roof: "#9fe6cf", walls: "#fff0d0" },
  // Level 5: moonlit, starry, lanterns and blue rune light.
  "Year 5": { top: "#040c24", horizon: "#203a6e", bottom: "#0b1426", sun: [-0.4, 0.42, -1], sunColour: "#bcd6ff", cloud: "#5a6f9c", cloudShade: "#18223e", clouds: 0.3, rays: 0, night: true, hemiSky: "#5c78b8", hemiGround: "#141a28", hemi: 0.75, sunLight: "#9fbcff", sunI: 0.9, ambient: 0.18, fog: "#1b2a4c", fogFar: 460, glow: 2.2, water: "#2c4f8a", grass: "#3e5a3a", exposure: 1.15 },
  // Level 6: a magenta sunset over the white-marble Academy of Proportion with royal-blue roofs.
  "Year 6": { top: "#3a2c78", horizon: "#ff8f6a", bottom: "#7a5a78", sun: [0, 0.07, -1], sunColour: "#ffb47a", cloud: "#ffc0a8", cloudShade: "#6a4a8a", clouds: 0.6, rays: 1, night: false, hemiSky: "#e8c8d8", hemiGround: "#5a4a5c", hemi: 0.95, sunLight: "#ffc49a", sunI: 2.1, ambient: 0.25, fog: "#d89a98", fogFar: 640, glow: 1.1, water: "#6a8ac8", grass: "#7c9a4e", exposure: 1.05, roof: "#a3b2ff", walls: "#f4f1ff" },
};

/** Soft reflections for the brass and glass (lighting only, never drawn as a background). */
export function MeasureReflections({ night }: { night: boolean }) {
  return (
    <Environment resolution={128} frames={1} background={false} environmentIntensity={night ? 0.3 : 0.5}>
      <color attach="background" args={[night ? "#0b1430" : "#d8c8a8"]} />
      <Lightformer intensity={night ? 0.8 : 2} color={night ? "#7fa8ff" : "#ffe2a8"} position={[0, 14, -20]} scale={[30, 8, 1]} />
      <Lightformer intensity={1} color="#ffcf7a" position={[-20, 6, 10]} scale={[12, 12, 1]} />
    </Environment>
  );
}

/** The glow on lanterns and beacons, and a gentle vignette. */
export function MeasureGlow({ night }: { night: boolean }) {
  return (
    <WorldPostEffects>
      <Bloom intensity={night ? 1 : 0.6} luminanceThreshold={night ? 0.55 : 0.85} luminanceSmoothing={0.3} mipmapBlur radius={0.7} levels={6} />
      <Vignette eskil={false} offset={0.25} darkness={0.5} />
    </WorldPostEffects>
  );
}

/* ───────────── Sky: gradient, sun or moon, sun rays, painted clouds, stars (shader) ───────────── */

const SKY_VERTEX = `varying vec3 vDir;void main(){vDir=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const SKY_FRAGMENT = `uniform float uTime;uniform float uFog;uniform float uClouds;uniform float uRays;uniform float uNight;
uniform vec3 uTop;uniform vec3 uHorizon;uniform vec3 uBottom;uniform vec3 uSunDir;uniform vec3 uSunCol;uniform vec3 uCloud;uniform vec3 uCloudShade;uniform vec3 uFogTint;varying vec3 vDir;
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float nz(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*nz(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
void main(){
 vec3 d=normalize(vDir);float y=d.y;vec3 s=normalize(uSunDir);
 vec3 c=mix(uHorizon,uTop,pow(smoothstep(-.02,.75,y),.75));
 c=mix(uBottom,c,smoothstep(-.18,.0,y));
 float sd=max(dot(d,s),0.);
 c+=uSunCol*(pow(sd,6.)*.28+pow(sd,48.)*.5)*(1.-uNight*.6);
 vec3 t1=normalize(cross(s,vec3(0.,1.,0.)));vec3 t2=cross(t1,s);
 float a=atan(dot(d,t2),dot(d,t1));
 float ray=smoothstep(.35,1.,sin(a*13.+sin(a*4.)*1.6))*pow(sd,5.)*smoothstep(-.05,.1,y);
 c+=uSunCol*ray*uRays*.45;
 if(uNight>.5){
  float st=h3(floor(d*380.));c+=vec3(step(.9965,st))*smoothstep(.02,.3,y)*(.55+.45*sin(uTime*2.3+st*80.));
  float st2=h3(floor(d*160.)+3.);c+=vec3(.7,.8,1.)*step(.9985,st2)*smoothstep(.05,.4,y);
  float moon=smoothstep(.99935,.9996,sd);float crater=fbm(d.xy*260.)*.25;
  c=mix(c,vec3(1.,.97,.88)-crater,moon);c+=vec3(.55,.7,1.)*pow(sd,40.)*.35;
 } else {
  c+=uSunCol*smoothstep(.9986,.9993,sd)*1.6;
 }
 if(y>0.){
  vec2 uv=d.xz/(y+.1)*.55+vec2(uTime*.006,uTime*.002);
  float n=fbm(uv*1.1);float th=1.-uClouds*.72;
  float cov=smoothstep(th,th+.2,n)*smoothstep(0.,.16,y);
  float lit=smoothstep(.25,.85,fbm(uv*1.1+s.xz*.25)+pow(sd,3.)*.5);
  vec3 cc=mix(uCloudShade,uCloud,lit)+uSunCol*pow(sd,3.)*.35*(1.-uNight);
  c=mix(c,cc,cov*.92);
 }
 c=mix(c,uFogTint,uFog*.32*smoothstep(-.1,.7,1.-y));
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`;

export function MeasureSky({ theme, fog }: { theme: Theme; fog: number }) {
  const uniforms = useMemo(() => ({
    uTime: { value: 0 }, uFog: { value: fog }, uClouds: { value: theme.clouds }, uRays: { value: theme.rays }, uNight: { value: theme.night ? 1 : 0 },
    uTop: { value: new THREE.Color(theme.top) }, uHorizon: { value: new THREE.Color(theme.horizon) }, uBottom: { value: new THREE.Color(theme.bottom) },
    uSunDir: { value: new THREE.Vector3(...theme.sun).normalize() }, uSunCol: { value: new THREE.Color(theme.sunColour) },
    uCloud: { value: new THREE.Color(theme.cloud) }, uCloudShade: { value: new THREE.Color(theme.cloudShade) }, uFogTint: { value: new THREE.Color("#6b3fb0") },
  }), [theme]); // eslint-disable-line react-hooks/exhaustive-deps
  useFrame((_, delta) => {
    uniforms.uTime.value += delta;
    uniforms.uFog.value = THREE.MathUtils.damp(uniforms.uFog.value, fog, 2, delta);
  });
  return <mesh scale={1400} renderOrder={-10} frustumCulled={false}><sphereGeometry args={[1, 48, 24]} /><shaderMaterial uniforms={uniforms} vertexShader={SKY_VERTEX} fragmentShader={SKY_FRAGMENT} side={THREE.BackSide} depthWrite={false} fog={false} /></mesh>;
}

/** Sun (or moon) light, sky fill and a distance haze that turns Fog-purple while the town is lost. */
export function MeasureLights({ theme, cleared }: { theme: Theme; cleared: number }) {
  const shown = useRef(cleared);
  const base = useMemo(() => new THREE.Color(theme.fog), [theme]);
  const purple = useMemo(() => new THREE.Color(theme.night ? "#2a1650" : "#9a7cc8"), [theme]);
  useFrame(({ scene }, delta) => {
    shown.current = THREE.MathUtils.damp(shown.current, cleared, 2, delta);
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.color.copy(purple).lerp(base, 0.55 + shown.current * 0.45);
      scene.fog.near = 110 + shown.current * 80;
      scene.fog.far = theme.fogFar * (0.85 + shown.current * 0.25);
    }
  });
  const sun = new THREE.Vector3(...theme.sun).normalize().multiplyScalar(200);
  return (
    <>
      <fog attach="fog" args={[theme.fog, 80, theme.fogFar]} />
      <hemisphereLight args={[theme.hemiSky, theme.hemiGround, theme.hemi]} />
      <ambientLight intensity={theme.ambient} />
      <directionalLight position={[sun.x + 30, Math.max(40, sun.y + 60), sun.z * -0.4 + 60]} intensity={theme.sunI} color={theme.sunLight} />
      <directionalLight position={[-sun.x - 40, 50, -sun.z]} intensity={theme.sunI * 0.28} color={theme.hemiSky} />
    </>
  );
}

/* ───────────── Painted textures (canvas, no image files) ───────────── */

type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;
const rnd = (i: number, s: number) => hash01(i, s);
const shade = (hex: string, k: number) => { const c = new THREE.Color(hex); c.multiplyScalar(k); return `#${c.getHexString()}`; };
function tex(w: number, h: number, draw: Draw, aniso = 8) {
  const t = canvasTexture(w, h, draw, { repeat: [1, 1], anisotropy: aniso });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function drawWindowBay(g: CanvasRenderingContext2D, x0: number, y0: number, s: number, lit: boolean, stone: boolean, glowOnly: boolean, seed: number) {
  const wx = x0 + s * 0.3, ww = s * 0.4, wy = y0 + s * 0.2, wh = s * 0.46;
  if (glowOnly) {
    if (lit) {
      const grad = g.createLinearGradient(0, wy, 0, wy + wh);
      grad.addColorStop(0, "#ffcf7a"); grad.addColorStop(1, "#ff9a3a");
      g.fillStyle = grad; g.fillRect(wx + 6, wy + 6, ww - 12, wh - 12);
      g.fillStyle = "#000"; g.fillRect(wx + ww / 2 - 3, wy, 6, wh); g.fillRect(wx, wy + wh * 0.45, ww, 6);
    }
    return;
  }
  if (!stone) {
    // Timber frame: posts, rails and braces.
    g.fillStyle = "#4a2e1a";
    g.fillRect(x0, y0, 14, s); g.fillRect(x0 + s - 14, y0, 14, s);
    g.fillRect(x0, y0, s, 16); g.fillRect(x0, y0 + s - 18, s, 18);
    g.fillRect(x0, wy + wh + 14, s, 10);
    g.lineWidth = 11; g.strokeStyle = "#4a2e1a"; g.beginPath();
    g.moveTo(x0 + 8, y0 + s - 18); g.lineTo(wx - 2, wy + wh + 14);
    g.moveTo(x0 + s - 8, y0 + s - 18); g.lineTo(wx + ww + 2, wy + wh + 14);
    if (seed % 2) { g.moveTo(x0 + 8, y0 + 16); g.lineTo(wx - 4, wy + 10); g.moveTo(x0 + s - 8, y0 + 16); g.lineTo(wx + ww + 4, wy + 10); }
    g.stroke();
    // Shutters.
    const sc = ["#3f6e4a", "#2f5a7a", "#7a3b32", "#5a4a7a"][seed % 4];
    g.fillStyle = sc; g.fillRect(wx - 22, wy + 2, 18, wh - 4); g.fillRect(wx + ww + 4, wy + 2, 18, wh - 4);
    g.fillStyle = "#00000033"; for (let k = 0; k < 5; k++) { g.fillRect(wx - 22, wy + 8 + k * (wh / 5), 18, 3); g.fillRect(wx + ww + 4, wy + 8 + k * (wh / 5), 18, 3); }
  } else {
    g.fillStyle = "#e6d9bc"; g.beginPath(); g.moveTo(wx - 10, wy + wh + 8); g.lineTo(wx - 10, wy + ww / 2); g.arc(wx + ww / 2, wy + ww / 2, ww / 2 + 10, Math.PI, 0); g.lineTo(wx + ww + 10, wy + wh + 8); g.fill();
  }
  // Frame, glass, mullions and sill.
  g.fillStyle = "#3a2414";
  if (stone) { g.beginPath(); g.moveTo(wx, wy + wh); g.lineTo(wx, wy + ww / 2); g.arc(wx + ww / 2, wy + ww / 2, ww / 2, Math.PI, 0); g.lineTo(wx + ww, wy + wh); g.fill(); } else g.fillRect(wx, wy, ww, wh);
  const grad = g.createLinearGradient(0, wy, 0, wy + wh);
  if (lit) { grad.addColorStop(0, "#ffd88a"); grad.addColorStop(1, "#e88a34"); } else { grad.addColorStop(0, "#8fb0c8"); grad.addColorStop(1, "#2c3e52"); }
  g.fillStyle = grad;
  if (stone) { g.beginPath(); g.moveTo(wx + 6, wy + wh - 6); g.lineTo(wx + 6, wy + ww / 2); g.arc(wx + ww / 2, wy + ww / 2, ww / 2 - 6, Math.PI, 0); g.lineTo(wx + ww - 6, wy + wh - 6); g.fill(); } else g.fillRect(wx + 6, wy + 6, ww - 12, wh - 12);
  if (!lit) { g.fillStyle = "#ffffff55"; g.beginPath(); g.moveTo(wx + 10, wy + wh * 0.5); g.lineTo(wx + ww * 0.45, wy + 10); g.lineTo(wx + ww * 0.6, wy + 10); g.lineTo(wx + 10, wy + wh * 0.7); g.fill(); }
  g.fillStyle = "#3a2414"; g.fillRect(wx + ww / 2 - 3, wy, 6, wh); g.fillRect(wx, wy + wh * 0.45, ww, 6);
  g.fillStyle = stone ? "#d8c9a6" : "#5a3a22"; g.fillRect(wx - 8, wy + wh, ww + 16, 10);
}

const TEX = new Map<string, THREE.Texture>();
function cached(key: string, make: () => THREE.Texture) { let t = TEX.get(key); if (!t) { t = make(); TEX.set(key, t); } return t; }

/** A 4×4 sheet of wall bays (one bay = one window, one storey). Lit windows are scattered by hash. */
export function wallTextures(stone: boolean) {
  const S = 256, N = 4;
  const litAt = (c: number, r: number) => rnd(r * 7 + c, stone ? 41 : 17) > 0.45;
  const base = cached(`wall-${stone}`, () => tex(S * N, S * N, (g, w, h) => {
    if (stone) {
      g.fillStyle = "#cdbb98"; g.fillRect(0, 0, w, h);
      const rowH = 32;
      for (let y = 0; y < h; y += rowH) {
        let x = -((y / rowH) % 2) * 30;
        while (x < w) { const bw = 52 + rnd(x + y * 3, 3) * 50; const v = 0.86 + rnd(x * 3 + y, 4) * 0.22; g.fillStyle = shade("#d4c29e", v); g.fillRect(x + 2, y + 2, bw - 4, rowH - 4); g.fillStyle = "#ffffff18"; g.fillRect(x + 2, y + 2, bw - 4, 4); x += bw; }
      }
    } else {
      g.fillStyle = "#f6efe0"; g.fillRect(0, 0, w, h);
      for (let k = 0; k < 2600; k++) { g.fillStyle = rnd(k, 5) > 0.5 ? "#e8dcc4" : "#fffaf0"; g.fillRect(rnd(k, 6) * w, rnd(k, 7) * h, 3 + rnd(k, 8) * 6, 2 + rnd(k, 9) * 4); }
    }
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) drawWindowBay(g, c * S, h - (r + 1) * S, S, litAt(c, r), stone, false, r * 4 + c);
  }));
  const glow = cached(`wallglow-${stone}`, () => tex(S * N, S * N, (g, w, h) => {
    g.fillStyle = "#000"; g.fillRect(0, 0, w, h);
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) drawWindowBay(g, c * S, h - (r + 1) * S, S, litAt(c, r), stone, true, r * 4 + c);
  }));
  return { base, glow };
}

export const ashlarTexture = () => cached("ashlar", () => tex(512, 512, (g, w, h) => {
  g.fillStyle = "#9c8a6e"; g.fillRect(0, 0, w, h);
  const rowH = 64;
  for (let y = 0; y < h; y += rowH) {
    let x = (y / rowH) % 2 ? -50 : 0;
    while (x < w) { const bw = 90 + rnd(x + y, 11) * 70; const v = 0.84 + rnd(x * 7 + y, 12) * 0.26; g.fillStyle = shade("#cbb894", v); g.fillRect(x + 3, y + 3, bw - 6, rowH - 6); g.fillStyle = "#ffffff1c"; g.fillRect(x + 3, y + 3, bw - 6, 6); g.fillStyle = "#0000001c"; g.fillRect(x + 3, y + rowH - 9, bw - 6, 6); x += bw; }
  }
}));

export const cobbleTexture = () => cached("cobble", () => tex(512, 512, (g, w, h) => {
  g.fillStyle = "#5d5244"; g.fillRect(0, 0, w, h);
  const n = 12;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const i = r * n + c, cx = (c + 0.5 + (r % 2) * 0.5) * (w / n) + (rnd(i, 21) - 0.5) * 8, cy = (r + 0.5) * (h / n) + (rnd(i, 22) - 0.5) * 6;
    const rw = (w / n) * (0.42 + rnd(i, 23) * 0.08), rh = (h / n) * (0.38 + rnd(i, 24) * 0.08);
    const base = ["#b8a684", "#a8977a", "#c4b292", "#9e9080", "#b0a08a", "#c9b07c"][Math.floor(rnd(i, 25) * 6)];
    for (const ox of [0, -w, w]) for (const oy of [0, -h, h]) {
      const grad = g.createRadialGradient(cx + ox - rw * 0.3, cy + oy - rh * 0.4, 1, cx + ox, cy + oy, rw * 1.2);
      grad.addColorStop(0, shade(base, 1.18)); grad.addColorStop(0.7, base); grad.addColorStop(1, shade(base, 0.7));
      g.fillStyle = grad; g.beginPath(); g.ellipse(cx + ox, cy + oy, rw, rh, rnd(i, 26) * 0.4, 0, Math.PI * 2); g.fill();
    }
  }
}));

export const flagstoneTexture = () => cached("flag", () => tex(512, 512, (g, w, h) => {
  g.fillStyle = "#8f8270"; g.fillRect(0, 0, w, h);
  const rows = [0, 110, 230, 350, 512];
  for (let r = 0; r < 4; r++) {
    let x = rnd(r, 31) * -80;
    while (x < w) {
      const bw = 100 + rnd(x + r * 99, 32) * 90, v = 0.88 + rnd(x + r * 7, 33) * 0.2;
      g.fillStyle = shade("#ddd0b4", v); g.fillRect(x + 4, rows[r] + 4, bw - 8, rows[r + 1] - rows[r] - 8);
      for (let k = 0; k < 30; k++) { g.fillStyle = rnd(k + x, 34) > 0.5 ? "#ffffff14" : "#0000000f"; g.fillRect(x + 4 + rnd(k + x, 35) * (bw - 12), rows[r] + 4 + rnd(k * 3 + x, 36) * (rows[r + 1] - rows[r] - 12), 6, 4); }
      x += bw;
    }
  }
}));

function roofTex(key: string, colour: string) {
  return cached(key, () => tex(512, 512, (g, w, h) => {
    g.fillStyle = shade(colour, 0.55); g.fillRect(0, 0, w, h);
    const rowH = 48;
    for (let y = 0; y < h; y += rowH) {
      let x = (y / rowH) % 2 ? -24 : 0;
      while (x < w) {
        const v = 0.8 + rnd(x + y * 5, 41) * 0.35;
        g.fillStyle = shade(colour, v); g.beginPath(); g.roundRect(x + 2, y + 2, 46, rowH + 6, [0, 0, 10, 10]); g.fill();
        g.fillStyle = "#ffffff16"; g.fillRect(x + 4, y + 4, 42, 5);
        x += 48;
      }
      g.fillStyle = "#00000040"; g.fillRect(0, y + rowH - 3, w, 4);
    }
  }));
}
export const slateTexture = () => roofTex("slate", "#5b6478");
export const clayTexture = () => roofTex("clay", "#9a5038");

export const woodTexture = () => cached("wood", () => tex(256, 256, (g, w, h) => {
  g.fillStyle = "#7a5030"; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 32) {
    g.fillStyle = shade("#8a5a34", 0.85 + rnd(x, 51) * 0.3); g.fillRect(x + 1, 0, 30, h);
    for (let k = 0; k < 14; k++) { g.strokeStyle = "#00000022"; g.lineWidth = 1.5; g.beginPath(); const yy = rnd(x * 3 + k, 52) * h; g.moveTo(x + 3, yy); g.bezierCurveTo(x + 12, yy + 6, x + 20, yy - 6, x + 29, yy + 2); g.stroke(); }
    g.fillStyle = "#00000044"; g.fillRect(x, 0, 2, h);
  }
}));

export const grassTexture = () => cached("grass", () => tex(512, 512, (g, w, h) => {
  g.fillStyle = "#8fbf5a"; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 120; k++) { const grad = g.createRadialGradient(rnd(k, 61) * w, rnd(k, 62) * h, 1, rnd(k, 61) * w, rnd(k, 62) * h, 30 + rnd(k, 63) * 50); grad.addColorStop(0, rnd(k, 64) > 0.5 ? "#a6d070aa" : "#6e9e4488"); grad.addColorStop(1, "#8fbf5a00"); g.fillStyle = grad; g.fillRect(0, 0, w, h); }
  for (let k = 0; k < 5000; k++) { const x = rnd(k, 65) * w, y = rnd(k, 66) * h; g.strokeStyle = ["#6f9c40", "#a8d46c", "#7fae4a", "#c2e08a"][k % 4]; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd(k, 67) - 0.5) * 4, y - 4 - rnd(k, 68) * 6); g.stroke(); }
  for (let k = 0; k < 80; k++) { g.fillStyle = ["#ffffff", "#ffe36a", "#f7a8c8"][k % 3]; g.beginPath(); g.arc(rnd(k, 69) * w, rnd(k, 70) * h, 1.6, 0, Math.PI * 2); g.fill(); }
}));

export const hedgeTexture = () => cached("hedge", () => tex(256, 256, (g, w, h) => {
  g.fillStyle = "#3e6b2e"; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 900; k++) { g.fillStyle = ["#4f8a3a", "#2f5824", "#62a046", "#457a33"][k % 4]; g.beginPath(); g.ellipse(rnd(k, 71) * w, rnd(k, 72) * h, 4 + rnd(k, 73) * 5, 2.5 + rnd(k, 74) * 3, rnd(k, 75) * 3, 0, Math.PI * 2); g.fill(); }
}));

export const stripeTexture = (a: string, b: string) => cached(`stripe-${a}-${b}`, () => tex(128, 128, (g, w, h) => {
  for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? b : a; g.fillRect((k * w) / 8, 0, w / 8, h); }
  g.fillStyle = "#00000018"; g.fillRect(0, h * 0.85, w, h * 0.15);
}));

export const waterTexture = () => cached("water", () => tex(512, 512, (g, w, h) => {
  g.fillStyle = "#7f9fb0"; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 340; k++) { const x = rnd(k, 81) * w, y = rnd(k, 82) * h, l = 12 + rnd(k, 83) * 40; g.strokeStyle = rnd(k, 84) > 0.6 ? "#ffffffaa" : "#c8e4f088"; g.lineWidth = 1.5 + rnd(k, 85) * 1.5; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 3, x + l, y); g.stroke(); }
}, 4));

/** Ring of glowing measurement runes for the plazas (cm, kg, mL, h...). */
export const runeRingTexture = () => cached("runes", () => tex(1024, 1024, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  g.strokeStyle = "#ffffff"; g.fillStyle = "#ffffff"; g.shadowColor = "#ffffff"; g.shadowBlur = 10; g.lineWidth = 6;
  const c = w / 2;
  [480, 400, 250, 120].forEach((r) => { g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.stroke(); });
  const units = ["cm", "m", "km", "g", "kg", "mL", "L", "s", "min", "h", "m²", "°"];
  g.font = "900 46px ui-rounded, system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  units.forEach((u, k) => { const a = (k / units.length) * Math.PI * 2; g.save(); g.translate(c + Math.sin(a) * 440, c - Math.cos(a) * 440); g.rotate(a); g.fillText(u, 0, 0); g.restore(); });
  for (let k = 0; k < 60; k++) { const a = (k / 60) * Math.PI * 2, l = k % 5 ? 18 : 40; g.beginPath(); g.moveTo(c + Math.sin(a) * 400, c - Math.cos(a) * 400); g.lineTo(c + Math.sin(a) * (400 - l), c - Math.cos(a) * (400 - l)); g.stroke(); }
  for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; g.beginPath(); g.moveTo(c + Math.sin(a) * 250, c - Math.cos(a) * 250); g.lineTo(c + Math.sin(a + Math.PI * (2 / 3)) * 250, c - Math.cos(a + Math.PI * (2 / 3)) * 250); g.stroke(); }
}));

/* ───────────── Geometry helpers ───────────── */

/** Box-maps UVs in world metres (after the geometry is placed), so stone and cobbles line up across merged pieces. */
export function worldUV(geo: THREE.BufferGeometry, s: number) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    if (ay >= ax && ay >= az) uv.setXY(i, p.getX(i) / s, -p.getZ(i) / s);
    else if (ax >= az) uv.setXY(i, p.getZ(i) / s, p.getY(i) / s);
    else uv.setXY(i, p.getX(i) / s, p.getY(i) / s);
  }
  uv.needsUpdate = true;
  return geo;
}

export function box(w: number, h: number, d: number, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx) g.rotateX(rx);
  if (rz) g.rotateZ(rz);
  if (ry) g.rotateY(ry);
  return g.translate(x, y, z);
}
export function cyl(rt: number, rb: number, h: number, x: number, y: number, z: number, seg = 10) {
  return new THREE.CylinderGeometry(rt, rb, h, seg).translate(x, y, z);
}

/** Collects geometry per material key and merges each bucket once. */
export class Baker {
  private lists = new Map<string, THREE.BufferGeometry[]>();
  add(key: string, geo: THREE.BufferGeometry, m?: THREE.Matrix4) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    if (m) g = g.applyMatrix4(m);
    for (const name of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(name)) g.deleteAttribute(name);
    if (!g.attributes.uv) g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!this.lists.has(key)) this.lists.set(key, []);
    this.lists.get(key)!.push(g);
  }
  /** Adds with world-metre UVs. */
  addW(key: string, geo: THREE.BufferGeometry, s: number, m?: THREE.Matrix4) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    if (m) g = g.applyMatrix4(m);
    this.add(key, worldUV(g, s));
  }
  build() {
    const out = new Map<string, THREE.BufferGeometry>();
    this.lists.forEach((list, k) => { const m = mergeGeometries(list, false); list.forEach((g) => g.dispose()); if (m) out.set(k, m); });
    this.lists.clear();
    return out;
  }
}

/* ───────────── Moving water ───────────── */

export function WaterSurface({ geometry, colour, speed = 0.03, night = false }: { geometry: THREE.BufferGeometry; colour: string; speed?: number; night?: boolean }) {
  const map = useMemo(() => { const t = waterTexture().clone(); t.needsUpdate = true; return t; }, []);
  useEffect(() => () => map.dispose(), [map]);
  useFrame((_, d) => { map.offset.x += d * speed; map.offset.y += d * speed * 0.3; });
  return <mesh geometry={geometry}><meshStandardMaterial map={map} color={colour} roughness={0.12} metalness={0.35} emissive={colour} emissiveIntensity={night ? 0.25 : 0.12} transparent opacity={0.92} /></mesh>;
}

/* ───────────── Waving cloth (banners, flags, bunting) ───────────── */

/** A shared time uniform for wind-blown cloth. */
const WIND = { value: 0 };
export function useWindMaterial() {
  const mat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 });
    m.userData.wind = true;
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uWind = WIND;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nattribute float aSwing;uniform float uWind;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nfloat ph=position.x*.35+position.z*.35;transformed+=normal*sin(uWind*3.2+ph+aSwing*3.)*aSwing*.32;transformed.y-=aSwing*aSwing*.05*sin(uWind*2.+ph);");
    };
    return m;
  }, []);
  useEffect(() => () => mat.dispose(), [mat]);
  useFrame((_, d) => { WIND.value += d; });
  return mat;
}

/** Builds cloth geometry: each piece is a subdivided quad (or pennant) with colour and a swing weight (0 = pinned). */
export class ClothBuilder {
  private pos: number[] = []; private col: number[] = []; private swing: number[] = []; private nrm: number[] = [];
  /** A vertical banner hanging from (x, top, z), facing `ry`. */
  banner(x: number, top: number, z: number, w: number, h: number, ry: number, colour: string, trim = "#f6d27a") {
    const c = new THREE.Color(colour), t = new THREE.Color(trim), m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, top, z), nv = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry);
    const sx = 3, sy = 6;
    const pt = (i: number, j: number) => { const u = i / sx, v = j / sy; let yy = -v * h; if (j === sy) yy -= Math.abs(u - 0.5) < 0.01 ? -h * 0.15 : 0; return new THREE.Vector3((u - 0.5) * w, yy, 0).applyMatrix4(m); };
    for (let i = 0; i < sx; i++) for (let j = 0; j < sy; j++) {
      const q = [pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)], sv = [j / sy, j / sy, (j + 1) / sy, (j + 1) / sy];
      const cc = j === 0 || j === sy - 1 ? t : c;
      [[0, 1, 2], [0, 2, 3]].forEach((tri) => tri.forEach((k) => { this.pos.push(q[k].x, q[k].y, q[k].z); this.col.push(cc.r, cc.g, cc.b); this.swing.push(sv[k]); this.nrm.push(nv.x, nv.y, nv.z); }));
    }
  }
  /** A flag on a pole, pinned along its left edge. */
  flag(x: number, y: number, z: number, w: number, h: number, ry: number, colour: string) {
    const c = new THREE.Color(colour), m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), nv = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry);
    const sx = 6;
    for (let i = 0; i < sx; i++) {
      const u0 = i / sx, u1 = (i + 1) / sx, taper = (u: number) => h * (1 - u * 0.35);
      const q = [new THREE.Vector3(u0 * w, -taper(u0) / 2, 0), new THREE.Vector3(u1 * w, -taper(u1) / 2, 0), new THREE.Vector3(u1 * w, taper(u1) / 2, 0), new THREE.Vector3(u0 * w, taper(u0) / 2, 0)].map((v) => v.applyMatrix4(m));
      const sv = [u0, u1, u1, u0];
      [[0, 1, 2], [0, 2, 3]].forEach((tri) => tri.forEach((k) => { this.pos.push(q[k].x, q[k].y, q[k].z); this.col.push(c.r, c.g, c.b); this.swing.push(sv[k]); this.nrm.push(nv.x, nv.y, nv.z); }));
    }
  }
  /** A string of pennants between two points, sagging. */
  bunting(a: V3, b: V3, colours: string[], sag = 1.2) {
    const n = Math.max(3, Math.floor(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.9));
    const dir = new THREE.Vector3(b[0] - a[0], 0, b[2] - a[2]).normalize(), nv = new THREE.Vector3(-dir.z, 0, dir.x);
    for (let k = 0; k < n; k++) {
      const t0 = k / n, t1 = (k + 0.7) / n;
      const at = (t: number) => new THREE.Vector3(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t);
      const p0 = at(t0), p1 = at(t1), tip = p0.clone().lerp(p1, 0.5).add(new THREE.Vector3(0, -0.55, 0));
      const c = new THREE.Color(colours[k % colours.length]);
      [p0, p1, tip].forEach((p, i) => { this.pos.push(p.x, p.y, p.z); this.col.push(c.r, c.g, c.b); this.swing.push(i === 2 ? 0.7 : 0.05); this.nrm.push(nv.x, nv.y, nv.z); });
    }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute("aSwing", new THREE.Float32BufferAttribute(this.swing, 1));
    return g;
  }
}

/* ───────────── Life: birds, drifting motes / fireflies, chimney smoke ───────────── */

export function Birds({ count = 10, centre = [0, 0, -40], radius = 70, height = 34 }: { count?: number; centre?: V3; radius?: number; height?: number }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const birds = useMemo(() => Array.from({ length: count }, (_, i) => ({ r: radius * (0.45 + rnd(i, 91) * 0.7), y: height + rnd(i, 92) * 14, s: (0.12 + rnd(i, 93) * 0.08) * (i % 3 ? 1 : -1), p: rnd(i, 94) * 6.28, f: 7 + rnd(i, 95) * 4 })), [count, radius, height]);
  const wingGeo = useMemo(() => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, -0.25, 0, 0, 0.3, 1.3, 0.1, 0], 3)); g.computeVertexNormals(); return g; }, []);
  useEffect(() => () => wingGeo.dispose(), [wingGeo]);
  const tmp = useMemo(() => ({ body: new THREE.Object3D(), wing: new THREE.Matrix4(), out: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), one: new THREE.Vector3(1, 1, 1), flip: new THREE.Vector3(-1, 1, 1), zero: new THREE.Vector3() }), []);
  // Every wing of every bird is one instance of a single mesh: one draw call for the whole flock.
  useFrame(({ clock }) => {
    const m = mesh.current; if (!m) return;
    birds.forEach((b, i) => {
      const a = clock.elapsedTime * b.s + b.p, body = tmp.body;
      body.position.set(centre[0] + Math.sin(a) * b.r, b.y + Math.sin(clock.elapsedTime * 0.7 + i) * 2, centre[2] - Math.cos(a) * b.r);
      body.rotation.set(0, -a + (b.s > 0 ? 0 : Math.PI), 0); body.scale.setScalar(0.8); body.updateMatrix();
      const flap = Math.sin(clock.elapsedTime * b.f + i) * 0.7;
      [1, -1].forEach((side, k) => {
        tmp.wing.compose(tmp.zero, tmp.q.setFromEuler(tmp.e.set(0, 0, side * flap)), side > 0 ? tmp.one : tmp.flip);
        m.setMatrixAt(i * 2 + k, tmp.out.multiplyMatrices(body.matrix, tmp.wing));
      });
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={mesh} args={[wingGeo, undefined, count * 2]} frustumCulled={false}><meshBasicMaterial color="#2a2230" side={THREE.DoubleSide} /></instancedMesh>;
}

/** Glowing motes drifting over an area: golden dust by day, fireflies at dusk and night. */
export function Motes({ count, area, y0 = 0.5, height = 6, colour, size = 0.35 }: { count: number; area: [number, number, number, number]; y0?: number; height?: number; colour: string; size?: number }) {
  const geo = useMemo(() => {
    const p = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) { p[i * 3] = area[0] + rnd(i, 101) * (area[1] - area[0]); p[i * 3 + 1] = y0 + rnd(i, 102) * height; p[i * 3 + 2] = area[2] + rnd(i, 103) * (area[3] - area[2]); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); return g;
  }, [count, area, y0, height]);
  const base = useMemo(() => Float32Array.from(geo.attributes.position.array as Float32Array), [geo]);
  const dot = useMemo(() => softDotTexture(), []);
  const mat = useRef<THREE.PointsMaterial>(null);
  useEffect(() => () => { geo.dispose(); dot.dispose(); }, [geo, dot]);
  useFrame(({ clock }) => {
    const a = geo.attributes.position as THREE.BufferAttribute, p = a.array as Float32Array, t = clock.elapsedTime;
    for (let i = 0; i < count; i++) { p[i * 3] = base[i * 3] + Math.sin(t * 0.4 + i) * 1.2; p[i * 3 + 1] = base[i * 3 + 1] + Math.sin(t * 0.6 + i * 1.7) * 0.8; p[i * 3 + 2] = base[i * 3 + 2] + Math.cos(t * 0.35 + i * 0.7) * 1.2; }
    a.needsUpdate = true;
    if (mat.current) mat.current.opacity = 0.75 + Math.sin(t * 2.2) * 0.15;
  });
  return <points geometry={geo} frustumCulled={false}><pointsMaterial ref={mat} map={dot} color={colour} size={size} sizeAttenuation transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></points>;
}

/** Soft smoke curling up from chimneys. */
export function ChimneySmoke({ sources, colour = "#e8e4dc" }: { sources: V3[]; colour?: string }) {
  const per = 7, count = sources.length * per;
  const geo = useMemo(() => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3)); return g; }, [count]);
  const dot = useMemo(() => softDotTexture(), []);
  useEffect(() => () => { geo.dispose(); dot.dispose(); }, [geo, dot]);
  useFrame(({ clock }) => {
    const a = geo.attributes.position as THREE.BufferAttribute, p = a.array as Float32Array, t = clock.elapsedTime;
    sources.forEach((s, si) => { for (let k = 0; k < per; k++) { const i = si * per + k, life = ((t * 0.22 + k / per + si * 0.13) % 1); p[i * 3] = s[0] + life * 2.4 + Math.sin(t + k) * 0.25; p[i * 3 + 1] = s[1] + life * 7; p[i * 3 + 2] = s[2] + life * 0.8; } });
    a.needsUpdate = true;
  });
  return <points geometry={geo} frustumCulled={false}><pointsMaterial map={dot} color={colour} size={2.6} sizeAttenuation transparent opacity={0.4} depthWrite={false} /></points>;
}

/* ───────────── Measuring things (used as props, floaters and lost tools) ───────────── */

const brassMat = { color: ML.brass, metalness: 0.85, roughness: 0.28 } as const;

let HOURGLASS_FRAME: THREE.BufferGeometry | null = null;
/** The brass caps and posts of an hourglass, merged into one shared geometry. */
function hourglassFrame() {
  if (HOURGLASS_FRAME) return HOURGLASS_FRAME;
  const parts = [
    ...[-1, 1].map((s) => new THREE.CylinderGeometry(0.72, 0.72, 0.16, 16).translate(0, s * 1.05, 0)),
    ...[0, 1, 2].map((k) => { const a = (k / 3) * Math.PI * 2; return new THREE.CylinderGeometry(0.05, 0.05, 2, 6).translate(Math.sin(a) * 0.6, 0, Math.cos(a) * 0.6); }),
  ];
  HOURGLASS_FRAME = mergeGeometries(parts, false); parts.forEach((g) => g.dispose());
  return HOURGLASS_FRAME;
}

export function Hourglass({ scale = 1, sand = "#f2c66d", glow = 0 }: { scale?: number; sand?: string; glow?: number }) {
  return (
    <group scale={scale}>
      <mesh geometry={hourglassFrame()}><meshStandardMaterial {...brassMat} /></mesh>
      <mesh position={[0, 0.5, 0]}><cylinderGeometry args={[0.5, 0.06, 0.95, 18, 1, true]} /><meshStandardMaterial color="#d9f2ff" transparent opacity={0.35} roughness={0.05} side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, -0.5, 0]}><cylinderGeometry args={[0.06, 0.5, 0.95, 18, 1, true]} /><meshStandardMaterial color="#d9f2ff" transparent opacity={0.35} roughness={0.05} side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, -0.72, 0]}><coneGeometry args={[0.42, 0.5, 16]} /><meshStandardMaterial color={sand} emissive={sand} emissiveIntensity={glow} /></mesh>
      <mesh position={[0, 0.36, 0]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.32, 0.4, 16]} /><meshStandardMaterial color={sand} emissive={sand} emissiveIntensity={glow} /></mesh>
    </group>
  );
}

export function Armillary({ scale = 1, spin = 0.3 }: { scale?: number; spin?: number }) {
  const a = useRef<THREE.Mesh>(null), b = useRef<THREE.Mesh>(null), c = useRef<THREE.Mesh>(null);
  useFrame((_, d) => { if (a.current) a.current.rotation.y += d * spin; if (b.current) b.current.rotation.x += d * spin * 0.7; if (c.current) c.current.rotation.z += d * spin * 0.5; });
  return (
    <group scale={scale}>
      <mesh ref={a}><torusGeometry args={[1, 0.05, 8, 48]} /><meshStandardMaterial {...brassMat} /></mesh>
      <mesh ref={b} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.9, 0.05, 8, 48]} /><meshStandardMaterial {...brassMat} /></mesh>
      <mesh ref={c} rotation={[0.4, 0, 0.9]}><torusGeometry args={[1.1, 0.07, 8, 48]} /><meshStandardMaterial {...brassMat} /></mesh>
      <mesh rotation={[0, 0, 0.4]}><cylinderGeometry args={[0.03, 0.03, 2.6, 6]} /><meshStandardMaterial {...brassMat} /></mesh>
      <mesh><sphereGeometry args={[0.3, 16, 12]} /><meshStandardMaterial color="#3d6fb0" emissive="#4a90e2" emissiveIntensity={0.4} metalness={0.3} roughness={0.4} /></mesh>
    </group>
  );
}

export function Globe({ scale = 1, spin = 0.25 }: { scale?: number; spin?: number }) {
  const ref = useRef<THREE.Mesh>(null);
  const map = useMemo(() => canvasTexture(256, 128, (g, w, h) => {
    g.fillStyle = "#2f74b8"; g.fillRect(0, 0, w, h);
    g.fillStyle = "#7cb35a";
    for (let k = 0; k < 14; k++) { g.beginPath(); g.ellipse(rnd(k, 111) * w, 20 + rnd(k, 112) * (h - 40), 10 + rnd(k, 113) * 26, 6 + rnd(k, 114) * 16, rnd(k, 115) * 3, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = "#ffffff44"; for (let k = 1; k < 6; k++) { g.beginPath(); g.moveTo(0, (k * h) / 6); g.lineTo(w, (k * h) / 6); g.stroke(); }
  }), []);
  useEffect(() => () => map.dispose(), [map]);
  useFrame((_, d) => { if (ref.current) ref.current.rotation.y += d * spin; });
  return (
    <group scale={scale}>
      <mesh ref={ref} rotation={[0, 0, 0.4]}><sphereGeometry args={[1, 32, 20]} /><meshStandardMaterial map={map} roughness={0.5} /></mesh>
      <mesh rotation={[0, Math.PI / 2, 0.4]}><torusGeometry args={[1.12, 0.05, 8, 48, Math.PI * 1.3]} /><meshStandardMaterial {...brassMat} /></mesh>
    </group>
  );
}

function gearShape(r: number, teeth: number) {
  const s = new THREE.Shape();
  for (let i = 0; i < teeth * 2; i++) {
    const a0 = (i / (teeth * 2)) * Math.PI * 2, a1 = ((i + 1) / (teeth * 2)) * Math.PI * 2, rr = i % 2 ? r : r * 1.16;
    if (i === 0) s.moveTo(Math.cos(a0) * rr, Math.sin(a0) * rr); else s.lineTo(Math.cos(a0) * rr, Math.sin(a0) * rr);
    s.lineTo(Math.cos(a1) * rr, Math.sin(a1) * rr);
  }
  const hole = new THREE.Path(); hole.absarc(0, 0, r * 0.4, 0, Math.PI * 2, true); s.holes.push(hole);
  return s;
}
export function BrassGear({ r = 1, teeth = 12, spin = 0.4, depth = 0.25, colour = ML.brass, glow = 0 }: { r?: number; teeth?: number; spin?: number; depth?: number; colour?: string; glow?: number }) {
  const geo = useMemo(() => new THREE.ExtrudeGeometry(gearShape(r, teeth), { depth, bevelEnabled: false }).translate(0, 0, -depth / 2), [r, teeth, depth]);
  const ref = useRef<THREE.Mesh>(null);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame((_, d) => { if (ref.current) ref.current.rotation.z += d * spin; });
  return <mesh ref={ref} geometry={geo}><meshStandardMaterial color={colour} metalness={0.85} roughness={0.3} emissive={colour} emissiveIntensity={glow} /></mesh>;
}

/** A measuring jug with graduation marks and liquid filled to `fill` (0..1). */
export function MeasuringJug({ fill, colour = "#5fd3e0", scale = 1, glow = 0.6 }: { fill: number; colour?: string; scale?: number; glow?: number }) {
  const liquid = useRef<THREE.Mesh>(null);
  const shown = useRef(fill);
  const marks = useMemo(() => canvasTexture(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.strokeStyle = "#ffffff"; g.fillStyle = "#ffffff"; g.lineWidth = 4; g.font = "bold 22px ui-rounded, sans-serif";
    for (let k = 1; k <= 9; k++) { const y = h - (k / 10) * h; g.beginPath(); g.moveTo(10, y); g.lineTo(k % 2 ? 40 : 60, y); g.stroke(); if (k % 2 === 0) g.fillText(`${k * 100}`, 66, y + 8); }
  }), []);
  useEffect(() => () => marks.dispose(), [marks]);
  useFrame((_, d) => { shown.current = THREE.MathUtils.damp(shown.current, fill, 1.5, d); if (liquid.current) { const f = Math.max(0.02, shown.current); liquid.current.scale.y = f; liquid.current.position.y = 0.1 + f * 1.4; } });
  return (
    <group scale={scale}>
      <mesh position={[0, 1.5, 0]}><cylinderGeometry args={[1.15, 1, 3, 28, 1, true]} /><meshStandardMaterial color="#e6f7ff" transparent opacity={0.28} roughness={0.05} metalness={0.1} side={THREE.DoubleSide} depthWrite={false} /></mesh>
      <mesh position={[0, 1.5, 0]}><cylinderGeometry args={[1.16, 1.01, 3, 28, 1, true, -0.6, 1.2]} /><meshBasicMaterial map={marks} transparent depthWrite={false} toneMapped={false} /></mesh>
      <mesh ref={liquid} position={[0, 0.8, 0]}><cylinderGeometry args={[1.05, 0.95, 2.8, 28]} /><meshStandardMaterial color={colour} emissive={colour} emissiveIntensity={glow} transparent opacity={0.85} roughness={0.1} toneMapped={false} /></mesh>
      <mesh position={[0, 0.05, 0]}><cylinderGeometry args={[1.05, 1.05, 0.12, 28]} /><meshStandardMaterial {...brassMat} /></mesh>
      <mesh position={[0, 3, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[1.15, 0.07, 8, 40]} /><meshStandardMaterial {...brassMat} /></mesh>
      <mesh position={[1.35, 1.8, 0]} rotation={[0, 0, Math.PI / 2]}><torusGeometry args={[0.7, 0.1, 8, 24, Math.PI]} /><meshStandardMaterial {...brassMat} /></mesh>
      <mesh position={[-1.15, 2.85, 0]} rotation={[0, 0, 0.7]}><coneGeometry args={[0.3, 0.6, 3]} /><meshStandardMaterial color="#e6f7ff" transparent opacity={0.35} /></mesh>
    </group>
  );
}

/** A tall wooden ruler with painted centimetre marks (giant garden rulers from the Ground art). */
export function rulerTexture(from = 0) {
  return canvasTexture(128, 1024, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, w, 0); grad.addColorStop(0, "#d9a548"); grad.addColorStop(0.5, "#f2cc6e"); grad.addColorStop(1, "#c8923c");
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    g.fillStyle = "#3a2410"; g.strokeStyle = "#3a2410"; g.lineWidth = 3; g.font = "900 30px ui-rounded, system-ui, sans-serif"; g.textAlign = "center";
    for (let k = 0; k <= 100; k++) { const y = h - (k / 100) * h; const l = k % 10 === 0 ? 50 : k % 5 === 0 ? 34 : 20; g.beginPath(); g.moveTo(0, y); g.lineTo(l, y); g.stroke(); if (k % 10 === 0 && k > 0 && k < 100) g.fillText(String(from + k / 10), 88, y + 11); }
    g.fillStyle = "#00000022"; g.fillRect(w - 8, 0, 8, h);
  });
}

/* ───────────── Fog puffs (one draw call per cloud) ───────────── */

/** A drifting cloud of the Fog of Forgetfulness drawn as a single Points object. Density 0 hides it. */
export function FogPuffs({ at, radius, density, height = 4, count = 26, seed = 1, size = 1 }: { at: V3; radius: number; density: number; height?: number; count?: number; seed?: number; size?: number }) {
  const dot = useMemo(() => softDotTexture(), []);
  const { geo, base } = useMemo(() => {
    const pos = new Float32Array(count * 3), col = new Float32Array(count * 3);
    const a = new THREE.Color("#8b5cf6"), b = new THREE.Color("#c4b5fd"), c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (rnd(i + seed * 31, 201) - 0.5) * 2 * radius; pos[i * 3 + 1] = 0.6 + rnd(i + seed * 31, 202) * height; pos[i * 3 + 2] = (rnd(i + seed * 31, 203) - 0.5) * 2 * radius;
      c.copy(a).lerp(b, i % 3 === 0 ? 0.8 : rnd(i, 204) * 0.3); col.set([c.r, c.g, c.b], i * 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return { geo: g, base: Float32Array.from(pos) };
  }, [count, radius, height, seed]);
  const mat = useRef<THREE.PointsMaterial>(null), pts = useRef<THREE.Points>(null);
  useEffect(() => () => { dot.dispose(); geo.dispose(); }, [dot, geo]);
  useFrame(({ clock }, delta) => {
    const m = mat.current; if (!m || !pts.current) return;
    m.opacity = THREE.MathUtils.damp(m.opacity, density * 0.5, 2.2, delta);
    pts.current.visible = m.opacity > 0.02;
    if (!pts.current.visible) return;
    const p = geo.attributes.position as THREE.BufferAttribute, arr = p.array as Float32Array, t = clock.elapsedTime;
    for (let i = 0; i < count; i++) { arr[i * 3] = base[i * 3] + Math.sin(t * (0.2 + (i % 5) * 0.08) + i) * 0.9; arr[i * 3 + 1] = base[i * 3 + 1] + Math.sin(t * 0.3 + i * 1.3) * 0.3; }
    p.needsUpdate = true;
  });
  return <points ref={pts} geometry={geo} position={at} frustumCulled={false}><pointsMaterial ref={mat} map={dot} vertexColors size={5.2 * size} sizeAttenuation transparent opacity={density * 0.5} depthWrite={false} /></points>;
}

/* ───────────── Static merging: many small landmark meshes become a few draw calls ───────────── */

type MergeSnap = { m: number[]; l: number[]; sig: string };
function materialSignature(mat: THREE.Material) {
  const x = mat as THREE.MeshStandardMaterial & { vertexColors?: boolean };
  return [mat.type, x.color?.getHexString(), x.map?.uuid, x.emissive?.getHexString(), x.emissiveIntensity, x.emissiveMap?.uuid, x.roughness, x.metalness, mat.side, mat.opacity, mat.toneMapped, x.flatShading, x.wireframe, mat.depthTest, mat.blending, mat.vertexColors, x.normalMap?.uuid].join("|");
}
const same = (a: number[], b: number[]) => a.every((v, k) => Math.abs(v - b[k]) < 1e-5);
function isShown(o: THREE.Object3D | null) { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; }

/**
 * Wraps part of the world to cut draw calls. A moment after it appears it watches its meshes for a
 * second: meshes that never moved are merged with their look-alikes (same material) into one mesh;
 * meshes that move only with their parent (a swinging pan, a walking explorer's arm, a bobbing boat)
 * are merged with look-alikes under the same parent, so they still move. Anything else animated
 * (clock hands, blinking) is left alone. It checks again each second until nothing new settles, and
 * again whenever `mergeKey` changes (level, weeks). Use `rigidOnly` when the whole wrapped thing moves.
 */
export function StaticMerge({ mergeKey, children, rigidOnly = false }: { mergeKey: string; children: React.ReactNode; rigidOnly?: boolean }) {
  const root = useRef<THREE.Group>(null);
  const st = useRef({ frame: 0, key: "", first: null as Map<THREE.Mesh, MergeSnap> | null, merged: [] as THREE.Mesh[], hidden: [] as THREE.Mesh[], stable: -1, done: false });
  const unmerge = () => {
    const s = st.current;
    s.merged.forEach((m) => { m.parent?.remove(m); m.geometry.dispose(); });
    s.hidden.forEach((m) => { m.visible = true; });
    s.merged = []; s.hidden = [];
  };
  const restore = () => { unmerge(); const s = st.current; s.first = null; s.frame = 0; s.stable = -1; s.done = false; };
  useEffect(() => {
    const s = st.current;
    return () => { s.merged.forEach((m) => { m.parent?.remove(m); m.geometry.dispose(); }); s.hidden.forEach((m) => { m.visible = true; }); };
  }, []);
  const collect = (g: THREE.Group) => {
    const out = new Map<THREE.Mesh, MergeSnap>();
    g.updateWorldMatrix(true, true);
    const inv = g.matrixWorld.clone().invert(), rel = new THREE.Matrix4();
    const walk = (o: THREE.Object3D, clickable: boolean) => {
      if (!o.visible || o.userData.live) return;
      const handlers = (o as unknown as { __r3f?: { handlers?: Record<string, unknown> } }).__r3f?.handlers;
      const click = clickable || (handlers != null && Object.keys(handlers).length > 0);
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh && !(o as THREE.InstancedMesh).isInstancedMesh && !Array.isArray(mesh.material) && !click) {
        const mat = mesh.material as THREE.Material, geo = mesh.geometry;
        const ok = !mat.transparent && !(mat as THREE.ShaderMaterial).isShaderMaterial && !mat.userData.wind && geo.attributes.position && geo.attributes.normal && !geo.morphAttributes.position;
        if (ok) {
          rel.multiplyMatrices(inv, mesh.matrixWorld);
          if (rel.determinant() > 0 && mesh.matrix.determinant() > 0) out.set(mesh, { m: rel.elements.slice(), l: mesh.matrix.elements.slice(), sig: materialSignature(mat) });
        }
      }
      o.children.forEach((c) => walk(c, click));
    };
    g.children.forEach((c) => walk(c, false));
    return out;
  };
  useFrame(() => {
    const s = st.current, g = root.current;
    if (!g) return;
    if (s.key !== mergeKey) { restore(); s.key = mergeKey; }
    if (s.done || !isShown(g)) return;
    s.frame++;
    if (s.frame === 4) s.first = collect(g);
    if (s.frame < 45 || (s.frame - 45) % 60 !== 0 || !s.first) return;
    unmerge();
    type Bucket = { mat: THREE.Material; parent: THREE.Object3D; geos: THREE.BufferGeometry[]; meshes: THREE.Mesh[] };
    const prev = s.first, now = collect(g), buckets = new Map<string, Bucket>();
    now.forEach((snap, mesh) => {
      const before = prev.get(mesh);
      if (!before || before.sig !== snap.sig || !mesh.parent) return;
      // rigidOnly: the wrapped thing moves as a whole (the player), so only merge within each parent.
      const still = !rigidOnly && same(before.m, snap.m), rigid = !still && same(before.l, snap.l);
      if (!still && !rigid) return;
      const src = mesh.geometry, geo = src.index ? src.toNonIndexed() : src.clone();
      Object.keys(geo.attributes).forEach((a) => { if (a !== "position" && a !== "normal" && a !== "uv") geo.deleteAttribute(a); });
      if (!geo.attributes.uv) geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
      geo.clearGroups();
      geo.applyMatrix4(new THREE.Matrix4().fromArray(still ? snap.m : snap.l));
      const parent = still ? g : mesh.parent, key = `${parent.uuid}|${snap.sig}`;
      let b = buckets.get(key);
      if (!b) { b = { mat: mesh.material as THREE.Material, parent, geos: [], meshes: [] }; buckets.set(key, b); }
      b.geos.push(geo); b.meshes.push(mesh);
    });
    buckets.forEach((b) => {
      if (b.meshes.length < 2) { b.geos.forEach((x) => x.dispose()); return; }
      const merged = mergeGeometries(b.geos, false);
      b.geos.forEach((x) => x.dispose());
      if (!merged) return;
      const m = new THREE.Mesh(merged, b.mat);
      m.userData.live = true;
      b.parent.add(m); s.merged.push(m);
      b.meshes.forEach((x) => { x.visible = false; s.hidden.push(x); });
    });
    s.first = now;
    if (s.hidden.length === s.stable || s.frame > 900) s.done = true;
    s.stable = s.hidden.length;
  });
  return <group ref={root}>{children}</group>;
}
