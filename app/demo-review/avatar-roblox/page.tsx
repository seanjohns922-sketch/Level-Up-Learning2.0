"use client";
/** Review page: explorers in the drawn-face look. ?ids=1234 picks looks, ?hair= / ?face= / ?hat= override them, ?yaw= turns them, ?body=1 shows the whole figure. */
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { ExplorerAvatar } from "@/components/world3d/ExplorerAvatar";
import { DEFAULT_OUTFIT, type AvatarOutfit, type FaceType, type HairStyle } from "@/components/avatar/StudentAvatar";

type Outfit = Required<AvatarOutfit>;
type Look = { face: FaceType; hair: HairStyle; o: Partial<Outfit> };
const LOOKS: Look[] = [
  { face: "smile", hair: "swept", o: {} },
  { face: "bigSmile", hair: "spiky", o: { skin: "#a86b45", skinShade: "#8a5434", hair: "#17120f", hairShade: "#0b0806", shirt: "#f97316", shirtTrim: "#fed7aa" } },
  { face: "happy", hair: "fluffy", o: { skin: "#f6d2b8", skinShade: "#dfae8e", hair: "#c2571a", hairShade: "#7c3410", shirt: "#16a34a", shirtTrim: "#bbf7d0" } },
  { face: "determined", hair: "spiky", o: { skin: "#e0ac82", skinShade: "#c68d63", hair: "#e3bc62", hairShade: "#8a6a24", shirt: "#dc2626", shirtTrim: "#fecaca" } },
  { face: "wink", hair: "curls", o: { skin: "#6b4127", skinShade: "#53301b", hair: "#1b1410", hairShade: "#0b0806", shirt: "#7c3aed", shirtTrim: "#ddd6fe" } },
  { face: "cute", hair: "bob", o: { skin: "#c68b5e", skinShade: "#a86f47", hair: "#3b2416", hairShade: "#1e120a", shirt: "#ec4899", shirtTrim: "#fbcfe8" } },
  { face: "confident", hair: "swept", o: { skin: "#f1c8a6", skinShade: "#d6a07a", hair: "#c99a4a", hairShade: "#6b4e1e", shirt: "#0d9488", shirtTrim: "#99f6e4" } },
  { face: "freckles", hair: "ponytail", o: { skin: "#f3d0b0", skinShade: "#dcac87", hair: "#8a3b1d", hairShade: "#4a1d0c", shirt: "#f59e0b", shirtTrim: "#fef3c7" } },
];

function Explorer({ look, yaw }: { look: Look; yaw: number }) {
  const moving = useRef(false);
  const o = useMemo(() => ({ ...DEFAULT_OUTFIT, ...look.o, face: look.face, hairStyle: look.hair }) as Outfit, [look]);
  return <group rotation={[0, yaw, 0]}><ExplorerAvatar avatar={o} movingRef={moving} faceSize={1024} /></group>;
}

export default function Page() {
  const [view, setView] = useState<{ ids: number[]; yaw: number; zoom: number; body: boolean; hair: HairStyle[]; faces: FaceType[]; hat: Outfit["hat"] } | null>(null);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    queueMicrotask(() => setView({
      ids: (q.get("ids") ?? "1234").split("").map(Number),
      // ?hair=short,tuft or ?face=sleepy,starry swaps those into the looks, so any style can be reviewed.
      hair: (q.get("hair") ?? "").split(",").filter(Boolean) as HairStyle[],
      faces: (q.get("face") ?? "").split(",").filter(Boolean) as FaceType[],
      hat: (q.get("hat") ?? "none") as Outfit["hat"],
      yaw: Number(q.get("yaw") ?? 0), zoom: Number(q.get("zoom") ?? 1), body: q.get("body") === "1",
    }));
  }, []);
  if (!view) return null;
  const n = view.ids.length, gap = view.body ? 1.25 : 1.0;
  const camera = view.body ? { position: [0, 0.75, 6.4 / view.zoom] as [number, number, number], target: 0.35 } : { position: [0, 1.15, 3.6 / view.zoom] as [number, number, number], target: 1.08 };
  return <main style={{ width: "100vw", height: "100vh", background: "#cfe8f3" }}>
    <Canvas shadows camera={{ position: camera.position, fov: 26 }} dpr={2} onCreated={({ camera: c }) => c.lookAt(0, camera.target, 0)}>
      <color attach="background" args={["#cfe8f3"]} />
      <hemisphereLight args={["#ffffff", "#b9a58a", 1.2]} />
      <directionalLight position={[2.5, 5, 6]} intensity={2.2} castShadow shadow-bias={-0.0005} shadow-normalBias={0.03} shadow-mapSize={[2048, 2048]} />
      <directionalLight position={[-4, 3, -4]} intensity={0.8} color="#ffe7c2" />
      <Suspense fallback={null}>
        {view.ids.map((id, i) => <group key={id} position={[(i - (n - 1) / 2) * gap, 0, 0]}>
          <Explorer look={{ ...LOOKS[id - 1], hair: view.hair[i] ?? LOOKS[id - 1].hair, face: view.faces[i] ?? LOOKS[id - 1].face, o: { ...LOOKS[id - 1].o, hat: view.hat } }} yaw={view.yaw} />
        </group>)}
      </Suspense>
    </Canvas>
  </main>;
}
