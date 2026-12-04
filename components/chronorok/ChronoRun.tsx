"use client";

import { useFrame, useLoader, useThree } from "@react-three/fiber";
import { Suspense, memo, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import * as THREE from "three";
import { Environment, Lightformer } from "@react-three/drei";
import { TrialStudentAvatar } from "@/components/world3d/SharedWorldPlayer";
import { WORLD_AVATAR_SCALE } from "@/lib/world3d/world-scale";
import { ArrowLeft, ArrowRight, ArrowUp, RotateCcw } from "lucide-react";
import { GAME_STYLES, GameHeader } from "@/components/chronorok/GameChrome";
import { GameCanvas, useStableCallback } from "@/components/chronorok/GameCanvas";
import { cheerCompanion, submitGameBest, useCompanionColour } from "@/lib/chronorok-cards";

/** Chrono Run: a tunnel runner. You run along an eight-sided tunnel floating in
 *  the time stream. Move left or right onto the walls and the tunnel turns with
 *  you, so any side can be the floor. Jump the gaps; it keeps getting faster.
 *  The game state lives in refs and is stepped each frame (no React re-renders
 *  while running); React only updates the score readout a few times a second. */

const SIDES = 8;
const RADIUS = 6.2;
const ROW = 2.4; // metres per tile row
const VISIBLE_ROWS = 96;
const FACE = (Math.PI * 2) / SIDES;
const START_SPEED = 15;
const MAX_SPEED = 36;
const GRAVITY = -40;
const JUMP = 13.5;
const TURN = 2.7; // radians per second

const ERAS = [
  { name: "Clockwork City", tile: "#e8c48a", edge: "#ffb02e", fog: "#140a04" },
  { name: "Crystal Caverns", tile: "#9fc8e8", edge: "#7ff0ff", fog: "#04101a" },
  { name: "Ember Depths", tile: "#e89a7a", edge: "#ff6a3d", fog: "#160604" },
  { name: "The Void Rift", tile: "#b8a0e0", edge: "#c79bff", fog: "#0a0418" },
] as const;
const ERA_LENGTH = 600; // metres per era

type Phase = "ready" | "playing" | "over";
type Hud = { metres: number; era: number };

// Rows are generated in order so there is always a way through: a "safe lane"
// wanders around the tunnel, and every so often a whole row drops away (jump it).
function makeLevel() {
  const rows: boolean[][] = [];
  let safe = 0;
  let seed = Math.floor(Math.random() * 2147483646) + 1;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  return function row(index: number) {
    while (rows.length <= index) {
      const n = rows.length;
      const tiles = new Array<boolean>(SIDES).fill(true);
      if (n > 24) {
        const level = Math.min(1, n / 900);
        const gapChance = 0.12 + level * 0.38;
        for (let k = 0; k < SIDES; k += 1) if (rand() < gapChance) tiles[k] = false;
        if (rand() < 0.18) safe = (safe + (rand() < 0.5 ? 1 : -1) + SIDES) % SIDES;
        tiles[safe] = true;
        // A full gap to jump: one row early on, up to two later, never twice in a row.
        const previousWasGap = rows[n - 1]?.every((t) => !t) ?? false;
        if (n > 40 && !previousWasGap && rand() < 0.035 + level * 0.05) {
          tiles.fill(false);
          rows.push(tiles);
          if (level > 0.4 && rand() < 0.5) rows.push(new Array<boolean>(SIDES).fill(false));
          continue;
        }
      }
      rows.push(tiles);
    }
    return rows[index];
  };
}

type Game = {
  phase: Phase;
  z: number; // distance travelled (metres, positive)
  angle: number; // where around the tunnel the runner is (0 = bottom)
  height: number; // above the floor, toward the centre
  vy: number;
  speed: number;
  left: boolean;
  right: boolean;
  jumpQueued: boolean;
  cameraAngle: number;
};

// Loaded through R3F's loader (Suspense) so the material is built with its map.
function useTexture(src: string) {
  const base = useLoader(THREE.TextureLoader, src);
  return useMemo(() => {
    const texture = base.clone();
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    texture.needsUpdate = true;
    return texture;
  }, [base]);
}

// Lit stone tiles (they shade differently on every face of the tunnel, which is
// what gives it depth) plus a glowing rim on each tile's leading edge. Every
// edge that borders a gap gets a hot warning lip, so holes read from far away.
function Tunnel({ game, row, era }: { game: React.RefObject<Game>; row: (i: number) => boolean[]; era: number }) {
  const tiles = useRef<THREE.InstancedMesh>(null);
  const rims = useRef<THREE.InstancedMesh>(null);
  const lips = useRef<THREE.InstancedMesh>(null);
  const sideLips = useRef<THREE.InstancedMesh>(null);
  const stone = useTexture("/images/chronorok/tex-paving.webp");
  const matrix = useMemo(() => new THREE.Object3D(), []);
  const width = 2 * RADIUS * Math.tan(Math.PI / SIDES) - 0.1;
  const colours = ERAS[era % ERAS.length];

  // The instances only change when the runner crosses into a new row (or a new
  // tunnel starts), so they are rebuilt then rather than every frame. Only tiles
  // that exist are drawn: the mesh count is set to the number written.
  const built = useRef<{ base: number; row: typeof row | null }>({ base: Number.NaN, row: null });
  useFrame(() => {
    const mesh = tiles.current;
    const rim = rims.current;
    const lip = lips.current;
    const side = sideLips.current;
    if (!mesh || !rim || !lip || !side || !game.current) return;
    const base = Math.max(0, Math.floor(game.current.z / ROW) - 3);
    if (built.current.base === base && built.current.row === row) return;
    built.current = { base, row };
    let i = 0, l = 0, sl = 0;
    const place = (radius: number, a: number, x: number, y: number, z: number) => {
      matrix.position.set(Math.sin(a) * radius + x, -Math.cos(a) * radius + y, z);
      matrix.rotation.set(0, 0, a);
      matrix.updateMatrix();
      return matrix.matrix;
    };
    for (let index = base; index < base + VISIBLE_ROWS; index += 1) {
      const present = row(index);
      const deeperRow = row(index + 1);
      const nearerRow = index > 0 ? row(index - 1) : null;
      for (let k = 0; k < SIDES; k += 1) {
        if (!present[k]) continue;
        const a = k * FACE;
        mesh.setMatrixAt(i, place(RADIUS + 0.25, a, 0, 0, -index * ROW));
        rim.setMatrixAt(i, place(RADIUS - 0.02, a, 0, 0, -index * ROW + ROW / 2 - 0.08));
        i += 1;
        // A hot lip on every edge that borders a gap.
        if (!deeperRow[k]) lip.setMatrixAt(l++, place(RADIUS - 0.05, a, 0, 0, -index * ROW - ROW / 2 + 0.1));
        if (nearerRow && !nearerRow[k]) lip.setMatrixAt(l++, place(RADIUS - 0.05, a, 0, 0, -index * ROW + ROW / 2 - 0.1));
        const half = width / 2 - 0.08;
        for (let dir = -1; dir <= 1; dir += 2) {
          if (present[(k + dir + SIDES) % SIDES]) continue;
          side.setMatrixAt(sl++, place(RADIUS - 0.05, a, Math.cos(a) * half * dir, Math.sin(a) * half * dir, -index * ROW));
        }
      }
    }
    mesh.count = rim.count = i;
    lip.count = l;
    side.count = sl;
    for (const instanced of [mesh, rim, lip, side]) instanced.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <instancedMesh ref={tiles} args={[undefined, undefined, VISIBLE_ROWS * SIDES]} frustumCulled={false}>
        <boxGeometry args={[width, 0.5, ROW - 0.1]} />
        <meshStandardMaterial map={stone} color={colours.tile} roughness={0.75} metalness={0.15} />
      </instancedMesh>
      <instancedMesh ref={rims} args={[undefined, undefined, VISIBLE_ROWS * SIDES]} frustumCulled={false}>
        <boxGeometry args={[width, 0.06, 0.1]} />
        <meshBasicMaterial color={colours.edge} toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={lips} args={[undefined, undefined, VISIBLE_ROWS * SIDES * 2]} frustumCulled={false}>
        <boxGeometry args={[width, 0.14, 0.22]} />
        <meshBasicMaterial color="#ff3b2a" toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={sideLips} args={[undefined, undefined, VISIBLE_ROWS * SIDES * 2]} frustumCulled={false}>
        <boxGeometry args={[0.18, 0.14, ROW - 0.1]} />
        <meshBasicMaterial color="#ff3b2a" toneMapped={false} />
      </instancedMesh>
      {/* a glowing void outside the tunnel, seen through every hole */}
      <VoidGlow game={game} colour="#0b0620" />
    </>
  );
}

// The runner is the learner's own avatar (same model and outfit as the worlds).
const DEFAULT_TRAIL = "#ffd9a0";
function Runner({ game }: { game: React.RefObject<Game> }) {
  // The companion Chronorok's colour lights the runner and leaves a glowing trail (looks only).
  const trail = useCompanionColour(DEFAULT_TRAIL);
  const group = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const moving = useRef(false);
  const sprinting = useRef(true);
  useFrame(() => {
    const g = game.current;
    if (!group.current || !body.current || !g) return;
    const r = RADIUS - 0.95 - g.height;
    group.current.position.set(Math.sin(g.angle) * r, -Math.cos(g.angle) * r, -g.z);
    group.current.rotation.set(0, 0, g.angle);
    moving.current = g.phase === "playing" && g.height === 0;
    body.current.rotation.z = (g.left ? 0.18 : 0) + (g.right ? -0.18 : 0);
  });
  return (
    <group ref={group}>
      {/* feet on the floor; facing down the tunnel (-z) */}
      <group ref={body} position={[0, -0.95 + 0.73 * WORLD_AVATAR_SCALE, 0]} rotation={[0, Math.PI, 0]}>
        <group scale={WORLD_AVATAR_SCALE}>
          <TrialStudentAvatar movingRef={moving} sprintingRef={sprinting} />
        </group>
      </group>
      {/* The runner carries its own light, so nearby tiles glow. */}
      <pointLight position={[0, 1.6, -1.5]} intensity={40} distance={26} decay={1.6} color={trail} />
      <mesh position={[0, -0.93, 0.6]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.9, 2.6]} /><meshBasicMaterial color={trail} transparent opacity={trail === DEFAULT_TRAIL ? 0 : 0.55} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
    </group>
  );
}

function Stars() {
  const geometry = useMemo(() => {
    const p: number[] = [];
    let seed = 11;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 1400; i += 1) {
      const a = rand() * Math.PI * 2;
      const d = 40 + rand() * 160;
      p.push(Math.cos(a) * d, Math.sin(a) * d, -rand() * 400);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    return g;
  }, []);
  const points = useRef<THREE.Points>(null);
  const { camera } = useThree();
  useFrame(() => { if (points.current) points.current.position.z = camera.position.z; });
  return <points ref={points} geometry={geometry}><pointsMaterial color="#ffffff" size={1.6} sizeAttenuation={false} /></points>;
}

// A dim glowing shell outside the tunnel so holes show colour, not black.
function VoidGlow({ game, colour }: { game: React.RefObject<Game>; colour: string }) {
  const mesh = useRef<THREE.Mesh>(null);
  useFrame(() => { if (mesh.current && game.current) mesh.current.position.z = -game.current.z - 80; });
  return (
    <mesh ref={mesh} rotation={[Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[16, 16, 260, 24, 1, true]} />
      <meshBasicMaterial color={colour} transparent opacity={0.92} side={THREE.BackSide} toneMapped={false} fog={false} />
    </mesh>
  );
}

// A glowing nebula far outside the tunnel, seen through the gaps.
function Nebula({ colour }: { colour: string }) {
  const { camera } = useThree();
  const group = useRef<THREE.Group>(null);
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext("2d")!;
    const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, "rgba(255,255,255,.55)");
    g.addColorStop(0.4, "rgba(255,255,255,.18)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(canvas);
  }, []);
  useFrame(() => { if (group.current) group.current.position.z = camera.position.z; });
  return (
    <group ref={group}>
      {[[-60, 30, -180, 160], [70, -40, -220, 200], [0, 80, -260, 180], [-40, -70, -150, 140]].map(([x, y, z, size], index) => (
        <sprite key={index} position={[x, y, z]} scale={[size, size, 1]}>
          <spriteMaterial map={texture} color={colour} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
        </sprite>
      ))}
    </group>
  );
}

// The game loop: steps the run state held in a ref and moves the R3F camera each
// frame. Both are mutable by design (imperative per-frame updates).
/* eslint-disable react-hooks/immutability */
function Step({ game, row, onHud, onOver }: { game: React.RefObject<Game>; row: (i: number) => boolean[]; onHud: (hud: Hud) => void; onOver: (metres: number) => void }) {
  const { camera } = useThree();
  const lastHud = useRef(0);
  useFrame((_, rawDelta) => {
    const g = game.current;
    if (!g) return;
    const delta = Math.min(rawDelta, 1 / 30);
    if (g.phase === "playing") {
      g.speed = Math.min(MAX_SPEED, g.speed + delta * 0.32);
      g.z += g.speed * delta;
      if (g.left) g.angle -= TURN * delta;
      if (g.right) g.angle += TURN * delta;
      const grounded = g.height <= 0 && g.vy <= 0;
      if (g.jumpQueued && grounded) { g.vy = JUMP; }
      g.jumpQueued = false;
      g.vy += GRAVITY * delta;
      g.height += g.vy * delta;
      if (g.height <= 0) {
        const face = ((Math.round(g.angle / FACE) % SIDES) + SIDES) % SIDES;
        const under = row(Math.floor((g.z + ROW / 2) / ROW))[face];
        if (under && g.height > -0.6) { g.height = 0; g.vy = 0; }
        else if (g.height < -7) { g.phase = "over"; onOver(Math.floor(g.z)); }
      }
      const now = performance.now();
      if (now - lastHud.current > 120) {
        lastHud.current = now;
        onHud({ metres: Math.floor(g.z), era: Math.floor(g.z / ERA_LENGTH) });
      }
    }
    // The camera turns with the runner, so the side they stand on is always "down".
    g.cameraAngle += (g.angle - g.cameraAngle) * Math.min(1, delta * 8);
    const a = g.cameraAngle;
    const r = RADIUS - 3.9;
    camera.position.set(Math.sin(a) * r, -Math.cos(a) * r, -g.z + 7.5);
    camera.up.set(-Math.sin(a), Math.cos(a), 0);
    const lr = RADIUS - 2.2;
    camera.lookAt(Math.sin(a) * lr, -Math.cos(a) * lr, -g.z - 22);
  });
  return null;
}
/* eslint-enable react-hooks/immutability */

// The 3D scene, memoised so the score readout's updates don't re-render it.
const RunScene = memo(function RunScene({ game, row, era, onHud, onOver }: { game: React.RefObject<Game>; row: (i: number) => boolean[]; era: number; onHud: (hud: Hud) => void; onOver: (metres: number) => void }) {
  const colours = ERAS[era % ERAS.length];
  return (
    <GameCanvas camera={{ fov: 74, near: 0.1, far: 400, position: [0, -RADIUS + 3.9, 7.5] }} gl={{ antialias: true }}>
      <color attach="background" args={[colours.fog]} />
      <fog attach="fog" args={[colours.fog, 70, 210]} />
      <ambientLight intensity={0.8} />
      <hemisphereLight args={["#ffe6c8", "#3a2a4e", 1.1]} />
      {/* reflections for the avatar's outfit (rendered once, no external files) */}
      <Environment resolution={64} frames={1} background={false} environmentIntensity={0.7}>
        <Lightformer intensity={1.6} color="#fff2d6" position={[-6, 8, 4]} scale={[10, 10, 1]} />
        <Lightformer intensity={0.8} color="#cfe6ff" position={[6, 4, -6]} scale={[10, 10, 1]} />
      </Environment>
      <Stars />
      <Nebula colour={colours.edge} />
      <Suspense fallback={null}><Tunnel game={game} row={row} era={era} /></Suspense>
      <Runner game={game} />
      <Step game={game} row={row} onHud={onHud} onOver={onOver} />
    </GameCanvas>
  );
});

export default function ChronoRun({ backHref }: { backHref: string }) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("ready");
  const [hud, setHud] = useState<Hud>({ metres: 0, era: 0 });
  const [best, setBest] = useState(0);
  const [newBest, setNewBest] = useState(false);
  const [row, setRow] = useState(() => makeLevel());
  const game = useRef<Game>({ phase: "ready", z: 0, angle: 0, height: 0, vy: 0, speed: START_SPEED, left: false, right: false, jumpQueued: false, cameraAngle: 0 });

  useEffect(() => {
    try { queueMicrotask(() => setBest(Number(localStorage.getItem("lul:chronorok:chrono-run:best") ?? 0) || 0)); } catch { /* per device only */ }
  }, []);

  function start() {
    game.current = { phase: "playing", z: 0, angle: 0, height: 0, vy: 0, speed: START_SPEED, left: false, right: false, jumpQueued: false, cameraAngle: 0 };
    setRow(() => makeLevel()); // a new tunnel every run
    setHud({ metres: 0, era: 0 });
    setNewBest(false);
    setPhase("playing");
  }

  const over = useStableCallback((metres: number) => {
    setPhase("over");
    setHud((current) => ({ ...current, metres }));
    if (metres > best) {
      setBest(metres);
      setNewBest(true);
      try { localStorage.setItem("lul:chronorok:chrono-run:best", String(metres)); } catch { /* per device only */ }
      void submitGameBest("chrono-run", metres).catch(() => undefined);
      cheerCompanion();
    }
  });

  useEffect(() => {
    const keys = (down: boolean) => (event: KeyboardEvent) => {
      const g = game.current;
      const key = event.key.toLowerCase();
      if (["arrowleft", "a"].includes(key)) { g.left = down; event.preventDefault(); }
      if (["arrowright", "d"].includes(key)) { g.right = down; event.preventDefault(); }
      if ([" ", "arrowup", "w"].includes(key)) {
        event.preventDefault();
        if (down) {
          if (g.phase === "playing") g.jumpQueued = true;
          else if (!event.repeat) start();
        }
      }
      if (down && key === "escape") router.push(backHref);
    };
    const onDown = keys(true), onUp = keys(false);
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    return () => { window.removeEventListener("keydown", onDown); window.removeEventListener("keyup", onUp); };
  }, [backHref, router]);

  // Touch: hold the left or right third to move, tap the middle to jump.
  function touch(down: boolean, event: React.PointerEvent) {
    if (event.pointerType === "mouse") return;
    const g = game.current;
    if (!down) { g.left = false; g.right = false; return; }
    if (g.phase !== "playing") return;
    const x = event.clientX / window.innerWidth;
    if (x < 0.33) g.left = true;
    else if (x > 0.67) g.right = true;
    else g.jumpQueued = true;
  }

  const era = ERAS[hud.era % ERAS.length];

  return (
    <main
      className="chronoGame fixed inset-0 select-none overflow-hidden bg-black font-sans text-white"
      style={{ touchAction: "none" }}
      onPointerDown={(event) => touch(true, event)}
      onPointerUp={(event) => touch(false, event)}
      onPointerCancel={(event) => touch(false, event)}
    >
      <RunScene game={game} row={row} era={hud.era} onHud={setHud} onOver={over} />
      <GameHeader backHref={backHref} title={`CHRONO RUN · ${era.name.toUpperCase()}`} accent={era.edge} value={`${hud.metres.toLocaleString("en-AU")} m`} sub={`Best ${best.toLocaleString("en-AU")} m`} />

      {phase !== "playing" ? (
        <div className="absolute inset-0 z-20 grid place-items-center bg-black/45 p-6">
          <div className="chronoGlass w-[min(460px,92vw)] rounded-3xl p-7 text-center">
            {phase === "ready" ? (
              <>
                <p className="font-display text-xs font-black tracking-[0.2em] text-[#7ff0ff]">THE RIFT PORTAL</p>
                <h1 className="chronoTitle mt-1 text-4xl">Chrono Run</h1>
                <p className="mt-2 font-bold text-[#f3ead9]">Run onto the walls and the tunnel turns with you. Jump the gaps. It keeps getting faster.</p>
                <ul className="mt-4 space-y-1 text-sm font-bold text-[#e8dcc8]">
                  <li><kbd>←</kbd> <kbd>→</kbd> move · <kbd>Space</kbd> jump</li>
                  <li>Tablet: hold left or right side to move, tap the middle to jump</li>
                </ul>
              </>
            ) : (
              <>
                <p className="font-display text-xs font-black tracking-[0.2em] text-[#ffd76a]">{newBest ? "NEW BEST!" : "LOST IN TIME"}</p>
                <h1 className="chronoTitle mt-1 text-5xl">{hud.metres.toLocaleString("en-AU")} m</h1>
                <p className="mt-1 font-bold text-[#f3ead9]">Reached {era.name} · Best {best.toLocaleString("en-AU")} m</p>
              </>
            )}
            <button type="button" onClick={start} className="mt-5 inline-flex h-14 items-center gap-2 rounded-full bg-white px-8 font-display text-[15px] font-black text-[#16121f]">
              {phase === "ready" ? "RUN" : <><RotateCcw className="h-4 w-4" />RUN AGAIN</>}<kbd className="ml-1">Space</kbd>
            </button>
            <div className="mt-3"><button type="button" onClick={() => router.push(backHref)} className="chronoGlass h-12 rounded-full px-5 font-display text-sm font-black">BACK TO CHRONOROK</button></div>
          </div>
        </div>
      ) : null}

      {phase === "playing" ? (
        <div className="chronoTouch pointer-events-none absolute inset-x-0 bottom-5 flex justify-between px-6 opacity-70">
          <span className="chronoGlass grid h-14 w-14 place-items-center rounded-full"><ArrowLeft /></span>
          <span className="chronoGlass grid h-14 w-14 place-items-center rounded-full"><ArrowUp /></span>
          <span className="chronoGlass grid h-14 w-14 place-items-center rounded-full"><ArrowRight /></span>
        </div>
      ) : null}

      <style>{GAME_STYLES}</style>
    </main>
  );
}
