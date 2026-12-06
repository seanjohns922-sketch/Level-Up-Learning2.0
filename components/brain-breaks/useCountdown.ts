"use client";

import { useEffect, useState } from "react";

/** Whole seconds left of `seconds`, ticking down once a second from mount (0 does nothing). */
export function useCountdown(seconds: number): number {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    if (seconds <= 0) return;
    const t = window.setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000);
    return () => window.clearInterval(t);
  }, [seconds]);
  return left;
}
