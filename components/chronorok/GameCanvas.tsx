"use client";

import { Canvas, type CanvasProps } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { LOW_POWER_ATTRIBUTE } from "@/components/chronorok/GameChrome";

/** The canvas every Chronorok game draws into. It renders sharp (up to 1.5x) on
 *  devices that keep up; when a device can't hold its frame rate (older school
 *  iPads are fill-rate bound at their 2x screens), it drops to 1x pixels and turns
 *  off the frosted-glass blur behind the HUD, both of which cost GPU time every
 *  frame while the scene moves. The step down happens once and stays down. */

const SHARP_DPR = 1.5;
const LOW_POWER_DPR = 1;
/** Step down when most of 2.5 s of frame-rate samples sit under 48 fps. Never step back up. */
const stepDownBelow = (): [number, number] => [48, Number.POSITIVE_INFINITY];

export function GameCanvas({ children, frameloop = "always", ...props }: Omit<CanvasProps, "dpr">) {
  const [lowPower, setLowPower] = useState(false);
  const stepDown = useCallback(() => setLowPower(true), []);

  useEffect(() => {
    if (!lowPower) return;
    document.documentElement.setAttribute(LOW_POWER_ATTRIBUTE, "");
    return () => document.documentElement.removeAttribute(LOW_POWER_ATTRIBUTE);
  }, [lowPower]);

  return (
    <Canvas {...props} frameloop={frameloop} dpr={lowPower ? LOW_POWER_DPR : [1, SHARP_DPR]}>
      {/* Frame-rate watching only makes sense while the scene renders every frame. */}
      {frameloop === "always" && !lowPower ? <PerformanceMonitor bounds={stepDownBelow} onDecline={stepDown} /> : null}
      {children}
    </Canvas>
  );
}

/** A callback with a stable identity that always runs the latest closure, so the
 *  3D scene (memoised) is not re-rendered when the HUD's state changes. */
export function useStableCallback<A extends unknown[], R>(callback: (...args: A) => R) {
  const latest = useRef(callback);
  useLayoutEffect(() => { latest.current = callback; });
  return useCallback((...args: A) => latest.current(...args), []);
}
