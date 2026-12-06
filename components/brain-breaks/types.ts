import type { BreakBand } from "@/lib/brain-breaks/catalogue";
import type { BreakTheme } from "./theme";

export type BreakResult = {
  /** 0..1: how much of the break the child did. Sets the XP (5 to 10). */
  effort: number;
  /** Seniors' skill games: the score for the personal best. */
  score?: number;
  /** The win moment's headline, e.g. "Your jar is glowing!" */
  title: string;
  /** One short line under it. */
  line: string;
  /** Stars to land on the win card (juniors always get 3). */
  stars?: number;
};

/** What the stage gives every break. */
export type BreakApi = {
  band: BreakBand;
  /** Charcoal night with the realm's colour as the accent. */
  theme: BreakTheme;
  reduced: boolean;
  /** 0..1 along the break, for the progress bar (written straight to the DOM, no re-render). */
  progress: (fraction: number) => void;
  /** Seniors' live score. */
  score: (points: number, combo?: number) => void;
  /** The break is over. Safe to call more than once; only the first counts. */
  finish: (result: BreakResult) => void;
  /** Say a short line aloud (the read-aloud voice), when talking is on for this child. */
  say: (line: string) => void;
};

export type BreakComponent = (props: { api: BreakApi }) => React.ReactNode;
