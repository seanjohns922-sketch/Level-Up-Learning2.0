/** Each realm's existing home art, shown dimmed behind its finish screens so the moment feels like that place. */
const BACKDROPS: Record<string, string> = {
  number: "/images/number-nexus-home-bg-y4-v2.jpg",
  measurement: "/images/measurelands-home-bg-y4.jpg",
  space: "/images/starpath-home-bg-y4.png",
  pattern: "/images/patternpeaks-home-bg-y4.jpeg",
  statistics: "/images/statistica-home-y4.png",
  chance: "/images/chancehollow-home-y4.jpeg",
  chronorok: "/images/chronorok-home-bg.png",
};

export function realmBackdrop(realmId: string): string | null {
  return BACKDROPS[realmId] ?? null;
}
