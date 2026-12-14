"use client";
// Play places preview (review only): try each playable city place on its own, outside the hub.
// Pick a place and a level, look around, then PLAY: the place takes over the camera until it's done.
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { Suspense, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { WorldTouchControls } from "@/components/world3d/WorldTouchControls";
import { EMPTY_WORLD_MOVE_INPUT, type WorldMoveInput } from "@/components/world3d/SharedWorldPlayer";
import { PLAY_PLACES } from "@/components/world3d/play-places";
import { PlayExplorer, type PlayLevel } from "@/components/world3d/play-places/play-kit";
import { PlayHudPanel, usePlayInput } from "@/components/world3d/play-places/play-hud";

const LEVELS: readonly PlayLevel[] = [1, 2, 3, 4];

function Lights({ night, span }: { night: boolean; span: number }) {
  const half = Math.max(30, span);
  return (
    <>
      <hemisphereLight args={night ? ["#8fa6e8", "#24382a", 0.75] : ["#d9efff", "#38522f", 0.75]} />
      <ambientLight intensity={night ? 0.12 : 0.2} color={night ? "#8fa6ff" : "#fff3da"} />
      <directionalLight position={[-span * 0.6, span * 1.1, span * 0.8]} intensity={night ? 0.95 : 1.85} color={night ? "#b4c6ff" : "#ffe1ad"} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-half} shadow-camera-right={half} shadow-camera-top={half} shadow-camera-bottom={-half} shadow-camera-near={1} shadow-camera-far={span * 5} shadow-bias={-0.0004} shadow-normalBias={0.05} />
    </>
  );
}

/** Grass all round and a street along the front of the plot, as in the hub. */
function Street({ w, d, night }: { w: number; d: number; night: boolean }) {
  const roadZ = d / 2 + 4.6, len = Math.max(120, w * 3);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow><planeGeometry args={[1200, 1200]} /><meshStandardMaterial color={night ? "#3d5e38" : "#6aa84f"} roughness={1} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, roadZ]} receiveShadow><planeGeometry args={[len, 6]} /><meshStandardMaterial color="#4a4f57" roughness={0.9} /></mesh>
      <mesh position={[0, 0.06, d / 2 + 1]} receiveShadow><boxGeometry args={[len, 0.12, 2.2]} /><meshStandardMaterial color="#d9d4c9" roughness={0.95} /></mesh>
    </group>
  );
}

const button = (on: boolean): React.CSSProperties => ({ border: "none", borderRadius: 999, padding: "8px 14px", fontWeight: 800, fontSize: 14, cursor: "pointer", background: on ? "#83E300" : "rgba(255,255,255,.14)", color: on ? "#111" : "#fff" });

export default function PlayPlacesPreview() {
  const [index, setIndex] = useState(0);
  const [level, setLevel] = useState<PlayLevel>(4);
  const [night, setNight] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [move, setMove] = useState<WorldMoveInput>(EMPTY_WORLD_MOVE_INPUT);
  const moveInputRef = useRef<WorldMoveInput>(EMPTY_WORLD_MOVE_INPUT);
  const { actionRef, actionHeldRef, hudRef } = usePlayInput(playing);
  const place = PLAY_PLACES[index];
  const [w, d] = place.plot;
  const area = place.area?.(level) ?? { centre: [0, 0] as const, size: place.plot };
  const [cx, cz] = area.centre;
  const span = Math.max(area.size[0], area.size[1]);
  // Shadows cover what is in use at this level (centred on the origin, where the light points).
  const shadowSpan = Math.max(Math.abs(cx) + area.size[0] / 2, Math.abs(cz) + area.size[1] / 2) * 2;

  useEffect(() => { moveInputRef.current = move; }, [move]);

  function stop() { setPlaying(false); setMove(EMPTY_WORLD_MOVE_INPUT); }
  const Play = place.Play;
  const Model = place.Model;

  return (
    <main data-world3d-root style={{ position: "fixed", inset: 0, background: night ? "#0b1430" : "#8fc7ee", fontFamily: "Montserrat, system-ui, sans-serif", userSelect: "none", WebkitUserSelect: "none", touchAction: "none" }}>
      <Canvas key={`${place.key}-${level}-${night}`} shadows="percentage" dpr={[1, 2]} camera={{ fov: 50, near: 0.1, far: 3000, position: [cx + span * 0.9, span * 0.75, cz + span * 1.1] }} gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.06 }} style={{ position: "absolute", inset: 0 }}>
        <color attach="background" args={[night ? "#0b1430" : "#9fd0f0"]} />
        <fog attach="fog" args={[night ? "#0b1430" : "#9fd0f0", span * 4, span * 14]} />
        <Lights night={night} span={shadowSpan / 2 + 20} />
        <Street w={w} d={d} night={night} />
        <Suspense fallback={null}><Model level={level} night={night} playing={playing} /></Suspense>
        {playing
          ? <Suspense fallback={null}><Play level={level} night={night} moveInputRef={moveInputRef} actionRef={actionRef} actionHeldRef={actionHeldRef} hudRef={hudRef} onDone={stop} /></Suspense>
          : <>
            <PlayExplorer position={[-w / 2 - 1.6, 0, d / 2 + 0.6]} rotationY={Math.PI * 0.8} />
            <OrbitControls target={[cx, 2, cz]} maxPolarAngle={Math.PI / 2.05} />
          </>}
      </Canvas>

      <div style={{ position: "absolute", left: 12, right: 12, top: 12, display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", zIndex: 3 }}>
        <span style={{ color: "#fff", fontWeight: 900, letterSpacing: 1, marginRight: 6, textShadow: "0 1px 4px rgba(0,0,0,.5)" }}>PLAY PLACES <span style={{ color: "#83E300" }}>PREVIEW</span></span>
        {PLAY_PLACES.map((p, i) => <button key={p.key} type="button" style={button(i === index)} onClick={() => { stop(); setIndex(i); }}>{p.name}</button>)}
      </div>
      <div style={{ position: "absolute", left: 12, top: 58, display: "flex", gap: 8, zIndex: 3 }}>
        {LEVELS.map((l) => <button key={l} type="button" style={button(l === level)} onClick={() => { stop(); setLevel(l); }}>L{l}</button>)}
        <button type="button" style={button(night)} onClick={() => { stop(); setNight(!night); }}>{night ? "Night" : "Day"}</button>
      </div>
      {playing
        ? <PlayHudPanel title={place.name} subtitle={`Level ${level}: ${place.levels[level - 1]}`} hudRef={hudRef} actionRef={actionRef} actionHeldRef={actionHeldRef} onExit={stop} top={104} />
        : <>
          <div style={{ position: "absolute", left: 12, top: 104, maxWidth: 520, background: "rgba(13,13,13,.78)", color: "#fff", borderRadius: 12, padding: "8px 12px", zIndex: 3 }}>
            <div style={{ fontWeight: 900, fontSize: 18 }}>{place.name} <span style={{ fontWeight: 600, fontSize: 13, opacity: 0.8 }}>· Level {level}: {place.levels[level - 1]}</span></div>
            <div style={{ fontSize: 13, marginTop: 2 }}>{place.play}</div>
          </div>
          <button type="button" onClick={() => setPlaying(true)} style={{ ...button(true), position: "absolute", right: 20, bottom: 24, padding: "14px 26px", fontSize: 18, zIndex: 4 }}>PLAY</button>
        </>}
      {playing ? <WorldTouchControls input={move} onChange={setMove} /> : null}
    </main>
  );
}
