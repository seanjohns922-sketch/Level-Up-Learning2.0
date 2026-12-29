"use client";

import { useState } from "react";
import { MEASURELANDS_OBJECT_ART } from "@/lib/measurelands-object-art";

/* Renders a Measurelands object as its PNG art when there is one (lib/measurelands-object-art lists
 * them), else its emoji. */

export function objectArtFile(name: string): string {
  return name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

/** The object's picture, or null when it has none (the emoji shows instead). */
export function objectArtSource(name: string): string | null {
  return MEASURELANDS_OBJECT_ART[objectArtFile(name)] ?? null;
}

export function MeasurelandsObjectArt({
  name,
  emoji,
  size = 64,
  className,
}: {
  name: string;
  emoji?: string;
  size?: number;
  className?: string;
}) {
  return <MeasurelandsObjectArtSource key={name} name={name} emoji={emoji} size={size} className={className} />;
}

function MeasurelandsObjectArtSource({
  name,
  emoji,
  size,
  className,
}: {
  name: string;
  emoji?: string;
  size: number;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const source = name ? objectArtSource(name) : null;

  if (!source || failed) {
    return (
      <span className={className} style={{ fontSize: size * 0.82, lineHeight: 1 }} aria-hidden>
        {emoji}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={source}
      alt={name}
      width={size}
      height={size}
      onError={() => setFailed(true)}
      className={className}
      style={{ width: size, height: size, objectFit: "contain" }}
    />
  );
}
