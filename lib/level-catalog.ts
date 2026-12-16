// The single source of truth for the 7 progression levels (Ground → Level 6).
export type LevelCatalogEntry = { id: string; label: string; icon: string };

export const LEVEL_CATALOG: LevelCatalogEntry[] = [
  { id: "Prep", label: "Ground Level", icon: "sprout" },
  { id: "Year 1", label: "Level 1", icon: "numbers" },
  { id: "Year 2", label: "Level 2", icon: "tiles" },
  { id: "Year 3", label: "Level 3", icon: "bolt" },
  { id: "Year 4", label: "Level 4", icon: "rocket" },
  { id: "Year 5", label: "Level 5", icon: "trophy" },
  { id: "Year 6", label: "Level 6", icon: "crown" },
];

export function levelIndexForYear(year: string | null | undefined): number {
  return LEVEL_CATALOG.findIndex((level) => level.id === year);
}

export function levelLabelForYear(year: string | null | undefined): string {
  const match = LEVEL_CATALOG.find((level) => level.id === year);
  if (match) return match.label;
  if (year?.startsWith("Year")) return `Level ${year.replace("Year ", "").trim()}`;
  return year ?? "Level 1";
}
