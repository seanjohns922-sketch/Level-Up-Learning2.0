// The Battle Arena's measurements and colours, shared by the bowl and duel (BattleArena.tsx) and the
// building round them (ArenaStadium.tsx). Units are metres; the podiums sit on the x axis, yours at -x.

/** The bowl: its radius, the height of its rim, and how deep the dish dips below the rim. */
export const BOWL_R = 9, RIM_H = 1.75, DEPTH = 1.5;
/** How far out from the middle each launch podium stands. */
export const PODIUM_X = BOWL_R + 3.6;

/** The lower stands: where they start, and the run and rise of each of their rows. */
export const LOWER = { inner: 15, run: 1.6, rise: 0.9, rows: 8, base: 0.5 } as const;
/** The upper tier, behind and above the lower stands. */
export const UPPER = { inner: 28.4, run: 1.35, rise: 1.05, rows: 7, base: 8.8 } as const;
/** The outer wall and the underside of the roof. */
export const WALL_R = 39.4, ROOF_Y = 24;

export const VIOLET = "#a855f7", LIME = "#83e300", CYAN = "#38e1ff", GOLD = "#ffd27a";
