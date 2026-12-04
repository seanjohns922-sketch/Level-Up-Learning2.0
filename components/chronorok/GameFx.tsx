"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

/** Game feel shared by the Chronorok games: camera shake and FOV kicks, slow motion, a flash over the
 *  screen, text pops ("CLOSE CALL!", "FLIP!") and particle bursts. One GameFx per game, made once and
 *  handed to the (memoised) 3D scene, so firing an effect never re-renders React: everything is
 *  mutated in place and drawn by the scene's own frame loop. No allocations per frame; the particles
 *  live in fixed buffers and are not drawn at all while none are alive.
 *  Reduced motion: no shake or FOV kicks, softer flashes and pops that fade rather than fly. */

/* Effects are imperative by design: the scene's frame loop mutates this object and the camera. */
/* eslint-disable react-hooks/immutability */

const MAX_PARTICLES = 240;
const HIDDEN_Y = -1e5;
/** Most a single frame may move the effects on (a stall shouldn't jump them). */
const MAX_FRAME = 1 / 20;

export type BurstOptions = {
  count?: number;
  /** Outward speed, metres a second. */
  speed?: number;
  /** Extra upward speed. */
  up?: number;
  gravity?: number;
  /** Seconds each particle lives (each varies a little). */
  life?: number;
  /** Fling them in a flat ring (in the plane facing the camera) instead of a ball. */
  ring?: boolean;
};

export class GameFx {
  readonly reducedMotion: boolean;
  /** Slow-motion time scale the game multiplies its step by (1 = normal). */
  scale = 1;
  private trauma = 0;
  private kick = 0;
  private baseFov = 0;
  private clock = 0;
  private slowLeft = 0;
  private slowFor = 0;
  private slowTo = 1;
  private endedAt = Number.NEGATIVE_INFINITY;

  readonly positions = new Float32Array(MAX_PARTICLES * 3).fill(HIDDEN_Y);
  readonly colours = new Float32Array(MAX_PARTICLES * 3);
  private readonly velocity = new Float32Array(MAX_PARTICLES * 3);
  private readonly tint = new Float32Array(MAX_PARTICLES * 3);
  private readonly life = new Float32Array(MAX_PARTICLES);
  private readonly lifeFor = new Float32Array(MAX_PARTICLES);
  private readonly fall = new Float32Array(MAX_PARTICLES);
  private nextParticle = 0;
  /** How many particles are alive: none, and the bursts aren't stepped, uploaded or drawn. */
  private live = 0;
  private readonly colour = new THREE.Color();

  /** Set by the scene: asks for a frame (for a canvas that only renders on demand). */
  wake: () => void = () => undefined;
  flashEl: HTMLDivElement | null = null;
  readonly popEls: Array<HTMLDivElement | null> = [];
  private nextPop = 0;

  constructor() {
    this.reducedMotion = typeof window !== "undefined" && Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  }

  /** Moves the effects on by one frame and returns the game's (slow-motion scaled) step. Call once a frame. */
  tick(rawDelta: number, cap = 1 / 30) {
    const delta = Math.min(rawDelta, cap);
    this.clock += delta;
    this.trauma = Math.max(0, this.trauma - delta * 1.7);
    this.kick = Math.abs(this.kick) < 0.02 ? 0 : this.kick * Math.exp(-delta * 6);
    if (this.slowLeft > 0) {
      this.slowLeft = Math.max(0, this.slowLeft - delta);
      // Hold the slow motion, then ease back to full speed over its last 40%.
      const done = 1 - this.slowLeft / this.slowFor;
      this.scale = done < 0.6 ? this.slowTo : this.slowTo + (1 - this.slowTo) * ((done - 0.6) / 0.4) ** 2;
    } else this.scale = 1;
    return delta * this.scale;
  }

  /** Whether the camera still has shake or a kick to show. */
  get cameraBusy() { return this.trauma > 0 || this.kick !== 0; }
  /** Whether anything is still moving (a canvas that renders on demand keeps rendering until it's done). */
  get busy() { return this.cameraBusy || this.live > 0; }

  /** Adds camera shake: 0.2 a bump, 0.5 a crash, 1 the most there is. */
  shake(amount: number) {
    if (this.reducedMotion) return;
    this.trauma = Math.min(1, this.trauma + amount);
    this.wake();
  }

  /** Widens (or with a negative amount, narrows) the view for a moment: a sense of speed or impact. */
  punch(degrees: number) {
    if (this.reducedMotion) return;
    this.kick += degrees;
    this.wake();
  }

  /** Runs the game at `scale` speed for `seconds` (real time), then eases back. */
  slowMo(scale: number, seconds: number) {
    this.slowTo = scale;
    this.slowFor = this.slowLeft = seconds;
    this.scale = scale;
  }

  /** Call after the game has placed the camera this frame: adds the shake and the FOV kick. */
  applyCamera(camera: THREE.Camera, extraFov = 0) {
    const perspective = camera as THREE.PerspectiveCamera;
    if (!this.baseFov) this.baseFov = perspective.fov;
    if (this.trauma > 0) {
      const amount = this.trauma * this.trauma, t = this.clock;
      camera.position.x += amount * 0.55 * (Math.sin(t * 47.3) + 0.5 * Math.sin(t * 83.1));
      camera.position.y += amount * 0.45 * (Math.sin(t * 39.7 + 1.3) + 0.5 * Math.sin(t * 71.9));
      camera.rotateZ(amount * 0.05 * Math.sin(t * 31.1 + 2.1));
    }
    const fov = this.baseFov + this.kick + extraFov;
    if (perspective.isPerspectiveCamera && Math.abs(perspective.fov - fov) > 0.01) {
      perspective.fov = fov;
      perspective.updateProjectionMatrix();
    }
  }

  /** Throws a burst of glowing particles from a point in the world. */
  burst(x: number, y: number, z: number, colour: THREE.ColorRepresentation, { count = 24, speed = 6, up = 1.5, gravity = -14, life = 0.8, ring = false }: BurstOptions = {}) {
    this.colour.set(colour);
    for (let n = 0; n < count; n += 1) {
      const i = this.nextParticle;
      this.nextParticle = (i + 1) % MAX_PARTICLES;
      const k = i * 3;
      // An even spread of directions (a ring, or a ball), each a little faster or slower.
      const a = (n / count) * Math.PI * 2 + Math.random() * 0.4;
      const pace = speed * (0.45 + Math.random() * 0.55);
      let dx: number, dy: number, dz: number;
      if (ring) { dx = Math.cos(a); dy = Math.sin(a); dz = (Math.random() - 0.5) * 0.3; }
      else {
        const lift = Math.random() * 2 - 1, flat = Math.sqrt(1 - lift * lift);
        dx = Math.cos(a) * flat; dy = lift; dz = Math.sin(a) * flat;
      }
      this.positions[k] = x; this.positions[k + 1] = y; this.positions[k + 2] = z;
      this.velocity[k] = dx * pace; this.velocity[k + 1] = dy * pace + up; this.velocity[k + 2] = dz * pace;
      const shade = 0.75 + Math.random() * 0.25;
      this.tint[k] = this.colour.r * shade; this.tint[k + 1] = this.colour.g * shade; this.tint[k + 2] = this.colour.b * shade;
      if (this.life[i] <= 0) this.live += 1;
      this.lifeFor[i] = this.life[i] = life * (0.6 + Math.random() * 0.4);
      this.fall[i] = gravity;
    }
    this.wake();
  }

  /** Moves the particles on (`delta` already scaled); returns false once none are alive. */
  stepParticles(delta: number) {
    if (this.live === 0) return false;
    const drag = Math.exp(-delta * 1.6);
    for (let i = 0; i < MAX_PARTICLES; i += 1) {
      const k = i * 3;
      if (this.life[i] <= 0) continue;
      this.life[i] -= delta;
      if (this.life[i] <= 0) { this.live -= 1; this.positions[k + 1] = HIDDEN_Y; this.colours[k] = this.colours[k + 1] = this.colours[k + 2] = 0; continue; }
      this.velocity[k] *= drag; this.velocity[k + 2] *= drag;
      this.velocity[k + 1] = this.velocity[k + 1] * drag + this.fall[i] * delta;
      this.positions[k] += this.velocity[k] * delta;
      this.positions[k + 1] += this.velocity[k + 1] * delta;
      this.positions[k + 2] += this.velocity[k + 2] * delta;
      // Additive glow: fading the colour to black fades the particle out.
      const fade = Math.min(1, (this.life[i] / this.lifeFor[i]) * 1.6);
      this.colours[k] = this.tint[k] * fade; this.colours[k + 1] = this.tint[k + 1] * fade; this.colours[k + 2] = this.tint[k + 2] * fade;
    }
    return this.live > 0;
  }

  /** Flashes a colour over the whole screen. */
  flash(colour: string, strength = 0.45, ms = 360) {
    const el = this.flashEl;
    if (!el?.animate) return;
    el.style.background = colour;
    el.animate([{ opacity: this.reducedMotion ? strength * 0.4 : strength }, { opacity: 0 }], { duration: ms, easing: "ease-out" });
  }

  /** Pops a big word over the game ("CLOSE CALL!") with an optional smaller line under it. */
  pop(text: string, colour: string, sub = "") {
    const el = this.popEls[this.nextPop];
    this.nextPop = (this.nextPop + 1) % Math.max(1, this.popEls.length);
    if (!el?.animate) return;
    const [main, small] = el.children as unknown as [HTMLElement, HTMLElement];
    main.textContent = text;
    main.style.color = colour;
    main.style.textShadow = `0 0 22px ${colour}, 0 3px 0 rgba(0,0,0,.45)`;
    small.textContent = sub;
    const frames = this.reducedMotion
      ? [{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }]
      : [
        { opacity: 0, transform: "translate(-50%, 14px) scale(.55)" },
        { opacity: 1, transform: "translate(-50%, 0) scale(1.14)", offset: 0.16 },
        { opacity: 1, transform: "translate(-50%, -4px) scale(1)", offset: 0.32 },
        { opacity: 1, transform: "translate(-50%, -10px) scale(1)", offset: 0.72 },
        { opacity: 0, transform: "translate(-50%, -30px) scale(.96)" },
      ];
    // No fill: the pop rests invisible (its class), so finished animations aren't kept on the element.
    el.animate(frames, { duration: 1150, easing: "cubic-bezier(.2,.8,.25,1)" });
  }

  /** Marks the end of a run, so a key still held from playing doesn't skip straight past the result. */
  markEnd() { this.endedAt = performance.now(); }
  /** True once the end of the run has had `ms` to land (always true mid-run). */
  settled(ms = 650) { return performance.now() - this.endedAt > ms; }

  /** A fresh run: no leftover shake, kick or slow motion (bursts already flying finish on their own). */
  reset() {
    this.trauma = 0; this.kick = 0; this.slowLeft = 0; this.scale = 1;
    this.endedAt = Number.NEGATIVE_INFINITY;
  }
}

/** The game's effects, made once. */
export function useGameFx() {
  const [fx] = useState(() => new GameFx());
  return fx;
}

/** A soft round dot, drawn once, for the particles. */
function dotTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.35, "rgba(255,255,255,.85)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

/** The particle bursts, drawn in the scene: one draw call while any are alive, none otherwise. */
export function FxBursts({ fx, size = 0.4 }: { fx: GameFx; size?: number }) {
  const invalidate = useThree((three) => three.invalidate);
  const onDemand = useThree((three) => three.frameloop === "demand");
  const points = useRef<THREE.Points>(null);
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(fx.positions, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("color", new THREE.BufferAttribute(fx.colours, 3).setUsage(THREE.DynamicDrawUsage));
    return g;
  }, [fx]);
  const dot = useMemo(() => dotTexture(), []);
  useEffect(() => () => { geometry.dispose(); dot.dispose(); }, [geometry, dot]);
  useEffect(() => {
    fx.wake = invalidate;
    return () => { fx.wake = () => undefined; };
  }, [fx, invalidate]);
  useFrame((_, rawDelta) => {
    const p = points.current;
    if (!p) return;
    const live = fx.stepParticles(Math.min(rawDelta, MAX_FRAME) * fx.scale);
    p.visible = live;
    if (!live) return;
    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.color.needsUpdate = true;
    if (onDemand) invalidate();
  });
  return (
    <points ref={points} geometry={geometry} frustumCulled={false} visible={false} renderOrder={10}>
      <pointsMaterial map={dot} size={size} sizeAttenuation vertexColors transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} fog={false} />
    </points>
  );
}

/** For a game whose camera stands still (Rune Blocks): runs the effects' clock and shakes the camera
 *  about its resting place, asking for frames only while there is something to show. */
export function FxStillCamera({ fx }: { fx: GameFx }) {
  const camera = useThree((three) => three.camera);
  const invalidate = useThree((three) => three.invalidate);
  const rest = useMemo(() => ({ position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), held: false }), []);
  useFrame((_, rawDelta) => {
    // Between effects the board is still: one 60th of a second, not the time since the last frame.
    fx.tick(fx.busy ? rawDelta : 1 / 60);
    if (!fx.cameraBusy && !rest.held) return;
    if (!rest.held) { rest.position.copy(camera.position); rest.quaternion.copy(camera.quaternion); rest.held = true; }
    camera.position.copy(rest.position);
    camera.quaternion.copy(rest.quaternion);
    if (fx.cameraBusy) { fx.applyCamera(camera); invalidate(); } else { fx.applyCamera(camera); rest.held = false; }
  });
  return null;
}

/** The screen flash and the text pops, laid over the game (they never catch taps). */
export function FxLayer({ fx }: { fx: GameFx }) {
  return (
    <div className="pointer-events-none absolute inset-0 z-[15] overflow-hidden" aria-hidden="true">
      <div ref={(el) => { fx.flashEl = el; }} className="absolute inset-0 opacity-0" />
      {[0, 1, 2].map((i) => (
        <div key={i} ref={(el) => { fx.popEls[i] = el; }} className="chronoFxPop absolute left-1/2 top-[24%] -translate-x-1/2 whitespace-nowrap text-center opacity-0" style={{ top: `${22 + i * 2}%` }}>
          <span className="block font-display text-5xl font-black tracking-wide [-webkit-text-stroke:6px_rgba(22,10,48,.8)] [paint-order:stroke_fill]" />
          <span className="mt-1 block font-display text-xl font-black text-white [-webkit-text-stroke:4px_rgba(22,10,48,.8)] [paint-order:stroke_fill]" />
        </div>
      ))}
    </div>
  );
}
