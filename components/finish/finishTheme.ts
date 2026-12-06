import type { CSSProperties } from "react";

/**
 * The finish screens' colours (palette D, "charcoal", chosen 6 Dec 2026): a near-black night with the
 * realm's colour as the only accent. Gold stars and the gold XP chip, and the kids' violet Q in the RELIQ
 * logo, come from the stylesheet and never change with the realm. Pure functions, so they can be tested.
 */
export type Rgb = readonly [number, number, number];

const FALLBACK: Rgb = [139, 92, 246];
const WHITE: Rgb = [255, 255, 255];
const BLACK: Rgb = [0, 0, 0];
/** The dark ink used on light buttons. */
export const FINISH_DARK_INK: Rgb = [16, 10, 30];

/** "#4fd1c5" or "#fff" as RGB; anything unreadable falls back to violet so a screen never renders blank. */
export function hexToRgb(value: string): Rgb {
  const digits = value.trim().replace(/^#/, "");
  const full = digits.length === 3 ? [...digits].map((c) => c + c).join("") : digits;
  if (!/^[0-9a-f]{6}$/i.test(full)) return FALLBACK;
  const n = Number.parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const toHex = (c: Rgb) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
/** "r g b", for `rgb(var(--x) / alpha)` in the stylesheet. */
export const rgbTriple = (c: Rgb) => c.map(Math.round).join(" ");
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function luminance([r, g, b]: Rgb) {
  const lin = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** WCAG contrast ratio between two colours (1 to 21). */
export function contrast(a: Rgb, b: Rgb) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * The big button lit in the realm's colour: dark ink on light colours; white ink sits on a slightly
 * deeper face so the text always reaches WCAG AA (4.5:1) against the face it sits on.
 */
export function finishButton(colour: Rgb) {
  const deeper = mix(colour, BLACK, 0.12);
  const darkInk = contrast(FINISH_DARK_INK, colour) >= contrast(WHITE, deeper);
  const ink = darkInk ? FINISH_DARK_INK : WHITE;
  const face = darkInk ? colour : deeper;
  return { ink, face, darkInk };
}

/** Every CSS variable the finish stylesheet reads, for one realm colour. */
export function finishThemeVars(realmHex: string): CSSProperties {
  const realm = hexToRgb(realmHex);
  const { ink, face, darkInk } = finishButton(realm);
  const base: Rgb = [10, 11, 13];
  const tint: Rgb = [52, 55, 62];
  const night = (t: number) => mix(base, tint, t * 0.55);
  return {
    "--realm-rgb": rgbTriple(realm),
    "--bg-top": toHex(night(0.55)),
    "--bg-mid": toHex(night(1)),
    "--bg-bot": toHex(night(0.3)),
    "--veil-rgb": rgbTriple(night(0.45)),
    "--veil-mid-rgb": rgbTriple(night(0.8)),
    "--veil-bot-rgb": rgbTriple(night(0.25)),
    "--glass-top-rgb": rgbTriple(mix(base, tint, 1)),
    "--glass-bot-rgb": rgbTriple(mix(base, tint, 0.715)),
    "--card-top-rgb": rgbTriple(mix(base, tint, 1)),
    "--card-bot-rgb": rgbTriple(mix(base, tint, 0.605)),
    "--medal-hi": toHex(mix(base, tint, 1)),
    "--medal-lo": toHex(night(1)),
    "--floor-rgb": rgbTriple(mix(realm, BLACK, 0.5)),
    "--line-rgb": "255 255 255",
    "--ink": "#f3f4f6",
    "--ink-dim": "#b0b4bd",
    "--title-shadow": "rgb(0 0 0 / 0.85)",
    "--kicker-from": toHex(mix(realm, WHITE, 0.55)),
    "--kicker-to": toHex(realm),
    "--title-to": "#e9ecf1",
    "--btn-hi": toHex(mix(face, WHITE, darkInk ? 0.32 : 0.16)),
    "--btn-mid": toHex(face),
    "--btn-lo": toHex(mix(face, BLACK, 0.22)),
    "--btn-edge": toHex(mix(realm, BLACK, 0.62)),
    "--btn-glow-rgb": rgbTriple(realm),
    "--btn-ink": toHex(ink),
    "--btn-ink-shadow": darkInk ? "rgb(255 255 255 / 0.25)" : "rgb(20 6 50 / 0.45)",
    "--btn-tile": darkInk ? "rgb(0 0 0 / 0.12)" : "rgb(255 255 255 / 0.2)",
  } as CSSProperties;
}
