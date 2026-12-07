import { getLegendArtwork } from "./legend-artwork";

export type LegendRealmId =
  | "number-nexus"
  | "measurelands"
  | "starpath"
  | "pattern-peaks"
  | "chance-hollow"
  | "statistica";
export type LegendStrand = "Number" | "Measurement" | "Space" | "Algebra" | "Probability" | "Statistics";

export type LegendStats = {
  calculation: number;
  speed: number;
  accuracy: number;
};

export type LegendImages = {
  avatar: string;
  cardFront: string;
  cardBack: string;
};

export type Legend = {
  id: string;
  realmId: LegendRealmId;
  yearLabel: string;
  strand: LegendStrand;
  name: string;
  description: string;
  stars: number;
  stats: LegendStats;
  images: LegendImages;
  unlockVideoUrl?: string;
  showcaseVideoUrl?: string;
};

const YEAR_LABELS = ["Prep", "Year 1", "Year 2", "Year 3", "Year 4", "Year 5", "Year 6"] as const;

function legendVideoUrl(slug: string) {
  return `/videos/legends/${slug}.mp4`;
}

function numberLegend(
  id: string,
  yearLabel: string,
  name: string,
  description: string,
  stars: number,
  stats: LegendStats,
  videoSlug: string,
): Legend {
  return {
    id,
    realmId: "number-nexus",
    yearLabel,
    strand: "Number",
    name,
    description,
    stars,
    stats,
    images: getLegendArtwork("number-nexus", yearLabel),
    unlockVideoUrl: legendVideoUrl(videoSlug),
    showcaseVideoUrl: legendVideoUrl(videoSlug),
  };
}

function measurelandsLegend(
  id: string,
  yearLabel: string,
  name: string,
  description: string,
  stars: number,
  stats: LegendStats,
  videoSlug: string,
): Legend {
  return {
    id,
    realmId: "measurelands",
    yearLabel,
    strand: "Measurement",
    name,
    description,
    stars,
    stats,
    images: getLegendArtwork("measurelands", yearLabel),
    unlockVideoUrl: legendVideoUrl(videoSlug),
    showcaseVideoUrl: legendVideoUrl(videoSlug),
  };
}

function starpathLegend(
  id: string,
  yearLabel: string,
  name: string,
  description: string,
  stars: number,
  stats: LegendStats,
  videoSlug: string,
): Legend {
  return {
    id,
    realmId: "starpath",
    yearLabel,
    strand: "Space",
    name,
    description,
    stars,
    stats,
    images: getLegendArtwork("starpath", yearLabel),
    unlockVideoUrl: legendVideoUrl(videoSlug),
    showcaseVideoUrl: legendVideoUrl(videoSlug),
  };
}

function statisticaLegend(
  id: string,
  yearLabel: string,
  name: string,
  description: string,
  stars: number,
  stats: LegendStats,
  videoSlug: string,
): Legend {
  return {
    id,
    realmId: "statistica",
    yearLabel,
    strand: "Statistics",
    name,
    description,
    stars,
    stats,
    images: getLegendArtwork("statistica", yearLabel),
    unlockVideoUrl: legendVideoUrl(videoSlug),
    showcaseVideoUrl: legendVideoUrl(videoSlug),
  };
}

function patternPeaksLegend(
  id: string,
  yearLabel: string,
  name: string,
  description: string,
  stars: number,
  stats: LegendStats,
  videoSlug: string,
): Legend {
  return {
    id,
    realmId: "pattern-peaks",
    yearLabel,
    strand: "Algebra",
    name,
    description,
    stars,
    stats,
    images: getLegendArtwork("pattern-peaks", yearLabel),
    unlockVideoUrl: legendVideoUrl(videoSlug),
    showcaseVideoUrl: legendVideoUrl(videoSlug),
  };
}

function chanceHollowLegend(
  id: string,
  yearLabel: string,
  name: string,
  description: string,
  stars: number,
  stats: LegendStats,
  videoSlug: string,
): Legend {
  return {
    id,
    realmId: "chance-hollow",
    yearLabel,
    strand: "Probability",
    name,
    description,
    stars,
    stats,
    images: getLegendArtwork("chance-hollow", yearLabel),
    unlockVideoUrl: legendVideoUrl(videoSlug),
    showcaseVideoUrl: legendVideoUrl(videoSlug),
  };
}

const LEGENDS: Legend[] = [
  numberLegend(
    "numbot-bouncer-prep",
    "Prep",
    "Numbot Bouncer",
    "Foundation number champion in training.",
    0.5,
    { calculation: 35, speed: 30, accuracy: 40 },
    "numbot-bouncer",
  ),
  numberLegend(
    "numbot-counter-y1",
    "Year 1",
    "Numbot Counter",
    "Counts, orders, and groups with confidence.",
    1,
    { calculation: 40, speed: 40, accuracy: 45 },
    "numbot-counter",
  ),
  numberLegend(
    "numbot-builder-y2",
    "Year 2",
    "Numbot Builder",
    "Builds strategies and partitions numbers efficiently.",
    2,
    { calculation: 50, speed: 50, accuracy: 50 },
    "numbot-builder",
  ),
  numberLegend(
    "numbot-processor-y3",
    "Year 3",
    "Numbot Processor",
    "Processes number tasks quickly with growing accuracy.",
    3,
    { calculation: 55, speed: 60, accuracy: 55 },
    "numbot-processor",
  ),
  numberLegend(
    "numbot-solver-y4",
    "Year 4",
    "Numbot Solver",
    "Solves multi-step number problems using efficient strategies and precision.",
    4,
    { calculation: 65, speed: 70, accuracy: 60 },
    "numbot-solver",
  ),
  numberLegend(
    "numbot-calculator-y5",
    "Year 5",
    "Numbot Calculator",
    "Calculates efficiently and explains strategies clearly.",
    5,
    { calculation: 75, speed: 70, accuracy: 75 },
    "numbot-calculator",
  ),
  numberLegend(
    "numbot-equationator-y6",
    "Year 6",
    "Numbot Equationator",
    "Masters complex number thinking and equations.",
    6,
    { calculation: 85, speed: 80, accuracy: 85 },
    "numbot-equationator",
  ),
  measurelandsLegend(
    "meazurex-pebble-y0",
    "Prep",
    "Meazurex Pebble",
    "Begins the measuring journey by noticing size, weight, and capacity in the world around them.",
    0.5,
    { calculation: 30, speed: 34, accuracy: 42 },
    "meazurex-pebble",
  ),
  measurelandsLegend(
    "meazurex-ticklet-y1",
    "Year 1",
    "Meazurex Ticklet",
    "Measures with informal units and compares lengths, mass, capacity, and time with growing confidence.",
    1,
    { calculation: 40, speed: 42, accuracy: 48 },
    "meazurex-ticklet",
  ),
  measurelandsLegend(
    "meazurex-measurer-y2",
    "Year 2",
    "Meazurex Measurer",
    "Uses stronger measuring strategies and clearer comparisons across the Measurelands realms.",
    2,
    { calculation: 50, speed: 48, accuracy: 55 },
    "meazurex-measurer",
  ),
  measurelandsLegend(
    "meazurex-tracker-y3",
    "Year 3",
    "Meazurex Tracker",
    "Tracks changing quantities and reads measurement clues with precision.",
    3,
    { calculation: 58, speed: 56, accuracy: 60 },
    "meazurex-tracker",
  ),
  measurelandsLegend(
    "meazurex-balancer-y4",
    "Year 4",
    "Meazurex Balancer",
    "Balances units, scale, and reasoned measurement decisions across complex tasks.",
    4,
    { calculation: 66, speed: 62, accuracy: 68 },
    "meazurex-balancer",
  ),
  measurelandsLegend(
    "meazurex-calibrator-y5",
    "Year 5",
    "Meazurex Calibrator",
    "Calibrates measurements carefully and chooses efficient tools with expert judgement.",
    5,
    { calculation: 76, speed: 70, accuracy: 78 },
    "meazurex-calibrator",
  ),
  measurelandsLegend(
    "meazurex-timewielder-y6",
    "Year 6",
    "Meazurex Timewielder",
    "Commands advanced measurement, scale, and time with legendary control.",
    6,
    { calculation: 84, speed: 78, accuracy: 86 },
    "meazurex-timewielder",
  ),
  starpathLegend(
    "geospin-explorer-y0",
    "Prep",
    "Geospin Explorer",
    "Begins exploring familiar shapes and positions across the Starpath realm.",
    0.5,
    { calculation: 35, speed: 30, accuracy: 40 },
    "geospin-explorer",
  ),
  starpathLegend(
    "geospin-roller-y1",
    "Year 1",
    "Geospin Roller",
    "Begins the Starpath journey by recognising, sorting, and creating shapes with confidence.",
    1,
    { calculation: 40, speed: 42, accuracy: 48 },
    "geospin-roller",
  ),
  starpathLegend(
    "geospin-mapper-y2",
    "Year 2",
    "Geospin Mapper",
    "Maps shapes, positions, and spatial relationships across the Starpath realm.",
    2,
    { calculation: 50, speed: 48, accuracy: 55 },
    "geospin-mapper",
  ),
  starpathLegend(
    "geospin-navigator-y3",
    "Year 3",
    "Geospin Navigator",
    "Navigates increasingly complex spatial challenges with precision and insight.",
    3,
    { calculation: 58, speed: 56, accuracy: 60 },
    "geospin-navigator",
  ),
  starpathLegend(
    "geospin-shapeshifter-y4",
    "Year 4",
    "Geospin Shapeshifter",
    "Transforms and reasons about shapes across challenging Starpath missions.",
    4,
    { calculation: 66, speed: 62, accuracy: 68 },
    "geospin-shapeshifter",
  ),
  starpathLegend(
    "geospin-galaxycrafter-y5",
    "Year 5",
    "Geospin Galaxycrafter",
    "Crafts sophisticated spatial strategies and geometric solutions.",
    5,
    { calculation: 76, speed: 70, accuracy: 78 },
    "geospin-galaxycrafter",
  ),
  starpathLegend(
    "geospin-starweaver-y6",
    "Year 6",
    "Geospin Starweaver",
    "Weaves advanced geometric reasoning into legendary Starpath discoveries.",
    6,
    { calculation: 84, speed: 78, accuracy: 86 },
    "geospin-starweaver",
  ),
  patternPeaksLegend(
    "patternox-wigglecode-y3",
    "Year 3",
    "Patternox Wigglecode",
    "Spots changing patterns and follows rules through every twist in the trail.",
    3,
    { calculation: 58, speed: 56, accuracy: 62 },
    "patternox-wigglecode",
  ),
  patternPeaksLegend(
    "patternox-sequencer-y4",
    "Year 4",
    "Patternox Sequencer",
    "Connects number sequences, equivalent statements, and efficient algebraic rules.",
    4,
    { calculation: 67, speed: 63, accuracy: 70 },
    "patternox-sequencer",
  ),
  patternPeaksLegend(
    "patternox-solver-y5",
    "Year 5",
    "Patternox Solver",
    "Uses inverse operations and number properties to solve unknown values with confidence.",
    5,
    { calculation: 77, speed: 71, accuracy: 80 },
    "patternox-solver",
  ),
  patternPeaksLegend(
    "patternox-codemaster-y6",
    "Year 6",
    "Patternox Codemaster",
    "Masters growing patterns, algorithms, brackets, and multi-operation equations.",
    6,
    { calculation: 86, speed: 80, accuracy: 88 },
    "patternox-codemaster",
  ),
  chanceHollowLegend(
    "chanzia-spin-y3",
    "Year 3",
    "Chanzia Spin",
    "Reads chance clues, lists possible outcomes, and notices how trial results can vary.",
    3,
    { calculation: 56, speed: 58, accuracy: 62 },
    "chanzia-spin",
  ),
  chanceHollowLegend(
    "chanzia-flick-y4",
    "Year 4",
    "Chanzia Flick",
    "Builds fair games and compares probability fractions with sharp precision.",
    4,
    { calculation: 66, speed: 70, accuracy: 72 },
    "chanzia-flick",
  ),
  chanceHollowLegend(
    "chanzia-roller-y5",
    "Year 5",
    "Chanzia Roller",
    "Maps complex outcomes and tests probability claims with frequency evidence.",
    5,
    { calculation: 76, speed: 75, accuracy: 80 },
    "chanzia-roller",
  ),
  chanceHollowLegend(
    "chanzia-master-y6",
    "Year 6",
    "Master Chanzia",
    "Commands probability scales, simulations, and long-run evidence.",
    6,
    { calculation: 88, speed: 84, accuracy: 92 },
    "chanzia-master",
  ),
  statisticaLegend(
    "datara-picker-y1",
    "Year 1",
    "Datara Picker",
    "Collects facts, observations, and details that begin every great discovery.",
    1,
    { calculation: 42, speed: 40, accuracy: 48 },
    "datara-picker",
  ),
  statisticaLegend(
    "datara-sorter-y2",
    "Year 2",
    "Datara Sorter",
    "Sorts and organises information so useful patterns can emerge.",
    2,
    { calculation: 50, speed: 48, accuracy: 56 },
    "datara-solver",
  ),
  statisticaLegend(
    "datara-grapher-y3",
    "Year 3",
    "Datara Grapher",
    "Turns collected information into clear displays that reveal a story.",
    3,
    { calculation: 58, speed: 55, accuracy: 62 },
    "datara-grapher",
  ),
  statisticaLegend(
    "datara-analyst-y4",
    "Year 4",
    "Datara Analyst",
    "Compares data displays and uses evidence to explain meaningful findings.",
    4,
    { calculation: 66, speed: 62, accuracy: 69 },
    "datara-analyst",
  ),
  statisticaLegend(
    "datara-decoder-y5",
    "Year 5",
    "Datara Decoder",
    "Decodes complex datasets and identifies the patterns hidden within them.",
    5,
    { calculation: 76, speed: 70, accuracy: 78 },
    "datara-decoder",
  ),
  statisticaLegend(
    "datara-insightkeeper-y6",
    "Year 6",
    "Datara Insightkeeper",
    "Evaluates data with expert judgement and protects the insights it reveals.",
    6,
    { calculation: 85, speed: 79, accuracy: 87 },
    "datara-insightkeeper",
  ),
];

export function normalizeLegendRealmId(realmId?: string | null): LegendRealmId {
  if (realmId === "measurelands" || realmId === "measurement") return "measurelands";
  if (realmId === "starpath" || realmId === "starpath-realm" || realmId === "space") return "starpath";
  if (realmId === "pattern-peaks" || realmId === "pattern" || realmId === "algebra") {
    return "pattern-peaks";
  }
  if (realmId === "chance-hollow" || realmId === "chance" || realmId === "probability") {
    return "chance-hollow";
  }
  if (realmId === "statistica" || realmId === "statistics") return "statistica";
  return "number-nexus";
}

/** Character appearances always use cutouts, independently of card-front filenames. */
export function getLegendGuideImage(legend: Legend): string | null {
  return legend.images.avatar;
}

/** A real card by id; levels with no card in a realm (e.g. Pattern Peaks before Level 3) have none. */
export function getLegendById(id: string): Legend | null {
  return LEGENDS.find((legend) => legend.id === id) ?? null;
}

export function getAllLegends(realmId?: LegendRealmId): Legend[] {
  return realmId ? LEGENDS.filter((legend) => legend.realmId === realmId) : LEGENDS;
}

export function getLegendForYear(
  yearLabel: string,
  realmId: LegendRealmId = "number-nexus",
): Legend {
  const found = LEGENDS.find(
    (legend) => legend.realmId === realmId && legend.yearLabel === yearLabel,
  );

  return (
    found ?? {
      id: `unknown-legend-${realmId}-${yearLabel.toLowerCase().replace(/\s+/g, "-")}`,
      realmId,
      yearLabel,
      strand:
        realmId === "measurelands"
          ? "Measurement"
          : realmId === "starpath"
            ? "Space"
            : realmId === "pattern-peaks"
              ? "Algebra"
            : realmId === "chance-hollow"
              ? "Probability"
            : realmId === "statistica"
              ? "Statistics"
              : "Number",
      name: "Unknown Legend",
      description: "Legend data missing for this year.",
      stars: 1,
      stats: { calculation: 0, speed: 0, accuracy: 0 },
      images: getLegendArtwork(realmId, yearLabel),
      unlockVideoUrl: undefined,
      showcaseVideoUrl: undefined,
    }
  );
}

export function getLegendIdsUpToYear(
  yearLabel: string,
  realmId: LegendRealmId = "number-nexus",
) {
  const yearIndex = YEAR_LABELS.indexOf(yearLabel as (typeof YEAR_LABELS)[number]);
  if (yearIndex === -1) return [];
  return YEAR_LABELS.slice(0, yearIndex + 1)
    .map((label) => LEGENDS.find((legend) => legend.realmId === realmId && legend.yearLabel === label)?.id)
    .filter((id): id is string => Boolean(id));
}

export function getLegendIdsBeforeYear(
  yearLabel: string,
  realmId: LegendRealmId = "number-nexus",
) {
  const yearIndex = YEAR_LABELS.indexOf(yearLabel as (typeof YEAR_LABELS)[number]);
  if (yearIndex <= 0) return [];
  return YEAR_LABELS.slice(0, yearIndex)
    .map((label) => LEGENDS.find((legend) => legend.realmId === realmId && legend.yearLabel === label)?.id)
    .filter((id): id is string => Boolean(id));
}

/**
 * The realm's first RELIQ card, when `yearLabel` is the level its cards begin at (Ground in Number Nexus,
 * Measurelands and Starpath; Level 1 in Statistica; Level 3 in Pattern Peaks and Chance Hollow). Null at
 * every other level, and at levels with no card (Levels 7 and 8).
 */
export function getRealmFirstLegend(
  yearLabel: string,
  realmId: LegendRealmId = "number-nexus",
): Legend | null {
  if (getLegendIdsBeforeYear(yearLabel, realmId).length > 0) return null;
  const [first] = getLegendIdsUpToYear(yearLabel, realmId);
  return first ? getLegendById(first) : null;
}

export function getEffectiveUnlockedLegendIds(
  yearLabel: string | null | undefined,
  unlockedIds: string[] | null | undefined,
  realmId: LegendRealmId = "number-nexus",
) {
  return Array.from(
    new Set([
      ...(unlockedIds ?? []),
      ...(yearLabel ? getLegendIdsBeforeYear(yearLabel, realmId) : []),
    ]),
  );
}
