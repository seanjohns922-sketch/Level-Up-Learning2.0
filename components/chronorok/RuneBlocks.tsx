"use client";

import { useFrame, useLoader, useThree } from "@react-three/fiber";
import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import * as THREE from "three";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, RotateCcw } from "lucide-react";
import { GAME_STYLES, GameCard, GameHeader, LevelPicker } from "@/components/chronorok/GameChrome";
import { GameCanvas } from "@/components/chronorok/GameCanvas";
import { FxBursts, FxLayer, FxStillCamera, useGameFx } from "@/components/chronorok/GameFx";
import { RUNE_LEVELS, cells, parseLevel, solve, step, solid, type BlockState, type Dir } from "@/lib/chronorok/rune-blocks";
import { chronoSounds } from "@/lib/audio/chronorok-sfx";
import { cheerCompanion, submitGameBest, useCompanionColour } from "@/lib/chronorok-cards";

/** Rune Blocks: roll the rune stone onto the portal, standing up. Twelve
 *  puzzles, each checked solvable; stars for finishing in few rolls. */

/* Animated meshes are R3F-owned Three objects updated each frame. */
 

const PROGRESS_KEY = "lul:chronorok:rune-blocks:progress";
type Progress = { unlocked: number; stars: Record<number, number> };

function readProgress(): Progress {
  try { return { unlocked: 1, stars: {}, ...JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? "{}") }; } catch { return { unlocked: 1, stars: {} }; }
}

function poseOf(s: BlockState) {
  if (s.o === "up") return { pos: new THREE.Vector3(s.x, 1, s.z), rot: new THREE.Euler(0, 0, 0) };
  if (s.o === "x") return { pos: new THREE.Vector3(s.x + 0.5, 0.5, s.z), rot: new THREE.Euler(0, 0, Math.PI / 2) };
  return { pos: new THREE.Vector3(s.x, 0.5, s.z + 0.5), rot: new THREE.Euler(Math.PI / 2, 0, 0) };
}

function useTex(src: string) {
  const base = useLoader(THREE.TextureLoader, src);
  return useMemo(() => { const t = base.clone(); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; }, [base]);
}

/** One kind of square drawn as a single instanced mesh: `place` writes a square's matrix (and colour). */
function useSquares(count: number, place: (mesh: THREE.InstancedMesh, dummy: THREE.Object3D) => number) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m) return;
    m.count = place(m, dummy);
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });
  return [mesh, [undefined, undefined, Math.max(1, count)]] as const;
}

const TOP_COLOURS: Record<string, string> = { b: "#9fe8ff", B: "#9fe8ff", G: "#2a1640" };
const PAVING = "#f0dcb6";

// The board's squares are drawn as a few instanced meshes (stone tops, crumbling tops, the rock under
// them), not two or three meshes per square, so a board costs a handful of draw calls instead of ~100.
// Switches, the portal and closed bridges are few and stay ordinary meshes.
function Board({ rows, bridgesOpen }: { rows: string[]; bridgesOpen: boolean }) {
  const paving = useTex("/images/chronorok/tex-paving.webp");
  const rock = useTex("/images/chronorok/tex-rock.webp");
  const cellsList = useMemo(() => {
    const out: Array<{ x: number; z: number; ch: string }> = [];
    rows.forEach((row, z) => [...row].forEach((ch, x) => { if (ch !== ".") out.push({ x, z, ch }); }));
    return out;
  }, [rows]);
  const standing = cellsList.filter(({ ch }) => solid(ch, bridgesOpen));
  const colour = useMemo(() => new THREE.Color(), []);
  const [topsRef, topsArgs] = useSquares(cellsList.length, (mesh, dummy) => {
    let n = 0;
    for (const { x, z, ch } of standing) {
      if (ch === "c") continue;
      dummy.position.set(x, -0.15, z); dummy.updateMatrix();
      mesh.setMatrixAt(n, dummy.matrix);
      mesh.setColorAt(n, colour.set(TOP_COLOURS[ch] ?? PAVING));
      n += 1;
    }
    return n;
  });
  const [crumblingRef, crumblingArgs] = useSquares(cellsList.length, (mesh, dummy) => {
    let n = 0;
    for (const { x, z, ch } of standing) {
      if (ch !== "c") continue;
      dummy.position.set(x, -0.15, z); dummy.updateMatrix();
      mesh.setMatrixAt(n++, dummy.matrix);
    }
    return n;
  });
  const [underRef, underArgs] = useSquares(cellsList.length, (mesh, dummy) => {
    let n = 0;
    for (const { x, z } of standing) { dummy.position.set(x, -0.75, z); dummy.updateMatrix(); mesh.setMatrixAt(n++, dummy.matrix); }
    return n;
  });
  return (
    <group>
      <instancedMesh ref={topsRef} args={topsArgs} frustumCulled={false} receiveShadow castShadow><boxGeometry args={[0.96, 0.3, 0.96]} /><meshStandardMaterial map={paving} roughness={0.8} /></instancedMesh>
      <instancedMesh ref={crumblingRef} args={crumblingArgs} frustumCulled={false} receiveShadow castShadow><boxGeometry args={[0.96, 0.3, 0.96]} /><meshStandardMaterial map={rock} color="#ff9a3a" roughness={0.8} /></instancedMesh>
      <instancedMesh ref={underRef} args={underArgs} frustumCulled={false}><boxGeometry args={[0.9, 0.9, 0.9]} /><meshStandardMaterial map={rock} color="#9a7458" roughness={1} /></instancedMesh>
      {cellsList.map(({ x, z, ch }) => {
        const isBridge = ch === "b" || ch === "B";
        if (isBridge && !solid(ch, bridgesOpen)) return <mesh key={`${x},${z}`} position={[x, -0.12, z]}><boxGeometry args={[0.94, 0.06, 0.94]} /><meshBasicMaterial color="#3ee6ff" transparent opacity={0.18} /></mesh>;
        if (ch === "s" || ch === "h") return <mesh key={`${x},${z}`} position={[x, 0.01, z]}><cylinderGeometry args={[ch === "h" ? 0.32 : 0.24, ch === "h" ? 0.32 : 0.24, 0.06, 24]} /><meshBasicMaterial color={ch === "h" ? "#ffd76a" : "#7ff0ff"} toneMapped={false} /></mesh>;
        if (ch === "G") return (
          <group key={`${x},${z}`} position={[x, -0.15, z]}>
            <mesh position={[0, 0.16, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.26, 0.42, 32]} /><meshBasicMaterial color="#c98aff" toneMapped={false} /></mesh>
            <mesh position={[0, 1.6, 0]}><cylinderGeometry args={[0.38, 0.38, 3, 24, 1, true]} /><meshBasicMaterial color="#b26cff" transparent opacity={0.28} side={THREE.DoubleSide} toneMapped={false} /></mesh>
            <pointLight position={[0, 1, 0]} intensity={6} distance={5} color="#c79bff" />
          </group>
        );
        return null;
      })}
    </group>
  );
}

const DEFAULT_RUNE_GLOW = "#5a3200";
/** How far the stone sinks (drop units; it falls drop² metres) before frames stop. */
const FALL_OUT_OF_SIGHT = 20;
function Stone({ state, falling, won }: { state: BlockState; falling: boolean; won: boolean }) {
  const glow = useCompanionColour(DEFAULT_RUNE_GLOW);
  const group = useRef<THREE.Group>(null);
  const runeMap = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 128; canvas.height = 256;
    const ctx = canvas.getContext("2d")!;
    const g = ctx.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, "#f4c870"); g.addColorStop(1, "#c4893a");
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 256);
    ctx.strokeStyle = "#fff0c0"; ctx.lineWidth = 6; ctx.strokeRect(8, 8, 112, 240);
    ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(64, 40); ctx.lineTo(64, 216); ctx.moveTo(30, 90); ctx.lineTo(98, 160); ctx.moveTo(98, 90); ctx.lineTo(30, 160); ctx.stroke();
    const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; return t;
  }, []);
  const target = useRef(poseOf(state));
  const targetQuaternion = useMemo(() => new THREE.Quaternion(), []);
  const drop = useRef(0);
  const resting = useRef(true);
  // The board only renders on demand (it is still between rolls): the stone asks
  // for frames while it rolls, falls or sinks, and stops once it has settled.
  const invalidate = useThree((three) => three.invalidate);
  useEffect(() => { target.current = poseOf(state); drop.current = 0; invalidate(); }, [state, invalidate]);
  useEffect(() => { if (falling || won) invalidate(); }, [falling, won, invalidate]);
  useFrame((_, rawDelta) => {
    const g = group.current;
    if (!g) return;
    // The clock runs on while the board is still, so a roll's first frame counts as one frame.
    const delta = resting.current ? 1 / 60 : Math.min(rawDelta, 1 / 30);
    const k = Math.min(1, delta * 14);
    targetQuaternion.setFromEuler(target.current.rot);
    g.position.lerp(target.current.pos, k);
    g.quaternion.slerp(targetQuaternion, k);
    if (falling || won) { drop.current += delta * (won ? 3 : 9); g.position.y = target.current.pos.y - drop.current * drop.current; }
    const moving = falling || won ? drop.current < FALL_OUT_OF_SIGHT : g.position.distanceToSquared(target.current.pos) > 1e-6 || g.quaternion.angleTo(targetQuaternion) > 1e-3;
    resting.current = !moving;
    if (moving) invalidate();
  });
  return (
    <group ref={group}>
      <mesh castShadow><boxGeometry args={[0.92, 1.92, 0.92]} /><meshStandardMaterial map={runeMap} roughness={0.35} metalness={0.3} emissive={glow} emissiveIntensity={glow === DEFAULT_RUNE_GLOW ? 0.35 : 0.5} /></mesh>
    </group>
  );
}

const DUST = "#f0dcb6";

export default function RuneBlocks({ backHref }: { backHref: string }) {
  const router = useRouter();
  const fx = useGameFx();
  const [progress, setProgress] = useState<Progress>({ unlocked: 1, stars: {} });
  const [levelIndex, setLevelIndex] = useState<number | null>(null);
  const [state, setState] = useState<BlockState>({ x: 0, z: 0, o: "up" });
  const [bridgesOpen, setBridgesOpen] = useState(false);
  const [moves, setMoves] = useState(0);
  const [status, setStatus] = useState<"playing" | "fall" | "crumble" | "win">("playing");
  const [improved, setImproved] = useState(false);
  const pars = useMemo(() => RUNE_LEVELS.map((level) => solve(level) ?? 99), []);

  useEffect(() => { queueMicrotask(() => setProgress(readProgress())); }, []);

  const level = levelIndex === null ? null : RUNE_LEVELS[levelIndex];
  const parsed = useMemo(() => (level ? parseLevel(level) : null), [level]);
  const par = levelIndex === null ? 0 : pars[levelIndex];
  const starsFor = (count: number, levelPar: number) => (count <= levelPar ? 3 : count <= Math.ceil(levelPar * 1.5) ? 2 : 1);

  const restart = useCallback(() => {
    if (!parsed) return;
    fx.reset();
    setState(parsed.start); setBridgesOpen(false); setMoves(0); setStatus("playing");
  }, [fx, parsed]);

  function startLevel(index: number) {
    const p = parseLevel(RUNE_LEVELS[index]);
    fx.reset();
    chronoSounds.go();
    setLevelIndex(index); setState(p.start); setBridgesOpen(false); setMoves(0); setStatus("playing");
  }

  const move = useCallback((dir: Dir) => {
    if (!parsed || status !== "playing") return;
    const result = step(parsed.rows, state, dir, bridgesOpen);
    setState(result.state); setBridgesOpen(result.bridgesOpen); setMoves((m) => m + 1);
    const under = cells(result.state);
    if (result.outcome === "fall" || result.outcome === "crumble") {
      setStatus(result.outcome);
      window.setTimeout(() => restart(), 900);
      if (result.outcome === "crumble") {
        chronoSounds.crumble();
        fx.shake(0.35);
        fx.pop("THE STONE CRUMBLED!", "#ffb070");
        for (const [x, z] of under) fx.burst(x, 0.1, z, "#ff9a3a", { count: 26, speed: 3, up: 1, gravity: -8, life: 0.9 });
      } else {
        chronoSounds.fall();
        fx.shake(0.15);
        fx.pop("FELL INTO THE MIST!", "#ffd0e0");
        for (const [x, z] of under) fx.burst(x, -0.3, z, "#ffd0f0", { count: 14, speed: 1.6, up: -1, gravity: -2, life: 1 });
      }
      return;
    }
    chronoSounds.roll(result.state.o === "up");
    if (result.state.o === "up") fx.shake(0.06);
    for (const [x, z] of under) fx.burst(x, 0.05, z, DUST, { count: 6, speed: 1.8, up: 0.6, gravity: -3, life: 0.3 });
    if (result.bridgesOpen !== bridgesOpen) {
      chronoSounds.bridge(result.bridgesOpen);
      fx.pop("SWITCH!", "#7ff0ff", "the glass bridges moved");
      parsed.rows.forEach((row, z) => [...row].forEach((ch, x) => { if (ch === "b" || ch === "B") fx.burst(x, 0.1, z, "#7ff0ff", { count: 5, speed: 1.4, up: 1.6, gravity: 0, life: 0.7 }); }));
    }
    if (result.outcome === "win" && levelIndex !== null) {
      setStatus("win");
      fx.markEnd();
      chronoSounds.finish();
      fx.flash("#c79bff", 0.3, 500);
      fx.punch(-4);
      for (let n = 0; n < 3; n += 1) fx.burst(result.state.x, 0.4 + n * 0.6, result.state.z, n === 1 ? "#ffd76a" : "#c79bff", { count: 18, speed: 2.4, up: 2.5, gravity: 3, life: 1.3 });
      const earned = starsFor(moves + 1, par);
      const before = progress.stars[levelIndex] ?? 0;
      const next: Progress = { unlocked: Math.max(progress.unlocked, levelIndex + 2), stars: { ...progress.stars, [levelIndex]: Math.max(before, earned) } };
      setProgress(next);
      setImproved(earned > before && before > 0);
      try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(next)); } catch { /* per device only */ }
      if (earned > before) {
        void submitGameBest("rune-blocks", Object.values(next.stars).reduce((sum, n) => sum + n, 0)).catch(() => undefined);
        cheerCompanion();
      }
    }
  }, [bridgesOpen, fx, levelIndex, moves, par, parsed, progress, restart, state, status]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const map: Record<string, Dir> = { arrowleft: "left", a: "left", arrowright: "right", d: "right", arrowup: "up", w: "up", arrowdown: "down", s: "down" };
      const k = event.key.toLowerCase();
      if (map[k] && levelIndex !== null) { event.preventDefault(); if (!event.repeat) move(map[k]); }
      if (k === "r" && levelIndex !== null) restart();
      if (k === "escape") { if (levelIndex !== null) setLevelIndex(null); else router.push(backHref); }
      if (k === " " && status === "win" && levelIndex !== null && levelIndex + 1 < RUNE_LEVELS.length && fx.settled()) { event.preventDefault(); startLevel(levelIndex + 1); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Swipe to roll on a tablet.
  const swipe = useRef<{ x: number; y: number } | null>(null);
  function onPointerUp(event: React.PointerEvent) {
    const s = swipe.current; swipe.current = null;
    if (!s || event.pointerType === "mouse") return;
    const dx = event.clientX - s.x, dy = event.clientY - s.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 30) return;
    move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
  }

  const centre = parsed ? new THREE.Vector3((parsed.width - 1) / 2, 0, (parsed.depth - 1) / 2) : new THREE.Vector3();
  const size = parsed ? Math.max(parsed.width, parsed.depth) : 10;
  const totalStars = Object.values(progress.stars).reduce((sum, n) => sum + n, 0);
  const earned = starsFor(moves, par);

  return (
    <main className="chronoGame fixed inset-0 select-none overflow-hidden font-sans text-white" style={{ touchAction: "none", background: "linear-gradient(180deg,#3b2a7a 0%,#8a5ac8 55%,#f0a6d8 100%)" }}
      onPointerDown={(e) => { swipe.current = { x: e.clientX, y: e.clientY }; }} onPointerUp={onPointerUp}>
      {parsed ? (
        <GameCanvas frameloop="demand" shadows camera={{ fov: 40, position: [centre.x + size * 0.9, size * 1.25, centre.z + size * 1.35] }} onCreated={({ camera }) => camera.lookAt(centre)} key={levelIndex}>
          <ambientLight intensity={0.55} />
          <hemisphereLight args={["#ffffff", "#5a3a8a", 0.6]} />
          <directionalLight position={[centre.x + 8, 16, centre.z + 6]} intensity={2.2} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-14} shadow-camera-right={14} shadow-camera-top={14} shadow-camera-bottom={-14} />
          <Suspense fallback={null}>
            <Board rows={parsed.rows} bridgesOpen={bridgesOpen} />
            <Stone state={state} falling={status === "fall" || status === "crumble"} won={status === "win"} />
          </Suspense>
          <FxBursts fx={fx} size={0.3} />
          <FxStillCamera fx={fx} />
        </GameCanvas>
      ) : null}
      {parsed ? <FxLayer fx={fx} /> : null}

      {level && levelIndex !== null ? (
        <>
          <GameHeader backHref={backHref} title={`RUNE BLOCKS · LEVEL ${levelIndex + 1} · ${level.name.toUpperCase()}`} accent="#e2c6ff" value={`${moves} roll${moves === 1 ? "" : "s"}`} sub={`3 stars in ${par} or fewer`} pulse={moves} />
          <div className="absolute bottom-5 left-5 z-10 flex gap-2">
            <button type="button" onClick={() => setLevelIndex(null)} className="chronoGlass chronoPress h-12 rounded-full px-5 font-display text-[13px] font-black">LEVELS</button>
            <button type="button" onClick={restart} className="chronoGlass chronoPress flex h-12 items-center gap-2 rounded-full px-5 font-display text-[13px] font-black"><RotateCcw className="h-4 w-4" />RESTART <kbd>R</kbd></button>
          </div>
          <div className="chronoTouch absolute bottom-5 right-5 z-10 grid grid-cols-3 gap-1.5">
            <span />
            <button type="button" onClick={() => move("up")} className="chronoGlass grid h-14 w-14 place-items-center rounded-2xl active:scale-95" aria-label="Roll up"><ArrowUp /></button>
            <span />
            <button type="button" onClick={() => move("left")} className="chronoGlass grid h-14 w-14 place-items-center rounded-2xl active:scale-95" aria-label="Roll left"><ArrowLeft /></button>
            <button type="button" onClick={() => move("down")} className="chronoGlass grid h-14 w-14 place-items-center rounded-2xl active:scale-95" aria-label="Roll down"><ArrowDown /></button>
            <button type="button" onClick={() => move("right")} className="chronoGlass grid h-14 w-14 place-items-center rounded-2xl active:scale-95" aria-label="Roll right"><ArrowRight /></button>
          </div>
          {status === "win" ? (
            <GameCard key={levelIndex} tone={improved ? "best" : "win"} kicker={improved ? "NEW BEST!" : "PORTAL OPENED"} title={`Level ${levelIndex + 1} cleared!`} stars={earned} delay={900} backHref={backHref}
              body={<p>{moves} rolls · best possible {par}</p>}
              actions={[
                levelIndex + 1 < RUNE_LEVELS.length
                  ? { label: "NEXT LEVEL", icon: "next", primary: true, hint: "Space", onClick: () => startLevel(levelIndex + 1) }
                  : { label: "ALL LEVELS DONE!", icon: "levels", primary: true, onClick: () => setLevelIndex(null) },
                { label: "TRY AGAIN", icon: "retry", hint: "R", onClick: restart },
                { label: "LEVELS", icon: "levels", onClick: () => setLevelIndex(null) },
              ]} />
          ) : null}
        </>
      ) : (
        <div className="absolute inset-0 overflow-y-auto p-5">
          <GameHeader backHref={backHref} title="RUNE BLOCKS · THE RUNE GATE" accent="#e2c6ff" value={`${totalStars} ★`} sub={`of ${RUNE_LEVELS.length * 3} stars`} />
          <LevelPicker unit="Level" heading="Rune Blocks" onPick={startLevel}
            intro={<>Roll the rune stone into the portal, standing up. Don&apos;t let it fall off the edge. Orange stone crumbles if you stand on it; switches open the glass bridges.</>}
            controls={<><kbd>←</kbd> <kbd>↑</kbd> <kbd>→</kbd> <kbd>↓</kbd> roll · <kbd>R</kbd> restart · Tablet: swipe</>}
            choices={RUNE_LEVELS.map((lv, i) => ({ name: lv.name, locked: i + 1 > progress.unlocked, stars: progress.stars[i] ?? 0 }))} />
        </div>
      )}
      <style>{GAME_STYLES}</style>
    </main>
  );
}
