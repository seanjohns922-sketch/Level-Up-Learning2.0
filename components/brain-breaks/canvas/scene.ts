/**
 * The charcoal night every canvas break sits in: a sky gradient, a soft glow in
 * the realm's colour,
 * twinkling stars and (optionally) rolling hills. The still parts are painted
 * once per size into an offscreen canvas; only the stars twinkle each frame.
 */
import type { BreakTheme } from "../theme";
import { drawGlow } from "./juice";

type Star = { x: number; y: number; r: number; phase: number; speed: number };

export class NightSky {
  private cache: HTMLCanvasElement | null = null;
  private stars: Star[] = [];
  private key = "";

  constructor(private readonly theme: BreakTheme, private readonly opts: { hills?: boolean; floor?: boolean; /** How strong the realm-coloured glow at the top is (0–1). */ aurora?: number } = {}) {}

  private build(w: number, h: number) {
    const canvas = document.createElement("canvas");
    // The backdrop is soft, so half resolution is plenty and saves memory on old iPads.
    canvas.width = Math.max(1, Math.round(w / 2));
    canvas.height = Math.max(1, Math.round(h / 2));
    const g = canvas.getContext("2d")!;
    g.scale(0.5, 0.5);
    const sky = g.createLinearGradient(0, 0, 0, h);
    const { night, accentRgb } = this.theme;
    const rgba = (a: number) => `rgba(${accentRgb.replaceAll(" ", ",")},${a})`;
    sky.addColorStop(0, night.top);
    sky.addColorStop(0.55, night.mid);
    sky.addColorStop(1, night.bottom);
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    const aurora = g.createRadialGradient(w * 0.5, -h * 0.1, 0, w * 0.5, -h * 0.1, h * 0.9);
    aurora.addColorStop(0, rgba(0.16 * (this.opts.aurora ?? 1)));
    aurora.addColorStop(1, rgba(0));
    g.fillStyle = aurora;
    g.fillRect(0, 0, w, h);
    if (this.opts.hills) {
      const hill = (base: number, amp: number, freq: number, colour: string, phase: number) => {
        g.fillStyle = colour;
        g.beginPath();
        g.moveTo(0, h);
        for (let x = 0; x <= w; x += 8) g.lineTo(x, h * base - Math.sin(x / w * Math.PI * freq + phase) * h * amp - Math.sin(x / w * 13 + phase) * h * amp * 0.2);
        g.lineTo(w, h);
        g.closePath();
        g.fill();
      };
      hill(0.74, 0.05, 2.2, "#24262c", 0.6);
      hill(0.74, 0.05, 2.2, rgba(0.08), 0.6);
      hill(0.84, 0.04, 3.1, "#1a1b20", 2.1);
      hill(0.93, 0.025, 4.3, "#111216", 4);
    }
    if (this.opts.floor) {
      const floor = g.createRadialGradient(w / 2, h * 1.05, 0, w / 2, h * 1.05, w * 0.6);
      floor.addColorStop(0, rgba(0.2));
      floor.addColorStop(1, rgba(0));
      g.fillStyle = floor;
      g.fillRect(0, 0, w, h);
    }
    this.cache = canvas;
    const count = Math.round(Math.min(110, (w * h) / 9000));
    const top = this.opts.hills ? 0.7 : 1;
    this.stars = Array.from({ length: count }, () => ({
      x: Math.random() * w, y: Math.random() * h * top, r: 0.6 + Math.random() * 1.6, phase: Math.random() * 6.28, speed: 0.6 + Math.random() * 1.8,
    }));
  }

  draw(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
    const key = `${w}x${h}`;
    if (key !== this.key || !this.cache) {
      this.key = key;
      this.build(w, h);
    }
    ctx.drawImage(this.cache!, 0, 0, w, h);
    ctx.fillStyle = "#fff";
    for (const s of this.stars) {
      const a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));
      ctx.globalAlpha = a;
      ctx.fillRect(s.x - s.r / 2, s.y - s.r / 2, s.r, s.r);
      if (s.r > 1.8) drawGlow(ctx, "#e6e8ee", s.x, s.y, s.r * 4, a * 0.5);
    }
    ctx.globalAlpha = 1;
  }
}

/** Ease helpers. */
export const ease = {
  outCubic: (k: number) => 1 - (1 - k) ** 3,
  inOutSine: (k: number) => 0.5 - Math.cos(Math.PI * k) / 2,
  outBack: (k: number) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2,
};

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** A rounded rectangle path. */
export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
