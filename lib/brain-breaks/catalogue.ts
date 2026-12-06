// ── Brain breaks: the set ───────────────────────────────────────────────────
// A brain break is a 60–90 second rest in the middle of a lesson: a short screen
// game (touch, mouse or keyboard), then back to the lesson. It is never maths.
//
// Juniors (Ground → Level 2) get big, simple, read-aloud games that are always
// won. Seniors (Level 3 → 6) get skill games with a score and a personal best.
//
// Sean, 6 Dec 2026: no breaks that make children get up (Copy the Explorer, Freeze
// Dance, Power Moves) and no breathing breaks (Balloon, Box) for now. Both live in
// git history (commit "Brain breaks: remove the stand-up and breathing breaks").
//
// Adding a break is one entry here plus its component in components/brain-breaks/games.

import { BRAIN_BREAK_XP_CAP } from "@/lib/xp-rules";

export type BreakBand = "junior" | "senior";
export type BreakId =
  // Junior
  | "firefly-jar"
  | "misty-window"
  | "gem-tidy"
  // Senior
  | "fog-guard"
  | "beat-keeper"
  | "comet-hop"
  // Both bands (a gentle junior version, a scored senior one)
  | "glow-trail"
  | "fog-breaker";

export type BreakDef = {
  id: BreakId;
  title: string;
  /** "both": one game tuned per band (juniors: gentle and always won; seniors: scored). */
  band: BreakBand | "both";
  /** About how long it runs, in seconds (the how-to and the win moment add ~8 s). */
  seconds: number;
  /** The one-line how-to, read aloud. Short enough for a 3-second card. */
  howTo: Record<BreakBand, string>;
  /** What it rests or moves (shown to adults in the preview, and in the notes). */
  rests: string;
  /** Has a score and a personal best (seniors' skill games; a "both" game is scored for seniors only). */
  scored: boolean;
  /** Win-card headlines the game can show, read aloud (kept here so the voice recordings cover them). */
  winLines: readonly string[];
};

export const BREAKS: readonly BreakDef[] = [
  {
    id: "firefly-jar", title: "Firefly Jar", band: "junior", seconds: 60, scored: false,
    howTo: { junior: "Tap the fireflies to fill your jar with light!", senior: "Tap the fireflies to fill your jar with light!" },
    rests: "Eyes follow slow, soft movement; gentle tapping. Calming.",
    winLines: ["Your jar is glowing!"],
  },
  {
    id: "misty-window", title: "Misty Window", band: "junior", seconds: 60, scored: false,
    howTo: { junior: "Rub the window with your hand to wipe the fog away!", senior: "Rub the window with your hand to wipe the fog away!" },
    rests: "Big rubbing arm movements; a picture to discover. Crosses the midline.",
    winLines: ["Crystal clear!"],
  },
  {
    id: "gem-tidy", title: "Gem Tidy-Up", band: "junior", seconds: 55, scored: false,
    howTo: { junior: "Drag every gem into the treasure chest!", senior: "Drag every gem into the treasure chest!" },
    rests: "Slow drag-and-drop with the whole arm; a tidy, finished feeling.",
    winLines: ["All tidy!"],
  },
  {
    id: "fog-guard", title: "Fog Guard", band: "senior", seconds: 60, scored: true,
    howTo: { junior: "Spin your shield to block the fog. Let the gold through!", senior: "Spin your shield to block the fog. Let the gold through!" },
    rests: "Quick eyes all around the screen, fast reactions, big combos.",
    winLines: ["Fog smashed!", "Fog blocked!"],
  },
  {
    id: "beat-keeper", title: "Beat Keeper", band: "senior", seconds: 60, scored: true,
    howTo: { junior: "Tap left or right when each ring lands on its gem.", senior: "Tap left or right when each ring lands on its gem." },
    rests: "Rhythm and timing with both hands; a steady beat resets attention.",
    winLines: ["Right on the beat!", "Nice rhythm!"],
  },
  {
    id: "comet-hop", title: "Comet Hop", band: "senior", seconds: 60, scored: true,
    howTo: { junior: "Tap to hop your comet between the rings. Grab the stardust, dodge the fog!", senior: "Tap to hop your comet between the rings. Grab the stardust, dodge the fog!" },
    rests: "One-touch timing with a clear head; looks ahead, plans a path.",
    winLines: ["Stellar flying!", "Nice flying!"],
  },
  {
    id: "glow-trail", title: "Glow Trail", band: "both", seconds: 60, scored: true,
    howTo: { junior: "Swipe or tap to steer your glowing trail. Collect the treasure!", senior: "Swipe or use the arrows to steer. Grab the treasure. Miss the walls and your tail!" },
    rests: "Steering a growing trail round a big board: planning ahead, calm focus. Juniors pass through walls and can't crash.",
    winLines: ["What a long trail!", "Trail master!", "Great steering!"],
  },
  {
    id: "fog-breaker", title: "Fog Breaker", band: "both", seconds: 60, scored: true,
    howTo: { junior: "Move the bar to bounce the light. Break all the fog!", senior: "Move the bar to bounce the light and break the fog. Don't let it fall!" },
    rests: "Tracking a bouncing light and moving to meet it; each cloud cleared shows more of the realm behind.",
    winLines: ["Fog cleared!", "Wall smashed!", "Nice breaking!"],
  },
];

export function breakDef(id: BreakId): BreakDef {
  const def = BREAKS.find((b) => b.id === id);
  if (!def) throw new Error(`Unknown brain break: ${id}`);
  return def;
}

/** Seniors keep a score and a personal best; juniors never do. */
export function isScored(def: BreakDef, band: BreakBand): boolean {
  return def.scored && band === "senior";
}

/** Every line a brain break reads aloud: the how-to cards and the win headlines (for Miranda's recordings). */
export function brainBreakVoiceLines(): string[] {
  const lines = new Set<string>(["Brain break done!"]);
  for (const b of BREAKS) {
    const bands: BreakBand[] = b.band === "both" ? ["junior", "senior"] : [b.band];
    for (const band of bands) lines.add(b.howTo[band]);
    for (const line of b.winLines) lines.add(line);
  }
  return [...lines];
}

/** Ground (Prep) → Level 2 are junior; Level 3+ are senior. */
export function bandForLevel(levelNumber: number): BreakBand {
  return levelNumber <= 2 ? "junior" : "senior";
}

/** The breaks a band can get: its own plus the shared ones, in gallery order. */
export function breaksForBand(band: BreakBand): BreakDef[] {
  return BREAKS.filter((b) => b.band === band || b.band === "both");
}

export type BrainBreakPick = { id: BreakId; band: BreakBand };

/** Pick a brain break for the student's level. A lesson never gets the same break twice. */
export function pickBrainBreak(levelNumber: number, opts?: { after?: BreakId | null; random?: () => number }): BrainBreakPick {
  const band = bandForLevel(levelNumber);
  const pool = breaksForBand(band);
  const notSame = pool.filter((b) => b.id !== opts?.after);
  const choices = notSame.length ? notSame : pool;
  const roll = (opts?.random ?? Math.random)();
  return { id: choices[Math.min(choices.length - 1, Math.floor(roll * choices.length))]!.id, band };
}

/**
 * Brain-break XP for a finished break: the same rule as before, 5 for taking part
 * up to 10 for a full effort. The server caps it at 10 and decides what is paid.
 */
export function brainBreakXp(effort: number): number {
  const safe = Number.isFinite(effort) ? Math.max(0, Math.min(1, effort)) : 0;
  const floor = BRAIN_BREAK_XP_CAP / 2;
  return Math.round(floor + (BRAIN_BREAK_XP_CAP - floor) * safe);
}
