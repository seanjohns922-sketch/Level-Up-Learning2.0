"use client";

import { Suspense, useEffect, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { completeOutfit, type AvatarOutfit } from "@/lib/avatar/outfit";
import { ExplorerAvatar } from "@/components/world3d/ExplorerAvatar";

/**
 * The live explorer on the outfit page: the real 3D explorer, which kids can drag to spin. It turns
 * slowly on its own until touched, and hops when `celebrateSignal` changes (after equipping).
 */
export function ExplorerStage({ outfit, height, celebrateSignal = 0 }: { outfit: AvatarOutfit; height: number; celebrateSignal?: number }) {
  const touched = useRef(false);
  return <div style={{ width: "100%", height, touchAction: "none" }} aria-label="Your explorer. Drag to spin." role="img">
    <Canvas dpr={[1, 2]} camera={{ position: [0, 0.75, 7.4], fov: 24 }} onCreated={({ camera }) => camera.lookAt(0, 0.45, 0)}>
      <hemisphereLight args={["#ffffff", "#b9a58a", 1.2]} />
      <directionalLight position={[2.5, 5, 6]} intensity={2.2} />
      <directionalLight position={[-4, 3, -4]} intensity={0.8} color="#ffe7c2" />
      <Suspense fallback={null}>
        <Spinner outfit={outfit} celebrateSignal={celebrateSignal} touched={touched} />
      </Suspense>
      <OrbitControls enablePan={false} enableZoom={false} target={[0, 0.45, 0]} minPolarAngle={1.2} maxPolarAngle={1.62} onStart={() => { touched.current = true; }} />
    </Canvas>
  </div>;
}

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

function Spinner({ outfit, celebrateSignal, touched }: { outfit: AvatarOutfit; celebrateSignal: number; touched: React.RefObject<boolean> }) {
  const group = useRef<THREE.Group>(null);
  const still = useRef(false);
  const hop = useRef(0);
  const firstSignal = useRef(true);
  useEffect(() => {
    if (firstSignal.current) { firstSignal.current = false; return; }
    hop.current = 1;
  }, [celebrateSignal]);
  useFrame((_, delta) => {
    const g = group.current;
    if (!g) return;
    if (!touched.current && !reducedMotion()) g.rotation.y += delta * 0.35;
    hop.current = Math.max(0, hop.current - delta * 2.2);
    g.position.y = Math.sin(hop.current * Math.PI) * 0.22;
  });
  return <group ref={group} rotation={[0, 0.35, 0]}>
    <ExplorerAvatar avatar={completeOutfit(outfit)} movingRef={still} faceSize={1024} />
  </group>;
}
