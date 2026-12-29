"use client";

import { containerWater } from "@/lib/measurelands-level1-hands-on";

/**
 * A container picture with water inside its own outline, `share` full (0 to 1). The water is the
 * picture's silhouette used as a mask, so it never spills outside the drawing. The water level
 * glides to a new share over `transitionMs`, which keeps a pour smooth on old iPads.
 */
export function ContainerWater({ src, label, share, heightPx, transitionMs = 500 }: {
  src: string;
  label: string;
  share: number;
  heightPx: number;
  transitionMs?: number;
}) {
  const water = containerWater(src, share);
  if (!water) return null;
  const mask = { WebkitMaskImage: `url(${src})`, maskImage: `url(${src})`, WebkitMaskSize: "100% 100%", maskSize: "100% 100%" };
  return (
    <div className="relative" style={{ height: heightPx, aspectRatio: water.aspect }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={label} draggable={false} className="absolute inset-0 h-full w-full drop-shadow-[0_8px_14px_rgba(76,40,10,0.18)]" />
      <div className="absolute inset-0" style={mask} aria-hidden="true">
        <div data-water-height={water.height.toFixed(3)} className={`absolute inset-x-0 border-white/90 ${share > 0 ? "border-t-[5px]" : ""} bg-gradient-to-b from-sky-300/80 to-blue-600/80`}
          style={{ bottom: `${water.bottom * 100}%`, height: `${water.height * 100}%`, transition: `height ${transitionMs}ms ease-out` }} />
      </div>
    </div>
  );
}
