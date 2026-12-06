"use client";

import { useEffect, useRef, type RefObject } from "react";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";

/**
 * Quality steps. Good devices stay on 2 (full pixel density, every particle).
 * If frames run slow for a second and a half the game steps down once at a time:
 * fewer pixels first, then fewer particles. It never steps down on a fast device.
 */
export type QualityLevel = 0 | 1 | 2;
const DENSITY: Record<QualityLevel, number> = { 2: 1, 1: 0.6, 0: 0.35 };

export type Frame = {
  ctx: CanvasRenderingContext2D;
  /** Size in CSS pixels. */
  w: number;
  h: number;
  /** Seconds since the last frame (capped, so a hidden tab doesn't jump). */
  dt: number;
  /** Seconds since the game started. */
  t: number;
  density: number;
  reduced: boolean;
};

/** Performance readout for QA (window.__bbPerf): frames, average and worst frame time, quality steps. */
type PerfStats = { frames: number; avgMs: number; worstMs: number; slowFrames: number; level: QualityLevel; dpr: number };

export function useCanvasGame(onFrame: (f: Frame) => void, opts?: { onResize?: (w: number, h: number) => void; running?: boolean; /** A see-through canvas (an effects layer over DOM parts). */ transparent?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const frameRef = useRef(onFrame);
  const resizeRef = useRef(opts?.onResize);
  const reduced = usePrefersReducedMotion();
  const reducedRef = useRef(reduced);
  const running = opts?.running ?? true;
  const transparent = opts?.transparent ?? false;
  useEffect(() => {
    frameRef.current = onFrame;
    resizeRef.current = opts?.onResize;
    reducedRef.current = reduced;
  });

  useEffect(() => {
    if (!running) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: transparent, desynchronized: !transparent }) as CanvasRenderingContext2D | null;
    if (!ctx) return;
    const deviceDpr = Math.min(2, window.devicePixelRatio || 1);
    let level: QualityLevel = 2;
    let dpr = deviceDpr;
    let w = 0, h = 0;
    const size = () => {
      const rect = canvas.getBoundingClientRect();
      w = Math.max(1, Math.round(rect.width));
      h = Math.max(1, Math.round(rect.height));
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      resizeRef.current?.(w, h);
    };
    size();
    const observer = new ResizeObserver(size);
    observer.observe(canvas);

    const perf: PerfStats = { frames: 0, avgMs: 16.7, worstMs: 0, slowFrames: 0, level, dpr };
    (window as unknown as { __bbPerf?: PerfStats }).__bbPerf = perf;
    const start = performance.now();
    let raf = 0, last = start, slowFor = 0, totalMs = 0;
    const loop = (now: number) => {
      // The first frame can be stamped a moment before the effect ran: never step backwards.
      const ms = Math.max(0, now - last);
      last = Math.max(last, now);
      const elapsed = Math.max(0, (now - start) / 1000);
      if (elapsed > 0.8) {
        perf.frames += 1;
        totalMs += ms;
        perf.avgMs = totalMs / perf.frames;
        perf.worstMs = Math.max(perf.worstMs, ms);
        if (ms > 25) perf.slowFrames += 1;
        // Step down after ~1.5 s of frames slower than ~45 fps.
        slowFor = ms > 22 ? slowFor + ms / 1000 : Math.max(0, slowFor - ms / 2000);
        if (slowFor > 1.5 && level > 0) {
          level = (level - 1) as QualityLevel;
          dpr = level === 1 ? Math.min(deviceDpr, 1.5) : 1;
          perf.level = level;
          perf.dpr = dpr;
          slowFor = 0;
          size();
        }
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (transparent) ctx.clearRect(0, 0, w, h);
      frameRef.current({ ctx, w, h, dt: Math.min(0.05, ms / 1000), t: elapsed, density: DENSITY[level], reduced: reducedRef.current });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [running, transparent]);

  return canvasRef;
}

/** A pointer event's position in the canvas's CSS pixels. */
export function pointIn(canvas: HTMLCanvasElement, e: { clientX: number; clientY: number }) {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}

/** Development only: a game's live state on window.__bbGame, so the headless play-tests can steer it. */
export function useQaReadout(state: RefObject<object>) {
  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;
    const w = window as unknown as { __bbGame?: object };
    const live = state.current;
    w.__bbGame = live;
    return () => { if (w.__bbGame === live) delete w.__bbGame; };
  }, [state]);
}
