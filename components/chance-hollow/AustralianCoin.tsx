"use client";

import { useSvgIds } from "@/lib/svg-ids";

// Both sides are the real $1 coin artwork, drawn the same size: each picture is placed so its coin
// is COIN units across and centred in the 64-unit box, then clipped to that circle (the tails
// picture has a white background, so the clip keeps the square off coloured tiles).
const COIN = 60;
const SIDES = {
  // Where the coin sits inside each picture, in that picture's pixels.
  tails: { href: "/coins/coin-1.png", width: 298, height: 294, centreX: 148, centreY: 143, diameter: 270 },
  heads: { href: "/coins/heads/coin-1.png", width: 512, height: 512, centreX: 256, centreY: 256, diameter: 350 },
} as const;

export default function AustralianCoin({ side, size = 64 }: { side: "heads" | "tails"; size?: number }) {
  const svg = useSvgIds();
  const art = SIDES[side];
  const scale = COIN / art.diameter;
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} role="img" aria-label={`Australian one dollar coin, ${side}`}>
      <clipPath id={svg.id("coin")}>
        <circle cx="32" cy="32" r={COIN / 2} />
      </clipPath>
      <image
        href={art.href}
        x={32 - art.centreX * scale}
        y={32 - art.centreY * scale}
        width={art.width * scale}
        height={art.height * scale}
        clipPath={svg.url("coin")}
      />
    </svg>
  );
}
