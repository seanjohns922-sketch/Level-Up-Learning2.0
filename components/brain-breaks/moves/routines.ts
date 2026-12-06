/**
 * The moves the explorer can show, and the routines built from them. A pose is
 * what the explorer rig can really do (the same rig the battle podium uses):
 * arms lifted out to the sides (0 hangs down, π points straight up), a hop, a
 * sink, a lean forward or to the side, a turn, and walking legs. Every move here
 * is one the explorer visibly performs, so children copy what they see.
 */
import type { BreakBand, BreakId } from "@/lib/brain-breaks/catalogue";

export type Pose = { hop: number; sink: number; lean: number; side: number; turn: number; arms: { left: number; right: number }; walking: boolean; running: boolean };

export const STAND: Pose = { hop: 0, sink: 0, lean: 0, side: 0, turn: 0, arms: { left: 0.12, right: 0.12 }, walking: false, running: false };

const pose = (p: Partial<Pose>): Pose => ({ ...STAND, ...p, arms: p.arms ?? STAND.arms });
const wave = (t: number, period: number) => Math.sin((t / period) * Math.PI * 2);
const bounce = (t: number, period: number) => Math.abs(Math.sin((t / period) * Math.PI));

export type MoveId = "reach-up" | "star-jumps" | "march" | "flap" | "twist" | "side-stretch" | "bunny-hops" | "punch-sky" | "run" | "shake" | "tiptoe" | "arms-down";

/** `t` is seconds into the move. `beat` is how long one repeat takes (for counting reps). */
export const MOVES: Record<MoveId, { beat: number; pose: (t: number) => Pose }> = {
  "reach-up": { beat: 2, pose: (t) => pose({ arms: { left: 2.95, right: 2.95 }, hop: 0.03 + bounce(t, 2) * 0.04 }) },
  "star-jumps": {
    beat: 0.9,
    pose: (t) => {
      const b = bounce(t, 0.9);
      return pose({ hop: b * 0.42, arms: { left: 0.35 + b * 2.5, right: 0.35 + b * 2.5 } });
    },
  },
  march: { beat: 0.9, pose: (t) => pose({ walking: true, hop: bounce(t, 0.45) * 0.04, arms: { left: 0.18, right: 0.18 } }) },
  run: { beat: 0.5, pose: (t) => pose({ walking: true, running: true, hop: bounce(t, 0.25) * 0.07, lean: 0.12, arms: { left: 0.2, right: 0.2 } }) },
  flap: { beat: 0.8, pose: (t) => { const f = 0.5 + 0.5 * wave(t, 0.8); return pose({ hop: f * 0.08, arms: { left: 0.5 + f * 1.8, right: 0.5 + f * 1.8 } }); } },
  twist: { beat: 1.4, pose: (t) => pose({ turn: wave(t, 1.4) * 0.75, arms: { left: 1.5, right: 1.5 } }) },
  "side-stretch": {
    beat: 3,
    pose: (t) => {
      const s = wave(t, 3.2);
      return pose({ side: s * 0.28, arms: { left: s < 0 ? 2.9 : 0.2, right: s > 0 ? 2.9 : 0.2 } });
    },
  },
  "bunny-hops": { beat: 0.55, pose: (t) => pose({ hop: bounce(t, 0.55) * 0.3, sink: 0.04, lean: 0.12, arms: { left: 0.5, right: 0.5 } }) },
  "punch-sky": {
    beat: 0.6,
    pose: (t) => {
      const left = Math.floor(t / 0.6) % 2 === 0;
      const k = bounce(t, 0.6);
      return pose({ hop: k * 0.06, turn: (left ? -1 : 1) * 0.18, arms: { left: left ? 0.6 + k * 2.4 : 0.6, right: left ? 0.6 : 0.6 + k * 2.4 } });
    },
  },
  shake: { beat: 0.3, pose: (t) => pose({ hop: bounce(t, 0.22) * 0.05, turn: Math.sin(t * 23) * 0.15, side: Math.sin(t * 17) * 0.06, arms: { left: 0.9 + Math.sin(t * 29) * 0.5, right: 0.9 + Math.sin(t * 31 + 1) * 0.5 } }) },
  tiptoe: { beat: 3, pose: (t) => pose({ hop: 0.08 + wave(t, 3) * 0.02, arms: { left: 3.0, right: 3.0 }, side: wave(t, 4) * 0.05 }) },
  "arms-down": { beat: 4, pose: (t) => { const k = Math.min(1, t / 4); return pose({ arms: { left: 2.9 - k * 2.75, right: 2.9 - k * 2.75 }, sink: k * 0.02 }); } },
};

export type Step = { move: MoveId; seconds: number; label: string; say: string; reps?: number };

export const COPY_THE_EXPLORER: Step[] = [
  { move: "reach-up", seconds: 7, label: "Reach up high!", say: "Reach up high, like a tall tree!" },
  { move: "star-jumps", seconds: 9, label: "Star jumps!", say: "Star jumps! Jump and clap up high!" },
  { move: "march", seconds: 9, label: "March on the spot!", say: "March on the spot. Knees up!" },
  { move: "flap", seconds: 8, label: "Flap like a bird!", say: "Flap your wings like a bird!" },
  { move: "bunny-hops", seconds: 8, label: "Bunny hops!", say: "Little bunny hops!" },
  { move: "twist", seconds: 8, label: "Twist and turn!", say: "Twist side to side." },
  { move: "side-stretch", seconds: 9, label: "Big side stretch", say: "Reach over to one side, then the other." },
  { move: "arms-down", seconds: 5, label: "Arms down slowly", say: "And arms down, nice and slow." },
];

export const POWER_MOVES: Step[] = [
  { move: "star-jumps", seconds: 9.5, label: "10 star jumps", say: "Ten star jumps. Count with me!", reps: 10 },
  { move: "punch-sky", seconds: 7.2, label: "Punch the sky", say: "Punch the sky! Left, right, left, right.", reps: 12 },
  { move: "twist", seconds: 8.4, label: "Power twists", say: "Twist all the way round, side to side.", reps: 6 },
  { move: "run", seconds: 8, label: "Run on the spot!", say: "Run on the spot. Fast feet!" },
  { move: "side-stretch", seconds: 9.6, label: "Side stretch", say: "Big stretch to each side." },
  { move: "flap", seconds: 8, label: "Big arm flaps", say: "Big arm flaps, all the way up.", reps: 10 },
  { move: "shake", seconds: 5, label: "Shake it out!", say: "Shake it all out!" },
  { move: "tiptoe", seconds: 6, label: "Tall on tiptoes", say: "Up tall on your tiptoes. Breathe in. And relax." },
];

/** Freeze Dance: the dancing mixes these moves; freezing holds a statue pose. */
export const DANCE_MOVES: MoveId[] = ["flap", "twist", "punch-sky", "bunny-hops", "shake", "march"];

export type Freeze = { label: string; say: string; pose: Pose };
export const FREEZES: Record<BreakBand, Freeze[]> = {
  junior: [
    { label: "Freeze!", say: "Freeze!", pose: pose({ arms: { left: 2.4, right: 0.4 }, side: 0.1 }) },
    { label: "Freeze!", say: "Freeze!", pose: pose({ arms: { left: 1.6, right: 1.6 } }) },
    { label: "Freeze!", say: "Freeze!", pose: pose({ arms: { left: 2.95, right: 2.95 } }) },
  ],
  senior: [
    { label: "Freeze: arms up!", say: "Freeze! Arms up high!", pose: pose({ arms: { left: 2.95, right: 2.95 } }) },
    { label: "Freeze: like a star!", say: "Freeze like a star!", pose: pose({ arms: { left: 1.9, right: 1.9 } }) },
    { label: "Freeze: lean over!", say: "Freeze! Lean over to the side!", pose: pose({ side: 0.3, arms: { left: 0.2, right: 2.8 } }) },
    { label: "Freeze: one arm up!", say: "Freeze! One arm up!", pose: pose({ arms: { left: 0.15, right: 2.95 } }) },
  ],
};

export type Segment =
  | { kind: "move"; step: Step; seconds: number }
  | { kind: "dance"; moves: MoveId[]; seconds: number }
  | { kind: "freeze"; freeze: Freeze; seconds: number };

export function plan(id: BreakId, band: BreakBand): Segment[] {
  if (id === "copy-the-explorer") return COPY_THE_EXPLORER.map((step) => ({ kind: "move", step, seconds: step.seconds }));
  if (id === "power-moves") return POWER_MOVES.map((step) => ({ kind: "move", step, seconds: step.seconds }));
  const out: Segment[] = [];
  const freezes = FREEZES[band];
  for (let round = 0; round < 7; round++) {
    const seconds = band === "junior" ? 4.5 + Math.random() * 2.5 : 4 + Math.random() * 3.5;
    const moves = [...DANCE_MOVES].sort(() => Math.random() - 0.5).slice(0, 3);
    out.push({ kind: "dance", moves, seconds });
    out.push({ kind: "freeze", freeze: freezes[round % freezes.length]!, seconds: band === "junior" ? 3 : 2.6 });
  }
  return out;
}

export const poseAt = (seg: Segment, t: number): Pose => {
  if (seg.kind === "move") return MOVES[seg.step.move].pose(t);
  if (seg.kind === "freeze") return seg.freeze.pose;
  const move = seg.moves[Math.floor(Math.max(0, t) / 2) % seg.moves.length]!;
  return MOVES[move].pose(t);
};

