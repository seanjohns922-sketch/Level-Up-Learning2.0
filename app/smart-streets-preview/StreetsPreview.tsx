"use client";
// MOCKUP for Sean's review (branch city/smart-streets-2026-12-04): smart streets in the real hub.
// Nothing here is live. ?board=before|after|messy|draw  ?view=city|foot|corner|top|...  ?road=A|B|C
// ?kerb=A|B|C  ?night=1  ?level=1-4 (homes)  ?lamp=1-4  ?ui=0 (clean screenshot)  ?tags=1 (name tags)
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, OrbitControls } from "@react-three/drei";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { CentralWorldEnvironment } from "@/components/world3d/CentralWorldEnvironment";
import { HubNightGlow, HubSkyLights } from "@/components/world3d/HubNight";
import { TrialStudentAvatar } from "@/components/world3d/SharedWorldPlayer";
import { PremiumHomeWorldContext } from "@/components/world3d/premium-homes/PremiumHomeContext";
import { SkateKitWorldContext } from "@/components/world3d/premium-items/SkatePieces";
import { RaceKitWorldContext } from "@/components/world3d/premium-items/RacePieces";
import { Car, CarWorldContext } from "@/components/world3d/premium-items/RoadsAndCars";
import { SmartStreets, ROAD_LOOKS, KERB_LOOKS } from "@/components/world3d/smart-streets/SmartStreets";
import { PREMIUM_HOME_STYLES, type PremiumHomeLevel, type PremiumHomeStyle } from "@/lib/world3d/premium-homes";
import { WORLD_AVATAR_SCALE, WORLD_AVATAR_SCALE_OFFSET } from "@/lib/world3d/world-scale";
import { STREET_CELL, cellClass, cellKey, tidyRoadStroke, type StrokeResult } from "@/lib/world3d/smart-streets";
import type { CentralWorldGroundTile } from "@/lib/world3d/central-world-layout";
import type { CarStyle } from "@/lib/world3d/cars";
import { ITEMS_BY_ID, TOWN_ROADS, paintRuns, townAfter, townBefore, type Town } from "./demo-town";
import { MESSY_CASES, messyTown } from "./messy-cases";

type View = { pos: [number, number, number]; look: [number, number, number]; fov?: number };
export const VIEWS: Record<string, View> = {
  city: { pos: [58, 72, 150], look: [2, 0, 60], fov: 42 },
  city2: { pos: [-88, 64, 140], look: [-2, 0, 62], fov: 42 },
  corner: { pos: [-2, 30, 98], look: [-24, 0, 66], fov: 45 },
  homes: { pos: [74, 26, 92], look: [44, 2, 64], fov: 45 },
  culdesac: { pos: [96, 40, 120], look: [72, 0, 84], fov: 42 },
  top: { pos: [2, 175, 66.1], look: [2, 0, 66], fov: 40 },
  foot: { pos: [-62, 3.6, 70.5], look: [-30, 2.4, 66.5], fov: 55 },
  foot2: { pos: [62, 2.9, 61.5], look: [30, 2.6, 63.5], fov: 55 },
  // Messy cases (laid out east of the town).
  messy: { pos: [4, 105, 150], look: [2, 0, 64], fov: 44 },
  bridge: { pos: [78, 16, 84], look: [46, 0, 56], fov: 45 },
  junction: { pos: [-30, 22, 82], look: [-48, 0, 58], fov: 45 },
  draw: { pos: [0, 120, 170], look: [0, 0, 70], fov: 45 },
};

/** Moves the camera to a preset whenever it changes; orbit controls take over after. */
function CameraRig({ view, controls }: { view: View; controls: boolean }) {
  const get = useThree((state) => state.get);
  const ref = useRef<React.ComponentRef<typeof OrbitControls>>(null);
  useEffect(() => {
    const camera = get().camera as THREE.PerspectiveCamera;
    camera.position.set(...view.pos);
    camera.lookAt(...view.look);
    camera.zoom = 1;
    camera.setFocalLength(camera.getFilmHeight() / 2 / Math.tan(THREE.MathUtils.degToRad((view.fov ?? 45) / 2)));
    if (ref.current) { ref.current.target.set(...view.look); ref.current.update(); }
  }, [view, get]);
  return <OrbitControls ref={ref} enabled={controls} makeDefault maxPolarAngle={Math.PI / 2.05} target={view.look} />;
}

function Explorer({ x, z, yaw = 0 }: { x: number; z: number; yaw?: number }) {
  const still = useRef(false);
  return <group position={[x, 0.73 + 0.19, z]} rotation={[0, yaw, 0]}><group scale={WORLD_AVATAR_SCALE} position={[0, WORLD_AVATAR_SCALE_OFFSET, 0]}><TrialStudentAvatar movingRef={still} /></group></group>;
}

/** Counts frames and draw calls for the perf runs (window.__streetsPerf). */
function PerfProbe() {
  const { gl } = useThree();
  const acc = useRef({ frames: 0, start: 0, calls: 0, tris: 0 });
  useFrame(() => {
    const a = acc.current, now = performance.now();
    if (!a.start) a.start = now;
    a.frames++; a.calls = gl.info.render.calls; a.tris = gl.info.render.triangles;
    (window as unknown as { __streetsPerf: unknown }).__streetsPerf = { frames: a.frames, ms: now - a.start, calls: a.calls, tris: a.tris };
  });
  return null;
}

/** Finger-drawn roads: one finger draws on the ground, the road tidies as you go and lands on release. */
function DrawSurface({ onStroke, onDone }: { onStroke: (points: Array<[number, number]>) => void; onDone: (points: Array<[number, number]>) => void }) {
  const points = useRef<Array<[number, number]>>([]);
  const drawing = useRef(false);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.3, 60]}
      onPointerDown={(e) => { e.stopPropagation(); drawing.current = true; points.current = [[e.point.x, e.point.z]]; (e.target as Element)?.setPointerCapture?.(e.pointerId); }}
      onPointerMove={(e) => { if (!drawing.current) return; const last = points.current[points.current.length - 1]; if (Math.hypot(e.point.x - last[0], e.point.z - last[1]) > 0.8) { points.current.push([e.point.x, e.point.z]); onStroke([...points.current]); } }}
      onPointerUp={() => { if (!drawing.current) return; drawing.current = false; onDone([...points.current]); points.current = []; }}>
      <planeGeometry args={[400, 400]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
  );
}

/** What the finger is drawing: the raw trail (dots), the tidy road it will become, and anything in the way. */
export function StrokePreview({ raw, result }: { raw: Array<[number, number]>; result: StrokeResult | null }) {
  return (
    <group>
      {raw.filter((_, i) => i % 2 === 0).map(([x, z], i) => <mesh key={`r${i}`} position={[x, 0.5, z]}><sphereGeometry args={[0.32, 10, 8]} /><meshBasicMaterial color="#ffffff" toneMapped={false} /></mesh>)}
      {result?.cells.map((c) => <mesh key={`c${c.gridX}:${c.gridZ}`} position={[c.gridX * STREET_CELL, 0.32, c.gridZ * STREET_CELL]}><boxGeometry args={[STREET_CELL * 0.94, 0.06, STREET_CELL * 0.94]} /><meshBasicMaterial color={result.bridges.some((b) => b.gridX === c.gridX && b.gridZ === c.gridZ) ? "#4fc3ff" : "#83e300"} transparent opacity={0.55} depthWrite={false} /></mesh>)}
      {result?.blocked.map((c) => <mesh key={`b${c.gridX}:${c.gridZ}`} position={[c.gridX * STREET_CELL, 0.36, c.gridZ * STREET_CELL]}><boxGeometry args={[STREET_CELL * 0.94, 0.08, STREET_CELL * 0.94]} /><meshBasicMaterial color="#ff4d4d" transparent opacity={0.6} depthWrite={false} /></mesh>)}
    </group>
  );
}

const CAR_LOOKS: Array<[CarStyle, string]> = [["hatch", "#ff5e57"], ["ute", "#f5f5f0"], ["four_wd", "#3f6b4a"], ["sports", "#7a46e0"], ["hatch", "#4c8dff"], ["hatch", "#ffcc33"]];

function Scene({ params }: { params: URLSearchParams }) {
  const board = params.get("board") ?? "after";
  const night = params.get("night") === "1";
  const level = (Number(params.get("level") ?? 3) || 3) as PremiumHomeLevel;
  const lampLevel = (Number(params.get("lamp") ?? 2) || 2) as PremiumHomeLevel;
  const road = (params.get("road") ?? "A") as "A" | "B" | "C";
  const kerb = (params.get("kerb") ?? "A") as "A" | "B" | "C";
  const viewKey = params.get("view") ?? (board === "messy" ? "messy" : board === "draw" ? "draw" : "city");
  // ?cam=x,y,z,lookX,lookY,lookZ[,fov] for any other angle.
  const camParam = params.get("cam");
  const view = useMemo<View>(() => {
    const cam = camParam?.split(",").map(Number);
    return cam && cam.length >= 6 ? { pos: [cam[0], cam[1], cam[2]], look: [cam[3], cam[4], cam[5]], fov: cam[6] || 45 } : VIEWS[viewKey] ?? VIEWS.city;
  }, [viewKey, camParam]);
  const quality = (params.get("q") ?? "high") as "low" | "medium" | "high";
  const people = params.get("people") !== "0";
  const hideParam = params.get("off") ?? "";
  const hide = useMemo(() => new Set(hideParam.split(",").filter(Boolean)), [hideParam]);
  const cars = params.get("cars") !== "0";

  // Drawn roads (draw board) start from the demo town's roads with nothing built.
  const [drawn, setDrawn] = useState<CentralWorldGroundTile[]>([]);
  const [raw, setRaw] = useState<Array<[number, number]>>([]);
  const [stroke, setStroke] = useState<StrokeResult | null>(null);

  const town = useMemo<Town | { placements: Town["placements"]; tiles: CentralWorldGroundTile[] }>(() => {
    if (board === "before") return townBefore();
    if (board === "messy") return messyTown(params.get("stage") ?? "after");
    if (board === "draw") {
      const base = paintRuns(TOWN_ROADS.slice(0, 2));
      return townAfter([...base, ...drawn], { drops: [] });
    }
    return townAfter(undefined, { level: lampLevel });
  }, [board, drawn, params, lampLevel]);
  const smart = "plan" in town ? town : null;
  const existingRoads = useMemo(() => new Set(town.tiles.filter((t) => t.tileType === "road").map((t) => cellKey(t.gridX, t.gridZ))), [town]);
  const water = useMemo(() => new Set(town.tiles.filter((t) => t.tileType === "water").map((t) => cellKey(t.gridX, t.gridZ))), [town]);
  const built = useMemo(() => new Set<string>(), []);
  const onStroke = useCallback((points: Array<[number, number]>) => { setRaw(points); setStroke(tidyRoadStroke(points, existingRoads, water, built)); }, [existingRoads, water, built]);
  const onDone = useCallback((points: Array<[number, number]>) => {
    const result = tidyRoadStroke(points, existingRoads, water, built);
    setDrawn((d) => [...d, ...result.cells.map((c) => ({ ...c, tileType: "road" as const }))]);
    setRaw([]); setStroke(null);
  }, [existingRoads, water, built]);

  const streets = useMemo(() => {
    if (!smart) return null;
    const cover: CentralWorldGroundTile[] = [];
    for (let gx = -70; gx <= 100; gx++) for (let gz = -10; gz <= 110; gz++) {
      const c = cellClass(smart.plan, gx, gz);
      if (c === "road" || c === "footpath") cover.push({ gridX: gx, gridZ: gz, tileType: "path" });
    }
    for (const l of smart.extras.lawns ?? []) cover.push({ ...l, tileType: "path" });
    return { cover, drawn: smart.plan.roads, node: <SmartStreets plan={smart.plan} water={water} road={road} kerb={kerb} lamps={smart.lamps} trees={smart.trees} lampLevel={lampLevel} night={night} extras={smart.extras} hide={hide} lite={quality === "low"} /> };
  }, [smart, water, road, kerb, lampLevel, night, hide, quality]);

  const homeWorld = useMemo(() => ({ levels: Object.fromEntries(PREMIUM_HOME_STYLES.map((s) => [s, level])) as Record<PremiumHomeStyle, PremiumHomeLevel>, night, towerShield: false }), [level, night]);
  const kit = useMemo(() => ({ level, night }), [level, night]);
  const car = useMemo(() => ({ style: "hatch" as CarStyle, colour: "#4c8dff", night, driving: false }), [night]);
  const shadowFocus = useRef({ x: view.look[0], z: view.look[2] });
  useEffect(() => { shadowFocus.current = { x: view.look[0], z: view.look[2] }; }, [view]);

  // Parked and passing cars on the after board: keep left, on the road, in the lane.
  const carSpots = useMemo(() => {
    if (!cars || board === "messy" || board === "draw") return [];
    const spots: Array<{ x: number; z: number; yaw: number; style: CarStyle; colour: string }> = [];
    const lanes = [{ z: 65 + 1, xs: [-60, -6, 40] , dir: -1 }, { z: 65 - 1, xs: [-40, 18, 58], dir: 1 }, { z: 29 + 1, xs: [-50, 30], dir: -1 }, { z: 29 - 1, xs: [-20, 50], dir: 1 }];
    lanes.forEach((lane, i) => lane.xs.forEach((x, j) => { const [style, colour] = CAR_LOOKS[(i * 3 + j) % CAR_LOOKS.length]; spots.push({ x, z: lane.z, yaw: lane.dir > 0 ? 0 : Math.PI, style, colour }); }));
    // Cars face +x by default; on the before board they sit on the same roads.
    return spots;
  }, [cars, board]);

  return (
    <PremiumHomeWorldContext.Provider value={homeWorld}>
      <SkateKitWorldContext.Provider value={kit}>
        <RaceKitWorldContext.Provider value={kit}>
          <CarWorldContext.Provider value={car}>
            <CameraRig view={view} controls={board !== "draw" || params.get("orbit") === "1"} />
            <HubSkyLights night={night} quality={quality} avatarPosRef={shadowFocus} />
            <HubNightGlow night={night} animate avatarPosRef={shadowFocus} />
            <Environment resolution={256} frames={1} background={false} environmentIntensity={night ? 0.06 : 0.45}>
              <color attach="background" args={["#8fb7d6"]} />
              <Lightformer intensity={1.5} color="#fff2d6" position={[-10, 14, 8]} scale={[16, 16, 1]} />
              <Lightformer intensity={0.7} color="#cfe6ff" position={[12, 8, -10]} scale={[12, 12, 1]} />
            </Environment>
            <CentralWorldEnvironment hubV2 night={night} quality={quality} entranceActive={false} homeActive={false} placedCustomisations={town.placements} groundTiles={("envTiles" in town && town.envTiles) || town.tiles} itemsById={ITEMS_BY_ID} streets={streets} />
            {carSpots.map((c, i) => <group key={i} position={[c.x, board === "before" ? 0.16 : 0.07, c.z]} rotation={[0, c.yaw, 0]}><Car style={c.style} colour={c.colour} night={night} /></group>)}
            {people && board !== "draw" ? <>
              <Explorer x={-24} z={69} yaw={Math.PI / 2} />
              <Explorer x={-56} z={68.8} yaw={Math.PI / 2} />
              <Explorer x={26} z={60.6} yaw={-Math.PI / 2} />
              <Explorer x={-4} z={33} yaw={0} />
            </> : null}
            {board === "draw" ? <><DrawSurface onStroke={onStroke} onDone={onDone} /><StrokePreview raw={raw} result={stroke} /></> : null}
            {board === "messy" ? <MessyOverlays stage={params.get("stage") ?? "after"} /> : null}
            {params.get("perf") === "1" ? <PerfProbe /> : null}
          </CarWorldContext.Provider>
        </RaceKitWorldContext.Provider>
      </SkateKitWorldContext.Provider>
    </PremiumHomeWorldContext.Provider>
  );
}

function MessyOverlays({ stage }: { stage: string }) {
  if (stage === "after") return null;
  return <group>{MESSY_CASES.map((c) => <StrokePreview key={c.key} raw={c.finger} result={stage === "drag" ? c.result : null} />)}</group>;
}

/* ───────── Trying it in the real hub ───────── */
// The teacher preview hub keeps its world in this browser only (scope "demo-preview", never synced to
// an account). Loading the demo town backs that world up first, and Restore puts it back.
const HUB_KEYS = ["lul:central-world:layout:v1:demo-preview", "lul:central-world:ground:v2:demo-preview"];
const BACKUP = "smart-streets-mockup:backup";
function loadTownIntoHub() {
  if (localStorage.getItem(BACKUP) === null) localStorage.setItem(BACKUP, JSON.stringify(HUB_KEYS.map((k) => localStorage.getItem(k))));
  const town = townAfter();
  localStorage.setItem(HUB_KEYS[0], JSON.stringify(town.placements));
  localStorage.setItem(HUB_KEYS[1], JSON.stringify(town.tiles));
  window.location.href = "/world?teacher_preview=1&streets=smart";
}
function restoreHub() {
  const saved = localStorage.getItem(BACKUP);
  if (saved === null) return;
  (JSON.parse(saved) as Array<string | null>).forEach((value, i) => value === null ? localStorage.removeItem(HUB_KEYS[i]) : localStorage.setItem(HUB_KEYS[i], value));
  localStorage.removeItem(BACKUP);
  window.alert("Your own preview world is back.");
}

/* ───────── The page: scene plus a small switcher ───────── */
const LABEL: Record<string, string> = { before: "Today", after: "Smart streets", messy: "Messy cases", draw: "Draw a road" };
export default function StreetsPreview() {
  const search = useSearchParams();
  const params = useMemo(() => new URLSearchParams(search.toString()), [search]);
  const [, force] = useState(0);
  const go = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) { if (v === null) next.delete(k); else next.set(k, v); }
    window.history.replaceState(null, "", `?${next.toString()}`);
    force((n) => n + 1);
  };
  const board = params.get("board") ?? "after";
  const ui = params.get("ui") !== "0";
  const quality = params.get("q") ?? "high";
  return (
    <div className="streets-preview" style={{ position: "fixed", inset: 0, background: "#69afe4", zIndex: 2147483000 }}>
      <Canvas shadows={quality !== "low" ? "percentage" : false} dpr={quality === "low" ? 1 : [1, 2]} camera={{ position: VIEWS.city.pos, fov: 42, near: 0.3, far: 2000 }} gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.06, preserveDrawingBuffer: true }} style={{ touchAction: "none" }}>
        <Suspense fallback={null}><Scene params={params} /></Suspense>
      </Canvas>
      {ui ? (
        <div className="streets-ui">
          <div className="row">
            <strong>SMART STREETS <em>mockup</em></strong>
            {["before", "after", "messy", "draw"].map((b) => <button key={b} className={board === b ? "on" : ""} onClick={() => go({ board: b, view: null, stage: null })}>{LABEL[b]}</button>)}
          </div>
          <div className="row">
            <span>View</span>
            {(board === "messy" ? ["messy", "bridge", "junction"] : ["city", "city2", "corner", "homes", "culdesac", "foot", "foot2", "top"]).map((v) => <button key={v} className={(params.get("view") ?? (board === "messy" ? "messy" : board === "draw" ? "draw" : "city")) === v ? "on" : ""} onClick={() => go({ view: v })}>{v}</button>)}
            {board === "messy" ? ["drag", "after"].map((s) => <button key={s} className={(params.get("stage") ?? "after") === s ? "on" : ""} onClick={() => go({ stage: s })}>{s === "drag" ? "finger drag" : "tidied"}</button>) : null}
          </div>
          {board !== "before" ? <div className="row">
            <span>Road</span>{(["A", "B", "C"] as const).map((k) => <button key={k} title={ROAD_LOOKS[k].name} className={(params.get("road") ?? "A") === k ? "on" : ""} onClick={() => go({ road: k })}>{k} · {ROAD_LOOKS[k].name}</button>)}
          </div> : null}
          {board !== "before" ? <div className="row">
            <span>Footpath</span>{(["A", "B", "C"] as const).map((k) => <button key={k} className={(params.get("kerb") ?? "A") === k ? "on" : ""} onClick={() => go({ kerb: k })}>{k} · {KERB_LOOKS[k].name}</button>)}
          </div> : null}
          <div className="row">
            <button className={params.get("night") === "1" ? "on" : ""} onClick={() => go({ night: params.get("night") === "1" ? null : "1" })}>Night</button>
            <span>Street level</span>{[1, 2, 3, 4].map((l) => <button key={l} className={(params.get("lamp") ?? "2") === String(l) ? "on" : ""} onClick={() => go({ lamp: String(l) })}>L{l}</button>)}
          </div>
          <div className="row">
            <span>Real hub</span>
            <button onClick={loadTownIntoHub}>Walk this town in the hub</button>
            <button onClick={() => { window.location.href = "/world?teacher_preview=1&streets=smart"; }}>Hub with my roads</button>
            <button onClick={restoreHub}>Restore my preview world</button>
          </div>
          {board === "draw" ? <p className="hint">Drag one finger across the grass to draw a road. It straightens, joins nearby roads and grows its own footpaths.</p> : null}
        </div>
      ) : null}
      <style>{`
        .streets-preview div[style*="ui-monospace"] { ${params.get("tags") === "1" ? "" : "display:none !important;"} }
        .streets-ui { position: absolute; left: 12px; top: 12px; display: grid; gap: 6px; font: 600 12px/1.2 system-ui, sans-serif; color: #fff; max-width: calc(100vw - 24px); }
        .streets-ui .row { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; background: rgba(12,12,14,.78); border-radius: 10px; padding: 5px 6px; width: max-content; max-width: 100%; }
        .streets-ui strong { letter-spacing: .08em; margin: 0 8px 0 4px; } .streets-ui em { color: #83e300; font-style: normal; font-weight: 700; margin-left: 4px; }
        .streets-ui span { opacity: .7; margin: 0 4px; }
        .streets-ui button { border: 0; border-radius: 7px; padding: 7px 10px; background: rgba(255,255,255,.12); color: #fff; font: inherit; }
        .streets-ui button.on { background: #83e300; color: #111; }
        .streets-ui .hint { margin: 0; background: rgba(12,12,14,.78); padding: 8px 10px; border-radius: 10px; max-width: 420px; }
      `}</style>
    </div>
  );
}
