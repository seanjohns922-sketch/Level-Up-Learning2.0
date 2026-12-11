"use client";

import { useEffect, useRef, useState } from "react";
import { completeOutfit, type AvatarOutfit } from "@/lib/avatar/outfit";
import { portraitPixels, requestPortrait } from "./portrait-studio";

export type StudentAvatarProps = {
  height?: number;
  outfit?: AvatarOutfit;
  glowColor?: string;
  floatAnimation?: string; // CSS animation name (e.g. "char-float 4.5s ease-in-out infinite")
  /** Crop to the head and shoulders for hairstyle and face selectors. */
  framing?: "full" | "head";
  /** Bump this number to play a one-shot "celebrate" pop (e.g. after equipping). */
  celebrateSignal?: number;
};

/** Width for each picture height: full figures are 3:5, head crops square. */
const WIDTH_PER_HEIGHT = { full: 0.6, head: 1 } as const;

/**
 * A picture of the student's explorer: a snapshot of the same 3D explorer they play as, taken once
 * the picture scrolls into view and shared by every picture of the same look and size.
 */
export default function StudentAvatar({
  height = 196,
  outfit,
  glowColor = "rgba(255,255,255,0.18)",
  floatAnimation = "lul-avatar-float 4.6s ease-in-out infinite",
  framing = "full",
  celebrateSignal = 0,
}: StudentAvatarProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const firstSignal = useRef(true);
  useEffect(() => {
    // One-shot celebrate pop when celebrateSignal changes (skips the first render).
    if (firstSignal.current) {
      firstSignal.current = false;
      return;
    }
    if (typeof window === "undefined" || !wrapRef.current?.animate) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    wrapRef.current.animate(
      [
        { transform: "scale(1)" },
        { transform: "scale(1.12) rotate(-1.5deg)", offset: 0.35 },
        { transform: "scale(0.97) rotate(1deg)", offset: 0.7 },
        { transform: "scale(1)" },
      ],
      { duration: 540, easing: "cubic-bezier(.34,1.56,.64,1)" },
    );
  }, [celebrateSignal]);

  const look = JSON.stringify(completeOutfit(outfit));
  const [picture, setPicture] = useState<{ look: string; url: string | null } | null>(null);
  // Without IntersectionObserver (very old browsers) every picture is taken straight away.
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === "undefined");
  useEffect(() => {
    const node = wrapRef.current;
    if (!node || visible) return;
    const watch = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { setVisible(true); watch.disconnect(); } }, { rootMargin: "200px" });
    watch.observe(node);
    return () => watch.disconnect();
  }, [visible]);
  useEffect(() => {
    if (!visible) return;
    let current = true;
    void requestPortrait(JSON.parse(look), framing, portraitPixels(height)).then(url => { if (current) setPicture({ look, url }); });
    return () => { current = false; };
  }, [visible, look, framing, height]);

  const width = Math.round(height * WIDTH_PER_HEIGHT[framing]);
  // Keep showing the last picture while a changed look is photographed, so the preview never blinks.
  const url = picture?.url ?? null;
  return (
    <div
      ref={wrapRef}
      className="lul-student-avatar"
      style={{
        position: "relative",
        display: "inline-block",
        width,
        height,
        animation: floatAnimation,
        filter: `drop-shadow(0 0 14px ${glowColor}) drop-shadow(0 10px 18px rgba(0,0,0,0.35))`,
      }}
    >
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- a generated blob URL, not a static asset
        <img src={url} alt="" draggable={false} width={width} height={height} style={{ width, height, objectFit: "contain", display: "block" }} />
      ) : null}
    </div>
  );
}
