import { reliqRealmColor } from "@/components/brand/ReliqRealmLogo";

/**
 * Every colour the brain breaks use, in one place. They follow the finish screens
 * (Sean's pick, 6 Dec: palette "charcoal"): a near-black night with the realm's
 * own colour as the only accent, plus gold stars and the gold XP chip. In a lesson
 * the accent is the realm the child is in; outside a realm it's the kids' violet.
 * Canvas games read these as strings; the DOM reads them through `themeVars`.
 */

type Rgb = [number, number, number];
const hexToRgb = (value: string): Rgb => {
  const n = Number.parseInt(value.replace("#", ""), 16);
  return Number.isNaN(n) ? [139, 92, 246] : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const toHex = (c: Rgb) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
const triple = (c: Rgb) => c.map(Math.round).join(" ");
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const WHITE: Rgb = [255, 255, 255];
const BLACK: Rgb = [0, 0, 0];
const INK: Rgb = [16, 10, 30];

function luminance([r, g, b]: Rgb) {
  const lin = (v: number) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}
function contrast(a: Rgb, b: Rgb) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Colours that are the same in every realm: gold rewards, light, the Fog. */
export const BB_THEME = {
  gold: "#ffd76a",
  goldHi: "#fff3c4",
  goldLo: "#f59e0b",
  goldInk: "#2a1600",
  light: "#fff6d8",
  firefly: "#ffe680",
  /** The Fog of Forgetfulness: a cold grey haze. */
  fog: "#b9b6c8",
  fogDeep: "#4a4756",
  danger: "#ff7a90",
  freeze: "#a8e6ff",
  /** Text outline on canvas words. */
  outline: "rgba(8,9,11,0.8)",
} as const;

/** The kids' violet, for a break outside any realm (the demo, a preview). */
export const KIDS_VIOLET = "#8b5cf6";

const REALM_NAMES: Record<string, string> = {
  number: "Number Nexus", measurement: "Measurelands", space: "Starpath", pattern: "Pattern Peaks", statistics: "Statistica", chance: "Chance Hollow",
};
export const BREAK_REALMS = Object.keys(REALM_NAMES);

export type BreakTheme = {
  realmId: string | null;
  realmName: string | null;
  /** The realm colour and its lighter / darker forms (button face, highlight, shade, ledge). */
  accent: string;
  accentHi: string;
  accentLo: string;
  accentEdge: string;
  /** A soft light version for glows on the dark night. */
  accentGlow: string;
  accentRgb: string;
  /** Text on the accent button: white or ink, whichever reads (WCAG AA). */
  accentInk: string;
  night: { top: string; mid: string; bottom: string };
  glassTop: string;
  glassBottom: string;
  line: string;
  ink: string;
  inkDim: string;
};

/** The charcoal night with this realm's colour as the accent. */
export function breakTheme(realmId?: string | null): BreakTheme {
  const known = realmId && REALM_NAMES[realmId] ? realmId : null;
  const accent = hexToRgb(known ? reliqRealmColor(known) : KIDS_VIOLET);
  const base: Rgb = [10, 11, 13], tint: Rgb = [52, 55, 62];
  const at = (t: number) => mix(base, tint, t * 0.55);
  const ink = contrast(WHITE, mix(accent, BLACK, 0.1)) >= 4.5 ? WHITE : INK;
  return {
    realmId: known,
    realmName: known ? REALM_NAMES[known]! : null,
    accent: toHex(accent),
    accentHi: toHex(mix(accent, WHITE, 0.32)),
    accentLo: toHex(mix(accent, BLACK, 0.22)),
    accentEdge: toHex(mix(accent, BLACK, 0.62)),
    accentGlow: toHex(mix(accent, WHITE, 0.45)),
    accentRgb: triple(accent),
    accentInk: toHex(ink),
    night: { top: toHex(at(0.55)), mid: toHex(at(1)), bottom: toHex(at(0.3)) },
    glassTop: triple(mix(base, tint, 1)),
    glassBottom: triple(mix(base, tint, 0.6)),
    line: "255 255 255",
    ink: "#f3f4f6",
    inkDim: "#b0b4bd",
  };
}

/** CSS variables for DOM parts (the stage, cards and buttons). */
export function themeVars(t: BreakTheme): Record<string, string> {
  return {
    "--bb-night-top": t.night.top,
    "--bb-night-mid": t.night.mid,
    "--bb-night-bottom": t.night.bottom,
    "--bb-glass-top": t.glassTop,
    "--bb-glass-bottom": t.glassBottom,
    "--bb-line": t.line,
    "--bb-ink": t.ink,
    "--bb-ink-dim": t.inkDim,
    "--bb-accent": t.accent,
    "--bb-accent-hi": t.accentHi,
    "--bb-accent-lo": t.accentLo,
    "--bb-accent-edge": t.accentEdge,
    "--bb-accent-glow": t.accentGlow,
    "--bb-accent-rgb": t.accentRgb,
    "--bb-accent-ink": t.accentInk,
    "--bb-gold": BB_THEME.gold,
    "--bb-gold-hi": BB_THEME.goldHi,
    "--bb-gold-lo": BB_THEME.goldLo,
    "--bb-gold-ink": BB_THEME.goldInk,
  };
}

/** Each realm's own art, for the Misty Window views and behind the how-to and win cards. */
export function realmArt(realmId: string | null): [string, string] | null {
  return realmId ? [`/images/brain-breaks/${realmId}-1.jpg`, `/images/brain-breaks/${realmId}-2.jpg`] : null;
}
