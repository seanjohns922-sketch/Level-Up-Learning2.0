// ── Brain breaks: the set ───────────────────────────────────────────────────
// A brain break is a 60–90 second rest in the middle of a lesson that gets the
// brain and body moving, then hands back to the lesson. It is never maths.
//
// Juniors (Ground → Level 2) get big, simple, read-aloud breaks that are always
// won. Seniors (Level 3 → 6) get skill games with a score to beat, plus the same
// kinds of movement and calm breaks. Every break is one of three kinds:
//   game  — a short screen game (touch, mouse or keyboard)
//   move  — stand up and move with the explorer (no camera, works in a class)
//   calm  — a breathing break
//
// Adding a break is one entry here plus its component in components/brain-breaks.

import { BRAIN_BREAK_XP_CAP } from "@/lib/xp-rules";

export type BreakBand = "junior" | "senior";
export type BreakKind = "game" | "move" | "calm";

export type BreakId =
  // Junior
  | "firefly-jar"
  | "misty-window"
  | "gem-tidy"
  | "copy-the-explorer"
  | "balloon-breathing"
  // Senior
  | "fog-guard"
  | "beat-keeper"
  | "comet-hop"
  | "power-moves"
  | "box-breathing"
  // Both bands (tuned per band)
  | "freeze-dance";

export type BreakDef = {
  id: BreakId;
  title: string;
  band: BreakBand | "both";
  kind: BreakKind;
  /** About how long it runs, in seconds (the how-to and the win moment add ~8 s). */
  seconds: number;
  /** The one-line how-to, read aloud. Short enough for a 3-second card. */
  howTo: Record<BreakBand, string>;
  /** What it rests or moves (shown to adults in the preview, and in the notes). */
  rests: string;
  /** Has a score and a personal best (seniors' skill games). */
  scored: boolean;
};

export const BREAKS: readonly BreakDef[] = [
  {
    id: "firefly-jar", title: "Firefly Jar", band: "junior", kind: "game", seconds: 60, scored: false,
    howTo: { junior: "Tap the fireflies to fill your jar with light!", senior: "Tap the fireflies to fill your jar with light!" },
    rests: "Eyes follow slow, soft movement; gentle tapping. Calming.",
  },
  {
    id: "misty-window", title: "Misty Window", band: "junior", kind: "game", seconds: 60, scored: false,
    howTo: { junior: "Rub the window with your hand to wipe the fog away!", senior: "Rub the window with your hand to wipe the fog away!" },
    rests: "Big rubbing arm movements; a picture to discover. Crosses the midline.",
  },
  {
    id: "gem-tidy", title: "Gem Tidy-Up", band: "junior", kind: "game", seconds: 55, scored: false,
    howTo: { junior: "Drag every gem into the treasure chest!", senior: "Drag every gem into the treasure chest!" },
    rests: "Slow drag-and-drop with the whole arm; a tidy, finished feeling.",
  },
  {
    id: "copy-the-explorer", title: "Copy the Explorer", band: "junior", kind: "move", seconds: 70, scored: false,
    howTo: { junior: "Stand up! Copy what the explorer does.", senior: "Stand up! Copy what the explorer does." },
    rests: "Whole body: reach, star jumps, march, hop, wiggle, stretch.",
  },
  {
    id: "freeze-dance", title: "Freeze Dance", band: "both", kind: "move", seconds: 60, scored: false,
    howTo: { junior: "Stand up and dance! When it says freeze, stop like a statue!", senior: "Dance when it says dance. Freeze in the pose it shows you!" },
    rests: "Whole body dancing, then stopping on cue: self-control and listening.",
  },
  {
    id: "balloon-breathing", title: "Balloon Breathing", band: "junior", kind: "calm", seconds: 60, scored: false,
    howTo: { junior: "Breathe in to blow up the balloon. Breathe out slowly.", senior: "Breathe in to blow up the balloon. Breathe out slowly." },
    rests: "Five slow breaths. Settles a busy or upset body.",
  },
  {
    id: "fog-guard", title: "Fog Guard", band: "senior", kind: "game", seconds: 60, scored: true,
    howTo: { junior: "Spin your shield to block the fog. Let the gold through!", senior: "Spin your shield to block the fog. Let the gold through!" },
    rests: "Quick eyes all around the screen, fast reactions, big combos.",
  },
  {
    id: "beat-keeper", title: "Beat Keeper", band: "senior", kind: "game", seconds: 60, scored: true,
    howTo: { junior: "Tap left or right when each ring lands on its gem.", senior: "Tap left or right when each ring lands on its gem." },
    rests: "Rhythm and timing with both hands; a steady beat resets attention.",
  },
  {
    id: "comet-hop", title: "Comet Hop", band: "senior", kind: "game", seconds: 60, scored: true,
    howTo: { junior: "Tap to hop your comet between the rings. Grab the stardust, dodge the fog!", senior: "Tap to hop your comet between the rings. Grab the stardust, dodge the fog!" },
    rests: "One-touch timing with a clear head; looks ahead, plans a path.",
  },
  {
    id: "power-moves", title: "Power Moves", band: "senior", kind: "move", seconds: 75, scored: false,
    howTo: { junior: "Stand up! Do each move with the explorer.", senior: "Stand up! Do each move with the explorer. Count along!" },
    rests: "A short circuit: star jumps, punches, reaches, balance, arm circles.",
  },
  {
    id: "box-breathing", title: "Box Breathing", band: "senior", kind: "calm", seconds: 64, scored: false,
    howTo: { junior: "Follow the light around the box. In, hold, out, hold.", senior: "Follow the light around the box. In, hold, out, hold." },
    rests: "Four slow box breaths (4 in, 4 hold, 4 out, 4 hold). Calms and refocuses.",
  },
];

export function breakDef(id: BreakId): BreakDef {
  const def = BREAKS.find((b) => b.id === id);
  if (!def) throw new Error(`Unknown brain break: ${id}`);
  return def;
}

/** Ground (Prep) → Level 2 are junior; Level 3+ are senior. */
export function bandForLevel(levelNumber: number): BreakBand {
  return levelNumber <= 2 ? "junior" : "senior";
}

/** The breaks a band can get: its own plus the shared ones, in gallery order (games, then moves, then calm). */
export function breaksForBand(band: BreakBand): BreakDef[] {
  const order: Record<BreakKind, number> = { game: 0, move: 1, calm: 2 };
  return BREAKS.filter((b) => b.band === band || b.band === "both").sort((a, b) => order[a.kind] - order[b.kind]);
}

export type BrainBreakPick = { id: BreakId; band: BreakBand };

/**
 * Pick a brain break for the student's level. A lesson's second break is never
 * the same as the first and, where it can be, is a different kind (a screen game
 * is followed by moving or breathing), so a lesson always gets the body moving.
 */
export function pickBrainBreak(levelNumber: number, opts?: { after?: BreakId | null; random?: () => number }): BrainBreakPick {
  const band = bandForLevel(levelNumber);
  const pool = breaksForBand(band);
  const previous = opts?.after ? BREAKS.find((b) => b.id === opts.after) : undefined;
  const otherKind = previous ? pool.filter((b) => b.kind !== previous.kind) : pool;
  const notSame = pool.filter((b) => b.id !== previous?.id);
  const choices = otherKind.length ? otherKind : notSame.length ? notSame : pool;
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
