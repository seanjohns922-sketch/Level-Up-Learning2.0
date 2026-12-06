import { RELIQ_KIDS_VIOLET, reliqRealmColor } from "@/components/brand/ReliqRealmLogo";
import { finishButton, hexToRgb, type Rgb } from "@/components/finish/finishTheme";
import { REALM_REGISTRY, tryCanonicalRealmId } from "@/lib/realms/realm-registry";

/**
 * Every colour the brain breaks use, in one place. They follow the finish screens
 * (palette D, "charcoal", 6 Dec 2026): a near-black night with the realm's own
 * colour as the only accent, plus gold stars and the gold XP chip. In a lesson the
 * accent is the realm the child is in; outside a realm it's the kids' violet.
 * Canvas games read these as strings; the DOM reads finishThemeVars and `BB_CSS_VARS`.
 */

const toHex = (c: Rgb) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const WHITE: Rgb = [255, 255, 255];
const BLACK: Rgb = [0, 0, 0];

/** Colours that are the same in every realm: gold rewards, light, the Fog. */
export const BB_THEME = {
  gold: "#ffd76a",
  goldHi: "#fff3c4",
  goldLo: "#f59e0b",
  light: "#fff6d8",
  firefly: "#ffe680",
  /** The Fog of Forgetfulness: a cold grey haze. */
  fog: "#b9b6c8",
  fogDeep: "#4a4756",
  danger: "#ff7a90",
  /** Text outline on canvas words. */
  outline: "rgba(8,9,11,0.8)",
} as const;

/** The maths realms a brain break can happen in (each has its own art in public/images/brain-breaks). */
export const BREAK_REALMS = ["number", "measurement", "space", "pattern", "statistics", "chance"] as const;
type BreakRealm = (typeof BREAK_REALMS)[number];

function breakRealm(realmId: string | null | undefined): BreakRealm | null {
  const canonical = tryCanonicalRealmId(realmId);
  return (BREAK_REALMS as readonly string[]).includes(canonical ?? "") ? (canonical as BreakRealm) : null;
}

export type BreakTheme = {
  realmId: BreakRealm | null;
  realmName: string | null;
  /** The realm colour and its lighter and darker forms. */
  accent: string;
  accentHi: string;
  accentLo: string;
  /** A soft light version for glows on the dark night. */
  accentGlow: string;
  /** Text on the accent colour: white or ink, whichever reads (WCAG AA). */
  accentInk: string;
  night: { top: string; mid: string; bottom: string };
};

/** The charcoal night with this realm's colour as the accent. */
export function breakTheme(realmId?: string | null): BreakTheme {
  const known = breakRealm(realmId);
  const accent = hexToRgb(known ? reliqRealmColor(known) : RELIQ_KIDS_VIOLET);
  const base: Rgb = [10, 11, 13], tint: Rgb = [52, 55, 62];
  const at = (t: number) => mix(base, tint, t * 0.55);
  return {
    realmId: known,
    realmName: known ? REALM_REGISTRY[known].name : null,
    accent: toHex(accent),
    accentHi: toHex(mix(accent, WHITE, 0.32)),
    accentLo: toHex(mix(accent, BLACK, 0.22)),
    accentGlow: toHex(mix(accent, WHITE, 0.45)),
    accentInk: toHex(finishButton(accent).ink),
    night: { top: toHex(at(0.55)), mid: toHex(at(1)), bottom: toHex(at(0.3)) },
  };
}

/** The brain breaks' own CSS variables (the gold). The stage sets finishThemeVars for everything else. */
export const BB_CSS_VARS: Record<string, string> = {
  "--bb-gold": BB_THEME.gold,
  "--bb-gold-hi": BB_THEME.goldHi,
  "--bb-gold-lo": BB_THEME.goldLo,
};

/** Each realm's own art, for the Misty Window views and behind the how-to and win cards. */
export function realmArt(realmId: BreakRealm | null): [string, string] | null {
  return realmId ? [`/images/brain-breaks/${realmId}-1.jpg`, `/images/brain-breaks/${realmId}-2.jpg`] : null;
}
