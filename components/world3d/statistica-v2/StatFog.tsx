"use client";
// The Fog of Forgetfulness over the whole valley, clearing zone by zone, plus the
// things that tell a child where to go (a beacon, a glowing guide path, the HUD arrow) and the lost-data
// hunt (sparkling pieces with a beam, a pop when found, and a "you're close" hint).
/* eslint-disable react-hooks/immutability */
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { softDotTexture } from "@/components/world3d/VolcanicKit";
import { hash01 } from "@/components/world3d/three-build-utils";
import { WorldSignHtml } from "@/components/world3d/WorldSignHtml";
import { TIME } from "./StatKit";
import type { V3 } from "./StatLayout";

const font = "ui-rounded, system-ui, sans-serif";

/** A fog zone: centre, radius and how thick the Fog is there (0 = cleared). */
export type FogZone = { at: V3; r: number; density: number };
const MAX_ZONES = 10;

/* ───────────── Fog wisps (one draw call) and low mist sheets (three draw calls) ───────────── */

const WISP_VERT = `attribute float aZone;attribute float aSeed;attribute float aSize;uniform float uTime;uniform float uScale;uniform float uDens[${MAX_ZONES}];varying float vA;varying float vTone;
void main(){int z=int(aZone+.5);float d=uDens[z];vec3 p=position;p.x+=sin(uTime*.05+aSeed*30.)*4.;p.z+=cos(uTime*.04+aSeed*20.)*3.;p.y+=sin(uTime*.1+aSeed*10.)*.6;
vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=min(aSize*uScale/-mv.z,900.);
float near=smoothstep(8.,30.,-mv.z);vA=d*.42*near;vTone=aSeed;}`;
const WISP_FRAG = `uniform sampler2D uDot;varying float vA;varying float vTone;void main(){vec4 c=texture2D(uDot,gl_PointCoord);vec3 col=mix(vec3(.72,.62,.95),vec3(.86,.8,.98),vTone);gl_FragColor=vec4(col,c.a*vA);
#include <colorspace_fragment>
}`;
const MIST_VERT = `varying vec3 vWP;void main(){vec4 w=modelMatrix*vec4(position,1.);vWP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const MIST_FRAG = `uniform vec4 uZones[${MAX_ZONES}];uniform float uZoneY[${MAX_ZONES}];uniform float uTime;uniform float uLayer;varying vec3 vWP;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n(p);p*=2.1;a*=.5;}return v;}
void main(){float d=0.;for(int i=0;i<${MAX_ZONES};i++){vec4 z=uZones[i];if(abs(uZoneY[i]-0.)>2.)continue;float r=length(vWP.xz-z.xy);d=max(d,z.w*(1.-smoothstep(z.z*.55,z.z,r)));}
float wisp=fbm(vWP.xz*.035+vec2(uTime*.02+uLayer,-uTime*.015));wisp=smoothstep(.35,.85,wisp);
float a=d*wisp*.42*smoothstep(8.,40.,distance(cameraPosition,vWP));if(a<.005)discard;gl_FragColor=vec4(mix(vec3(.74,.65,.95),vec3(.9,.86,1.),wisp),a);
#include <colorspace_fragment>
}`;

export function FogOfForgetting({ zones }: { zones: FogZone[] }) {
  const dot = useMemo(() => softDotTexture(), []);
  const geo = useMemo(() => {
    const pos: number[] = [], zone: number[] = [], seed: number[] = [], size: number[] = [];
    zones.forEach((z, zi) => {
      const n = Math.round(40 + z.r * 2.2);
      for (let k = 0; k < n; k++) {
        const a = hash01(zi * 1000 + k, 1) * Math.PI * 2, r = Math.sqrt(hash01(zi * 1000 + k, 2)) * z.r, hgt = Math.pow(hash01(zi * 1000 + k, 3), 1.6) * 30;
        pos.push(z.at[0] + Math.cos(a) * r, z.at[1] + 1 + hgt, z.at[2] + Math.sin(a) * r);
        zone.push(zi); seed.push(hash01(zi * 1000 + k, 4)); size.push(10 + hash01(zi * 1000 + k, 5) * 16);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("aZone", new THREE.Float32BufferAttribute(zone, 1));
    g.setAttribute("aSeed", new THREE.Float32BufferAttribute(seed, 1));
    g.setAttribute("aSize", new THREE.Float32BufferAttribute(size, 1));
    g.computeBoundingSphere();
    return g;
  }, [zones.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const wisps = useMemo(() => new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 }, uScale: { value: 400 }, uDot: { value: null }, uDens: { value: new Array(MAX_ZONES).fill(0) } }, vertexShader: WISP_VERT, fragmentShader: WISP_FRAG, transparent: true, depthWrite: false }), []);
  const sheets = useMemo(() => [0.9, 3.4, 7.5].map((y, i) => ({ y, mat: new THREE.ShaderMaterial({ uniforms: { uZones: { value: Array.from({ length: MAX_ZONES }, () => new THREE.Vector4()) }, uZoneY: { value: new Array(MAX_ZONES).fill(99) }, uTime: { value: 0 }, uLayer: { value: i * 3.1 } }, vertexShader: MIST_VERT, fragmentShader: MIST_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide }) })), []);
  const plane = useMemo(() => new THREE.PlaneGeometry(140, 340).rotateX(-Math.PI / 2).translate(0, 0, -80), []);
  const shown = useRef<number[]>(zones.map((z) => z.density));
  useEffect(() => { wisps.uniforms.uDot.value = dot; }, [wisps, dot]);
  useEffect(() => () => { dot.dispose(); geo.dispose(); wisps.dispose(); sheets.forEach((s) => s.mat.dispose()); plane.dispose(); }, [dot, geo, wisps, sheets, plane]);
  useFrame(({ size }, delta) => {
    zones.forEach((z, i) => { shown.current[i] = THREE.MathUtils.damp(shown.current[i] ?? z.density, z.density, 1.6, delta); });
    wisps.uniforms.uTime.value = TIME.value; wisps.uniforms.uScale.value = size.height * 0.9;
    const d = wisps.uniforms.uDens.value as number[];
    zones.forEach((_, i) => { d[i] = shown.current[i]; });
    sheets.forEach((s) => {
      s.mat.uniforms.uTime.value = TIME.value;
      zones.forEach((z, i) => { (s.mat.uniforms.uZones.value as THREE.Vector4[])[i].set(z.at[0], z.at[2], z.r, shown.current[i]); (s.mat.uniforms.uZoneY.value as number[])[i] = z.at[1]; });
    });
  });
  return (
    <>
      <points geometry={geo} material={wisps} renderOrder={5} frustumCulled={false} />
      {sheets.map((s) => <mesh key={s.y} geometry={plane} material={s.mat} position={[0, s.y, 0]} renderOrder={4} />)}
    </>
  );
}

/* ───────────── Wayfinding ───────────── */

const BEAM_VERT = `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const BEAM_FRAG = `uniform vec3 uCol;uniform float uTime;varying vec2 vUv;void main(){float a=pow(1.-vUv.y,1.6)*.55;a*=.75+.25*sin(vUv.y*40.-uTime*3.);gl_FragColor=vec4(uCol,a);}`;

/** A tall golden light over the place to go next, a pulsing ring on the ground and a big week sign. */
export function Beacon({ at, colour, label, sub, sign = true }: { at: V3; colour: string; label: string; sub: string; sign?: boolean }) {
  const mat = useMemo(() => new THREE.ShaderMaterial({ uniforms: { uCol: { value: new THREE.Color(colour) }, uTime: { value: 0 } }, vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), [colour]);
  const ring = useRef<THREE.Mesh>(null), gem = useRef<THREE.Group>(null);
  useEffect(() => () => mat.dispose(), [mat]);
  useFrame(({ clock }) => {
    mat.uniforms.uTime.value = clock.elapsedTime;
    if (ring.current) { const t = (clock.elapsedTime * 0.6) % 1; ring.current.scale.setScalar(1 + t * 3); (ring.current.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.8; }
    if (gem.current) { gem.current.rotation.y = clock.elapsedTime * 1.2; gem.current.position.y = 26 + Math.sin(clock.elapsedTime * 2) * 0.8; }
  });
  return (
    <group position={at}>
      <mesh material={mat} position={[0, 60, 0]} renderOrder={6}><cylinderGeometry args={[1.6, 2.4, 120, 20, 1, true]} /></mesh>
      <mesh ref={ring} position={[0, 0.4, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[3, 3.6, 48]} /><meshBasicMaterial color={colour} transparent toneMapped={false} depthWrite={false} /></mesh>
      <group ref={gem}>
        <mesh scale={[1.4, 2.2, 1.4]}><octahedronGeometry args={[1, 0]} /><meshStandardMaterial color={colour} emissive={colour} emissiveIntensity={1.6} flatShading toneMapped={false} /></mesh>
      </group>
      {sign ? (
      <WorldSignHtml center position={[0, 32, 0]} distanceFactor={60}>
        <div style={{ textAlign: "center", fontFamily: font, pointerEvents: "none", whiteSpace: "nowrap" }}>
          <div style={{ display: "inline-block", background: "linear-gradient(135deg,#e85d63,#f2bc45)", color: "#2b1020", borderRadius: 16, padding: "8px 20px", fontWeight: 950, fontSize: 30, border: "4px solid #fff", boxShadow: "0 8px 26px rgba(60,20,40,0.45)" }}>{label}</div>
          <div style={{ marginTop: 6, color: "#fff", fontWeight: 900, fontSize: 18, textShadow: "0 2px 8px rgba(40,10,30,0.9)" }}>{sub}</div>
        </div>
      </WorldSignHtml>
      ) : null}
    </group>
  );
}

const PATH_FRAG = `uniform float uTime;varying vec2 vUv;void main(){float d=vUv.y;float chev=fract(d*.35-uTime*.6);float c=smoothstep(.0,.15,chev)*smoothstep(.55,.35,chev);
float across=abs(vUv.x-.5)*2.;float shape=smoothstep(1.,.6,across+ (chev-.3)*1.2);float a=(.25+.75*c*shape)*smoothstep(1.,.7,across);gl_FragColor=vec4(vec3(1.,.82,.36)*(1.2+c),a*.85);}`;
/** A glowing ribbon of moving chevrons from the player's start to the next place. */
export function GuidePath({ pts, heightAt }: { pts: [number, number][]; heightAt: (x: number, z: number) => number }) {
  const geo = useMemo(() => {
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    let d = 0, n = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], len = Math.hypot(bx - ax, bz - az), steps = Math.max(1, Math.ceil(len / 0.8)), ux = (bx - ax) / len, uz = (bz - az) / len;
      for (let s = i === 0 ? 0 : 1; s <= steps; s++) {
        const t = s / steps, x = ax + (bx - ax) * t, z = az + (bz - az) * t, w = 0.65;
        if (n > 0) d += len / steps;
        [-1, 1].forEach((side) => { const px = x - uz * side * w, pz = z + ux * side * w; pos.push(px, heightAt(px, pz) + 0.14, pz); uv.push((side + 1) / 2, d); });
        if (n > 0) { const a = (n - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
        n++;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeBoundingSphere();
    return g;
  }, [pts, heightAt]);
  const mat = useMemo(() => new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 } }, vertexShader: BEAM_VERT, fragmentShader: PATH_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }), []);
  useEffect(() => () => { geo.dispose(); mat.dispose(); }, [geo, mat]);
  useFrame(({ clock }) => { mat.uniforms.uTime.value = clock.elapsedTime; });
  return <mesh geometry={geo} material={mat} renderOrder={6} />;
}

/** Drives the HUD arrow: points from the camera's view toward the target and shows the distance. */
export function CompassDriver({ target, arrow, label, from }: { target: V3 | null; arrow: React.RefObject<HTMLDivElement | null>; label: React.RefObject<HTMLSpanElement | null>; from?: React.RefObject<{ x: number; z: number }> }) {
  const { camera } = useThree();
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    if (!target || !arrow.current) return;
    v.set(...target).applyMatrix4(camera.matrixWorldInverse);
    const deg = (Math.atan2(v.x, -v.z) * 180) / Math.PI;
    arrow.current.style.transform = `rotate(${deg.toFixed(1)}deg)`;
    const px = from?.current?.x ?? camera.position.x, pz = from?.current?.z ?? camera.position.z;
    if (label.current) label.current.textContent = `${Math.round(Math.hypot(target[0] - px, target[2] - pz))} m`;
  });
  return null;
}

/* ───────────── Lost data: sparkle, beam, pop and hint ───────────── */

export function LostDataPiece({ at, label, collected, onCollect }: { at: V3; label: string; collected: boolean; onCollect: () => void }) {
  const ref = useRef<THREE.Group>(null), burst = useRef<THREE.Mesh>(null), beam = useRef<THREE.Mesh>(null);
  const pop = useRef(collected ? 1 : 0);
  const dot = useMemo(() => softDotTexture(), []);
  const sparkle = useMemo(() => { const g = new THREE.BufferGeometry(); const p = new Float32Array(18 * 3); for (let i = 0; i < 18; i++) p.set([Math.cos(i) * 1.1, (i % 6) * 0.3 - 0.6, Math.sin(i) * 1.1], i * 3); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); return g; }, []);
  useEffect(() => () => { dot.dispose(); sparkle.dispose(); }, [dot, sparkle]);
  useFrame(({ clock }, delta) => {
    const g = ref.current; if (!g) return;
    pop.current = collected ? Math.min(1, pop.current + delta * 1.6) : 0;
    const p = pop.current, t = clock.elapsedTime;
    g.visible = p < 1;
    g.position.y = at[1] + Math.sin(t * 2 + at[0]) * 0.25 + p * 3;
    g.rotation.y = t * 1.3 + p * 12;
    g.scale.setScalar(Math.max(0.001, collected ? (1 + p * 1.2) * (1 - p) : 1 + Math.sin(t * 4) * 0.06));
    if (burst.current) { burst.current.visible = collected && p < 1; burst.current.scale.setScalar(1 + p * 8); (burst.current.material as THREE.MeshBasicMaterial).opacity = 1 - p; }
    if (beam.current) beam.current.visible = !collected;
  });
  return (
    <>
      <mesh ref={beam} position={[at[0], at[1] + 7, at[2]]}><cylinderGeometry args={[0.12, 0.35, 14, 8, 1, true]} /><meshBasicMaterial color="#ffe9a8" transparent opacity={0.35} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} side={THREE.DoubleSide} /></mesh>
      <mesh ref={burst} position={at} visible={false}><sphereGeometry args={[0.6, 16, 10]} /><meshBasicMaterial color="#fff2b0" transparent toneMapped={false} depthWrite={false} /></mesh>
      <group ref={ref} position={at} onClick={(e) => { e.stopPropagation(); if (!collected) onCollect(); }} onPointerOver={() => (document.body.style.cursor = "pointer")} onPointerOut={() => (document.body.style.cursor = "")}>
        <mesh scale={[0.5, 0.85, 0.5]}><octahedronGeometry args={[1, 0]} /><meshStandardMaterial color="#ffd166" emissive="#ffb703" emissiveIntensity={2.2} flatShading toneMapped={false} /></mesh>
        <points geometry={sparkle}><pointsMaterial map={dot} color="#fff6c8" size={0.5} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></points>
        {!collected ? (
          <WorldSignHtml center position={[0, 1.7, 0]} distanceFactor={14}>
            <div style={{ fontFamily: font, fontWeight: 950, fontSize: 28, color: "#fff", textShadow: "0 0 12px #ffb703, 0 0 4px #ffb703", pointerEvents: "none" }}>{label}</div>
          </WorldSignHtml>
        ) : null}
      </group>
    </>
  );
}

/** Watches the walking player: collects a piece when touched and reports the nearest one within hint range. */
export function LostDataFinder({ pieces, found, player, onFind, onNear }: { pieces: V3[]; found: boolean[]; player: React.RefObject<{ x: number; z: number }>; onFind: (i: number) => void; onNear: (i: number | null) => void }) {
  const near = useRef<number | null>(null);
  useFrame(() => {
    const p = player.current; if (!p) return;
    let best: number | null = null, bestD = 18;
    pieces.forEach((at, i) => {
      if (found[i]) return;
      const d = Math.hypot(at[0] - p.x, at[2] - p.z);
      if (d < 2.4) onFind(i);
      else if (d < bestD) { bestD = d; best = i; }
    });
    if (best !== near.current) { near.current = best; onNear(best); }
  });
  return null;
}

/* ───────────── The Fog guardian (one draw call for the storm, two for the eyes) ───────────── */

export function FogGuardian({ at, strength, defeated }: { at: V3; strength: number; defeated: boolean }) {
  const dot = useMemo(() => softDotTexture(), []);
  const geo = useMemo(() => {
    const p = new Float32Array(160 * 3);
    for (let i = 0; i < 160; i++) { const a = i * 0.7, r = 5 + (i % 9) * 1.5; p.set([Math.cos(a) * r, -12 + (i % 20) * 1.5, Math.sin(a) * r], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); return g;
  }, []);
  const group = useRef<THREE.Group>(null), swirl = useRef<THREE.Points>(null), eyes = useRef<THREE.Group>(null);
  const shown = useRef(1);
  useEffect(() => () => { dot.dispose(); geo.dispose(); }, [dot, geo]);
  useFrame(({ clock }, delta) => {
    shown.current = THREE.MathUtils.damp(shown.current, defeated ? 0 : 0.5 + strength * 0.5, defeated ? 1.2 : 2, delta);
    if (group.current) { group.current.scale.setScalar(Math.max(0.001, shown.current)); group.current.visible = shown.current > 0.02; }
    if (swirl.current) swirl.current.rotation.y = clock.elapsedTime * 0.25;
    if (eyes.current) eyes.current.scale.set(1, Math.sin(clock.elapsedTime * 0.9) > 0.97 ? 0.1 : 1, 1);
  });
  return (
    <group ref={group} position={at}>
      <points ref={swirl} geometry={geo}><pointsMaterial map={dot} color="#7c4ddb" size={11} sizeAttenuation transparent opacity={0.4} depthWrite={false} /></points>
      <group ref={eyes} position={[0, 5, 12]}>
        {[-1, 1].map((s) => <sprite key={s} position={[s * 3, 0, 0]} scale={[4, 2, 1]}><spriteMaterial map={dot} color="#fde047" transparent depthWrite={false} toneMapped={false} /></sprite>)}
      </group>
    </group>
  );
}
