"use client";

import { useEffect, useRef } from "react";
import { BB_THEME, realmArt } from "../theme";
import { bbSfx } from "../sfx";
import { Juice, drawGlow } from "../canvas/juice";
import { NightSky, clamp, roundRect } from "../canvas/scene";
import { pointIn, useCanvasGame } from "../canvas/useCanvasGame";
import type { BreakApi } from "../types";

/**
 * Misty Window (junior). The Fog has misted up a window. Rub it with a hand (big
 * arm circles) to wipe the fog away and see the realm behind it (the realm's own
 * art; the treehouse window views outside a realm). Two windows. Rubbing anywhere on the glass counts, the brush is wide, and once most
 * of a window is clear the rest melts away by itself.
 */
/** Outside a realm: the treehouse window views. */
const VIEWS = [
  "/images/treehouse-views/enchanted-forest-clearing.jpg",
  "/images/treehouse-views/floating-sky-sanctuary.jpg",
  "/images/treehouse-views/hidden-waterfall-retreat.jpg",
  "/images/treehouse-views/aurora.jpg",
];
const WINDOWS = 2;
const CLEAR_AT = 0.8;
const LIMIT_SEC = 70;
const GRID_X = 24, GRID_Y = 16;

type Rect = { x: number; y: number; w: number; h: number };

export default function MistyWindow({ api }: { api: BreakApi }) {
  const juice = useRef(new Juice());
  const sky = useRef(new NightSky(api.theme, { floor: true }));
  const s = useRef({
    index: 0, cleared: new Uint8Array(GRID_X * GRID_Y), clearedCount: 0, melting: -1, done: false, down: false,
    last: null as null | { x: number; y: number }, lastRub: 0, t: 0, fogKey: "", win: { x: 0, y: 0, w: 1, h: 1 } as Rect,
    views: [] as HTMLImageElement[], revealAt: -10,
  });
  const fogRef = useRef<HTMLCanvasElement | null>(null);

  const realmId = api.theme.realmId;
  useEffect(() => {
    // The realm's own art behind the glass; outside a realm, two of the treehouse window views.
    const views = realmArt(realmId) ?? [...VIEWS].sort(() => Math.random() - 0.5).slice(0, WINDOWS);
    s.current.views = views.map((src) => { const img = new Image(); img.decoding = "async"; img.src = src; return img; });
  }, [realmId]);

  const windowRect = (w: number, h: number): Rect => {
    const ww = Math.min(w * 0.74, (h - 150) * 1.6), wh = ww / 1.6;
    return { x: (w - ww) / 2, y: Math.max(84, (h - wh) / 2 + 18), w: ww, h: wh };
  };

  /** Paint a fresh fog layer: soft, cloudy, a cold silver-grey. Quarter resolution; it's drawn scaled up and stays soft. */
  const paintFog = (r: Rect) => {
    const fog = fogRef.current ?? document.createElement("canvas");
    fogRef.current = fog;
    fog.width = Math.max(1, Math.round(r.w / 3));
    fog.height = Math.max(1, Math.round(r.h / 3));
    const g = fog.getContext("2d")!;
    g.globalCompositeOperation = "source-over";
    const base = g.createLinearGradient(0, 0, 0, fog.height);
    base.addColorStop(0, "rgba(206,208,218,0.96)");
    base.addColorStop(1, "rgba(158,161,176,0.97)");
    g.fillStyle = base;
    g.fillRect(0, 0, fog.width, fog.height);
    for (let i = 0; i < 60; i++) {
      const x = Math.random() * fog.width, y = Math.random() * fog.height, rr = (0.08 + Math.random() * 0.2) * fog.width;
      const puff = g.createRadialGradient(x, y, 0, x, y, rr);
      const light = Math.random() < 0.5;
      puff.addColorStop(0, light ? "rgba(240,242,248,0.35)" : "rgba(110,113,128,0.22)");
      puff.addColorStop(1, "rgba(200,202,214,0)");
      g.fillStyle = puff;
      g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
    }
    const st = s.current;
    st.cleared.fill(0);
    st.clearedCount = 0;
    st.melting = -1;
  };

  const rub = (x: number, y: number) => {
    const st = s.current;
    const r = st.win;
    const fog = fogRef.current;
    if (!fog || st.done || st.melting >= 0) return;
    const from = st.last ?? { x, y };
    st.last = { x, y };
    const g = fog.getContext("2d")!;
    const k = fog.width / r.w;
    const brush = clamp(r.w * 0.085, 42, 84);
    g.globalCompositeOperation = "destination-out";
    const dist = Math.hypot(x - from.x, y - from.y);
    const steps = Math.max(1, Math.ceil(dist / (brush * 0.35)));
    let touched = false;
    for (let i = 1; i <= steps; i++) {
      const px = from.x + ((x - from.x) * i) / steps, py = from.y + ((y - from.y) * i) / steps;
      if (px < r.x - brush || px > r.x + r.w + brush || py < r.y - brush || py > r.y + r.h + brush) continue;
      touched = true;
      const fx = (px - r.x) * k, fy = (py - r.y) * k, fr = brush * k;
      const grad = g.createRadialGradient(fx, fy, 0, fx, fy, fr);
      grad.addColorStop(0, "rgba(0,0,0,0.9)");
      grad.addColorStop(0.6, "rgba(0,0,0,0.6)");
      grad.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = grad;
      g.fillRect(fx - fr, fy - fr, fr * 2, fr * 2);
      // Mark the cells under the brush's middle as clear.
      const cw = r.w / GRID_X, ch = r.h / GRID_Y, reach = brush * 0.7;
      for (let gy = Math.max(0, Math.floor((py - reach - r.y) / ch)); gy <= Math.min(GRID_Y - 1, Math.floor((py + reach - r.y) / ch)); gy++) {
        for (let gx = Math.max(0, Math.floor((px - reach - r.x) / cw)); gx <= Math.min(GRID_X - 1, Math.floor((px + reach - r.x) / cw)); gx++) {
          const cx = r.x + (gx + 0.5) * cw, cy = r.y + (gy + 0.5) * ch;
          if (Math.hypot(cx - px, cy - py) < reach && !st.cleared[gy * GRID_X + gx]) {
            st.cleared[gy * GRID_X + gx] = 1;
            st.clearedCount += 1;
          }
        }
      }
    }
    if (!touched) return;
    st.lastRub = st.t;
    if (dist > 4) {
      bbSfx.rub();
      juice.current.mote(x, y, "#ffffff", 14, 0.5);
    }
    const frac = st.clearedCount / (GRID_X * GRID_Y);
    api.progress((st.index + Math.min(1, frac / CLEAR_AT)) / WINDOWS);
    if (frac >= CLEAR_AT) {
      st.melting = st.t;
      st.revealAt = st.t;
      bbSfx.win();
      juice.current.burst(r.x + r.w / 2, r.y + r.h / 2, BB_THEME.gold, 40, 420, 20);
      juice.current.doFlash(0.35, "#ffffff");
      juice.current.float(r.x + r.w / 2, r.y + r.h * 0.2, "Wow!", BB_THEME.gold, 54);
    }
  };

  const canvasRef = useCanvasGame(({ ctx, w, h, dt, t, density, reduced }) => {
    const st = s.current;
    const j = juice.current;
    j.density = density;
    j.reduced = reduced;
    j.step(dt);
    st.t = t;
    const r = windowRect(w, h);
    const key = `${Math.round(r.w)}x${Math.round(r.h)}:${st.index}`;
    if (key !== st.fogKey) {
      st.fogKey = key;
      st.win = r;
      paintFog(r);
    }

    sky.current.draw(ctx, w, h, t);
    const off = j.offset();
    ctx.save();
    ctx.translate(off.x, off.y);

    // The view behind the glass (cover-fit).
    const img = st.views[st.index];
    ctx.save();
    roundRect(ctx, r.x, r.y, r.w, r.h, 18);
    ctx.clip();
    if (img?.complete && img.naturalWidth) {
      const scale = Math.max(r.w / img.naturalWidth, r.h / img.naturalHeight);
      const iw = img.naturalWidth * scale, ih = img.naturalHeight * scale;
      ctx.drawImage(img, r.x + (r.w - iw) / 2, r.y + (r.h - ih) / 2, iw, ih);
    } else {
      ctx.fillStyle = "#3b2a7a";
      ctx.fillRect(r.x, r.y, r.w, r.h);
    }
    // The fog, fading away once the window is nearly clear.
    const fog = fogRef.current;
    const melt = st.melting >= 0 ? clamp((t - st.melting) / 0.9, 0, 1) : 0;
    if (fog && melt < 1) {
      ctx.globalAlpha = 1 - melt;
      ctx.drawImage(fog, r.x, r.y, r.w, r.h);
      ctx.globalAlpha = 1;
    }
    // A cold sheen on the glass.
    const sheen = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h);
    sheen.addColorStop(0, "rgba(255,255,255,0.14)");
    sheen.addColorStop(0.4, "rgba(255,255,255,0)");
    sheen.addColorStop(0.62, "rgba(255,255,255,0.08)");
    sheen.addColorStop(0.7, "rgba(255,255,255,0)");
    ctx.fillStyle = sheen;
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.restore();

    // The window frame: deep violet wood, gold trim, a cross of glazing bars.
    const fw = clamp(r.w * 0.03, 14, 26);
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#26282e";
    ctx.lineWidth = fw;
    roundRect(ctx, r.x - fw / 2, r.y - fw / 2, r.w + fw, r.h + fw, 22);
    ctx.stroke();
    ctx.strokeStyle = BB_THEME.gold;
    ctx.lineWidth = 3;
    roundRect(ctx, r.x - fw, r.y - fw, r.w + fw * 2, r.h + fw * 2, 26);
    ctx.stroke();
    roundRect(ctx, r.x, r.y, r.w, r.h, 18);
    ctx.stroke();
    ctx.fillStyle = "#26282e";
    ctx.fillRect(r.x + r.w / 2 - fw * 0.35, r.y, fw * 0.7, r.h);
    ctx.fillRect(r.x, r.y + r.h / 2 - fw * 0.35, r.w, fw * 0.7);
    // Sill
    const sill = ctx.createLinearGradient(0, r.y + r.h + fw, 0, r.y + r.h + fw + 22);
    sill.addColorStop(0, api.theme.accentLo);
    sill.addColorStop(1, "#15161a");
    ctx.fillStyle = sill;
    roundRect(ctx, r.x - fw * 2, r.y + r.h + fw * 0.6, r.w + fw * 4, 20, 8);
    ctx.fill();

    // If nobody has rubbed for a while, a glowing hand-sized circle shows where to rub.
    if (st.melting < 0 && t - st.lastRub > 6 && !reduced) {
      const hx = r.x + r.w / 2 + Math.sin(t * 2.2) * r.w * 0.28, hy = r.y + r.h / 2 + Math.sin(t * 4.4) * r.h * 0.12;
      drawGlow(ctx, "#ffffff", hx, hy, 60, 0.45 + 0.2 * Math.sin(t * 6));
    }

    j.draw(ctx, w, h);
    ctx.restore();

    // Next window, or the end.
    if (st.melting >= 0 && t - st.melting > 2.2 && !st.done) {
      if (st.index + 1 < WINDOWS) {
        st.index += 1;
        st.fogKey = "";
        st.last = null;
        bbSfx.whoosh();
      } else {
        st.done = true;
        api.finish({ effort: 1, title: "Crystal clear!", line: "You wiped the fog off both windows." });
      }
    }
    if (!st.done && t > LIMIT_SEC) {
      st.done = true;
      api.finish({ effort: (st.index + st.clearedCount / (GRID_X * GRID_Y)) / WINDOWS, title: "Crystal clear!", line: "You wiped away the fog." });
    }
  });

  useEffect(() => {
    // Keyboard: arrow keys or space sweep a cloth across the glass, row by row.
    let row = 0;
    const onKey = (e: KeyboardEvent) => {
      if (![" ", "Enter", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
      e.preventDefault();
      const r = s.current.win;
      const y = r.y + ((row % 5) + 0.5) * (r.h / 5);
      s.current.last = { x: r.x, y };
      for (let i = 1; i <= 10; i++) rub(r.x + (r.w * i) / 10, y);
      s.current.last = null;
      row += 1;
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // rub reads only refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 h-full w-full"
      style={{ touchAction: "none", cursor: "grab" }}
      aria-label="Misty Window: rub the glass to wipe the fog away"
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); s.current.down = true; s.current.last = null; const p = pointIn(e.currentTarget, e); rub(p.x, p.y); }}
      onPointerMove={(e) => { if (!s.current.down) return; const p = pointIn(e.currentTarget, e); rub(p.x, p.y); }}
      onPointerUp={() => { s.current.down = false; s.current.last = null; }}
      onPointerCancel={() => { s.current.down = false; s.current.last = null; }}
    />
  );
}
