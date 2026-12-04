"use client";

import { PerformanceMonitor } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import type { EffectComposer as Composer } from "postprocessing";
import { useEffect, useRef, type JSX } from "react";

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
 * The glow and vignette pass for a realm world (pass the effects as children), with adaptive
 * resolution: the effects buffers follow the canvas when it drops to 1x and back.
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
      <EffectComposer ref={composer} multisampling={POST_EFFECTS_SAMPLES}>{children}</EffectComposer>
    </>
  );
}
