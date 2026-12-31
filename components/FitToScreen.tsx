"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { FIT_MIN_ZOOM, fitZoomFor, INITIAL_FIT_ZOOM, nextFitZoom } from "@/lib/fit-zoom";

/** Breathing room kept below the content. */
const BOTTOM_GAP = 4;

/**
 * The page padding under the content (each wrapper's bottom padding and border).
 * Empty space from min-height wrappers is deliberately not counted: it shrinks
 * away as the content does.
 */
function paddingBelow(element: HTMLElement) {
  let total = 0;
  for (let node = element.parentElement; node && node !== document.body; node = node.parentElement) {
    const style = getComputedStyle(node);
    total += parseFloat(style.paddingBottom) + parseFloat(style.borderBottomWidth);
  }
  return total;
}

/**
 * Shrinks a lesson or quiz screen just enough to fit the window, so a learner
 * sees the whole question without scrolling on an iPad or laptop. Uses CSS zoom
 * (not a transform) so full-screen overlays and tap positions keep working.
 */
export function FitToScreen({ children, className = "", holdSmallest = false, maxZoom = 1 }: {
  children: ReactNode;
  className?: string;
  /**
   * Start at the smallest zoom and stay there, so the page header is one size from question to
   * question however tall each one is (Level 2 Number lessons, L2-NN-03). A page taller still
   * scrolls, as at any zoom.
   */
  holdSmallest?: boolean;
  /**
   * Never grow past this. Level 5 Chance Hollow lessons stop at 0.9: above about 0.93 the lesson bar
   * wraps to two rows, which makes the page taller, so the zoom shrank, the bar unwrapped and the zoom
   * grew again, flickering between the two (L5 round 5). Every other page keeps the default, 1.
   */
  maxZoom?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(holdSmallest ? FIT_MIN_ZOOM : maxZoom);

  useEffect(() => {
    const element = ref.current;
    // Server-side and test renders have no layout to measure; leave the page at full size.
    if (!element || typeof ResizeObserver === "undefined" || typeof requestAnimationFrame === "undefined") return;
    let frame = 0;
    const start = { ...INITIAL_FIT_ZOOM, zoom: holdSmallest ? FIT_MIN_ZOOM : maxZoom };
    let state = start;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const current = Number(getComputedStyle(element).zoom) || 1;
        const rect = element.getBoundingClientRect();
        const natural = rect.height / current;
        const top = Math.max(0, rect.top + window.scrollY);
        const available = window.innerHeight - top - paddingBelow(element) - BOTTOM_GAP;
        if (natural <= 0 || available <= 0) return;
        // Shrink straight away, grow back only for a real change, and settle if the zoom keeps bouncing (lib/fit-zoom).
        // The settled zoom is never above maxZoom, because every fit is capped by it first.
        state = nextFitZoom(state, { fit: Math.min(maxZoom, fitZoomFor(available, natural)), natural, current, now: performance.now(), holdSmallest });
        setZoom(state.zoom);
      });
    };
    // A new window size starts fresh.
    const resize = () => {
      state = { ...INITIAL_FIT_ZOOM, zoom: state.zoom };
      measure();
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    window.addEventListener("resize", resize);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", resize);
    };
  }, [holdSmallest, maxZoom]);

  return (
    <div ref={ref} data-fit-to-screen className={className} style={zoom < 1 ? { zoom } : undefined}>
      {children}
    </div>
  );
}
