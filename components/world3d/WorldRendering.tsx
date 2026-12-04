"use client";

import { PerformanceMonitor } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import type { EffectComposer as Composer } from "postprocessing";
import { useEffect, useLayoutEffect, useRef, type JSX } from "react";
import * as THREE from "three";
import { holdWorldVeil } from "@/components/world3d/WorldLoadingVeil";

/**
 * Canvas settings for a world drawn through WorldPostEffects. The effects render the scene into
 * their own anti-aliased buffer, so an anti-aliased canvas would only hold a second, unused copy
 * of the screen in GPU memory.
 */
export const POST_EFFECTS_CANVAS_GL = { antialias: false, powerPreference: "high-performance" } as const;

/**
 * Edge smoothing samples for the effects buffer. Four looks the same as the library's default
 * eight at a world's viewing distance, for half the memory and fill on a school iPad.
 */
const POST_EFFECTS_SAMPLES = 4;

/**
 * Drops a world to 1x resolution if a device can't keep a smooth frame rate, and restores it
 * when it recovers. A device on the edge would otherwise flip between sharp and soft every few
 * seconds; after three flips it settles on the lighter resolution.
 */
export function WorldAdaptiveResolution() {
  const setDpr = useThree((state) => state.setDpr);
  const initialDpr = useThree((state) => state.viewport.initialDpr);
  return <PerformanceMonitor flipflops={3} onDecline={() => setDpr(1)} onIncline={() => setDpr(initialDpr)} onFallback={() => setDpr(1)} />;
}

/**
 * Compiles every material in the world (hidden and out-of-view ones too) while the loading veil
 * still covers it, so nothing stalls to compile the first time it comes into view. Mount it after
 * the world in the same Suspense boundary. Worlds drawn through the effects pass render the scene
 * into an offscreen buffer, which changes the shaders: `offscreen` compiles them for that buffer.
 */
export function WorldShaderWarmup({ offscreen = false }: { offscreen?: boolean }) {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera);
  // A layout effect runs once the world (and its lights) are in the scene, before its first frame is drawn.
  useLayoutEffect(() => {
    const release = holdWorldVeil();
    const target = offscreen ? new THREE.WebGLRenderTarget(1, 1) : null, previous = gl.getRenderTarget();
    let compiled: Promise<unknown> = Promise.resolve();
    try {
      gl.setRenderTarget(target);
      compiled = gl.compileAsync(scene, camera);
    } catch {
      // Warming is only a head start: a material that can't compile now fails the same way when drawn.
    } finally {
      gl.setRenderTarget(previous);
      target?.dispose();
    }
    compiled.catch(() => undefined).finally(release);
    return release;
  }, [gl, scene, camera, offscreen]);
  return null;
}

/**
 * The glow and vignette pass for a realm world (pass the effects as children), with adaptive
 * resolution (the effects buffers follow the canvas when it drops to 1x and back) and the world's
 * shaders warmed behind the loading veil. Mount it after the world, in the same Suspense boundary.
 */
export function WorldPostEffects({ children }: { children: JSX.Element | JSX.Element[] }) {
  const composer = useRef<Composer>(null);
  const dpr = useThree((state) => state.viewport.dpr);
  const { width, height } = useThree((state) => state.size);
  // The composer resizes its buffers when the canvas size changes, not its resolution, so they would go stale.
  useEffect(() => { composer.current?.setSize(width, height); }, [dpr, width, height]);
  return (
    <>
      <WorldAdaptiveResolution />
      <WorldShaderWarmup offscreen />
      <EffectComposer ref={composer} multisampling={POST_EFFECTS_SAMPLES}>{children}</EffectComposer>
    </>
  );
}
