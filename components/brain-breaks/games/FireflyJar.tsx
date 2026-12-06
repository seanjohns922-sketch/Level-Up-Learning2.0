"use client";

import { useEffect, useRef } from "react";
import { BB_THEME } from "../theme";
import { bbSfx } from "../sfx";
import { Juice, drawGlow, withAlpha } from "../canvas/juice";
import { NightSky, clamp, ease, roundRect } from "../canvas/scene";
import { pointIn, useCanvasGame } from "../canvas/useCanvasGame";
import type { BreakApi } from "../types";

/**
 * Firefly Jar (junior). Fireflies drift slowly over a night meadow; tap one and
 * it zips into the glass jar, which glows brighter with each catch. Ten fills
 * the jar. Big targets, slow movers, and a helper glow if a child gets stuck:
 * always won, never rushed.
 */
const GOAL = 10;
const LIMIT_SEC = 75;

type Fly = { id: number; x: number; y: number; ax: number; ay: number; fx: number; fy: number; px: number; py: number; blink: number; born: number; caught: number; from: { x: number; y: number } };
type Inside = { x: number; y: number; phase: number };

export default function FireflyJar({ api }: { api: BreakApi }) {
  const state = useRef({
    flies: [] as Fly[], inside: [] as Inside[], caught: 0, nextId: 1, lastCatch: 0, done: false, jarPulse: 0, w: 0, h: 0, t: 0,
  });
  const juice = useRef(new Juice());
  const sky = useRef(new NightSky(api.theme, { hills: true }));

  const jar = (w: number, h: number) => {
    const jh = clamp(h * 0.27, 130, 210), jw = jh * 0.74;
    return { x: w / 2, y: h - jh / 2 - 26, w: jw, h: jh };
  };

  const spawn = (now: number) => {
    const s = state.current;
    const { w, h } = s;
    s.flies.push({
      id: s.nextId++, x: 0, y: 0,
      ax: w * (0.15 + Math.random() * 0.7), ay: h * (0.22 + Math.random() * 0.4),
      fx: 0.18 + Math.random() * 0.22, fy: 0.22 + Math.random() * 0.26, px: Math.random() * 6.3, py: Math.random() * 6.3,
      blink: Math.random() * 6.3, born: now, caught: 0, from: { x: 0, y: 0 },
    });
  };

  const tryCatch = (x: number, y: number) => {
    const s = state.current;
    if (s.done) return;
    let best: Fly | null = null, bestD = Infinity;
    for (const f of s.flies) {
      if (f.caught) continue;
      const d = Math.hypot(f.x - x, f.y - y);
      if (d < bestD) { bestD = d; best = f; }
    }
    const reach = clamp(Math.min(s.w, s.h) * 0.1, 56, 90);
    if (!best || bestD > reach) {
      juice.current.ring(x, y, withAlpha(BB_THEME.light, 0.5), 6, 120, 0.3, 2);
      return;
    }
    best.caught = s.t;
    best.from = { x: best.x, y: best.y };
    s.lastCatch = s.t;
    juice.current.burst(best.x, best.y, BB_THEME.firefly, 14, 180, 16);
    juice.current.ring(best.x, best.y, BB_THEME.firefly, 10, 220, 0.4, 3);
    bbSfx.whoosh();
  };

  const canvasRef = useCanvasGame(({ ctx, w, h, dt, t, density, reduced }) => {
    const s = state.current;
    const j = juice.current;
    j.density = density;
    j.reduced = reduced;
    s.w = w; s.h = h; s.t = t;
    const gdt = j.step(dt);
    const J = jar(w, h);

    // Keep four or five in the air until the jar is full.
    const flying = s.flies.filter((f) => !f.caught).length;
    if (!s.done && flying < Math.min(5, GOAL - s.caught) && (flying < 3 || Math.random() < gdt * 0.8)) spawn(t);

    const off = j.offset();
    ctx.save();
    ctx.translate(off.x, off.y);
    sky.current.draw(ctx, w, h, t);

    // Moon glow, top right.
    drawGlow(ctx, "#e9e1ff", w * 0.84, h * 0.16, Math.min(w, h) * 0.12, 0.55);
    ctx.fillStyle = "#f4efff";
    ctx.beginPath(); ctx.arc(w * 0.84, h * 0.16, Math.min(w, h) * 0.035, 0, Math.PI * 2); ctx.fill();

    // A child who hasn't caught one for a while gets a helper: the nearest firefly drifts down, glowing bigger.
    const stuck = t - s.lastCatch > 5;

    ctx.globalCompositeOperation = "lighter";
    for (const f of s.flies) {
      if (f.caught) {
        const k = clamp((t - f.caught) / 0.6, 0, 1);
        const e = ease.inOutSine(k);
        const cx = (f.from.x + J.x) / 2 + (f.from.x < J.x ? -60 : 60), cy = Math.min(f.from.y, J.y) - 90;
        f.x = (1 - e) ** 2 * f.from.x + 2 * (1 - e) * e * cx + e * e * J.x;
        f.y = (1 - e) ** 2 * f.from.y + 2 * (1 - e) * e * cy + e * e * (J.y - J.h * 0.05);
        j.mote(f.x, f.y, BB_THEME.firefly, 9, 0.35);
        if (k >= 1) {
          s.caught += 1;
          s.inside.push({ x: (Math.random() - 0.5) * J.w * 0.5, y: (Math.random() - 0.3) * J.h * 0.45, phase: Math.random() * 6.3 });
          s.jarPulse = 1;
          bbSfx.catch(s.caught - 1);
          j.ring(J.x, J.y, BB_THEME.firefly, J.w * 0.4, 160, 0.5, 4);
          j.float(J.x, J.y - J.h * 0.7, `${s.caught}`, BB_THEME.gold, 34);
          api.progress(s.caught / GOAL);
          f.caught = -1; // remove below
        }
      } else {
        const age = t - f.born;
        const speed = stuck ? 0.5 : 1;
        f.x = f.ax + Math.sin(t * f.fx * speed + f.px) * w * 0.12 + Math.sin(t * f.fy * 1.7 + f.py) * 22;
        f.y = f.ay + Math.sin(t * f.fy * speed + f.py) * h * 0.07 + Math.cos(t * f.fx * 2.1 + f.px) * 16;
        const blink = 0.55 + 0.45 * Math.sin(t * 2.4 + f.blink);
        const appear = clamp(age / 0.8, 0, 1);
        const helper = stuck && f === s.flies.find((x) => !x.caught);
        const r = (helper ? 1.5 : 1) * clamp(Math.min(w, h) * 0.085, 56, 84);
        drawGlow(ctx, BB_THEME.firefly, f.x, f.y, r * (0.75 + 0.35 * blink), appear * (0.55 + 0.45 * blink));
        drawGlow(ctx, "#ffffff", f.x, f.y, 14, appear);
        drawGlow(ctx, BB_THEME.firefly, f.x, f.y, r * 0.35, appear);
        if (helper && !reduced && Math.sin(t * 5) > 0.6) j.ring(f.x, f.y, withAlpha(BB_THEME.firefly, 0.7), 20, 90, 0.4, 2);
      }
    }
    s.flies = s.flies.filter((f) => f.caught !== -1);
    ctx.globalCompositeOperation = "source-over";

    // The jar: glass with a gold lid, glowing brighter with each catch.
    s.jarPulse = Math.max(0, s.jarPulse - dt * 2.5);
    const fill = s.caught / GOAL;
    const bulge = 1 + s.jarPulse * 0.06;
    ctx.save();
    ctx.translate(J.x, J.y);
    ctx.scale(bulge, bulge);
    drawGlow(ctx, BB_THEME.firefly, 0, 0, J.w * (0.6 + fill * 1.1), 0.25 + fill * 0.6);
    // Glass body
    roundRect(ctx, -J.w / 2, -J.h / 2 + J.h * 0.12, J.w, J.h * 0.88, J.w * 0.22);
    const glass = ctx.createLinearGradient(-J.w / 2, 0, J.w / 2, 0);
    glass.addColorStop(0, "rgba(255,255,255,0.20)");
    glass.addColorStop(0.25, "rgba(255,255,255,0.06)");
    glass.addColorStop(0.8, "rgba(255,255,255,0.04)");
    glass.addColorStop(1, "rgba(255,255,255,0.16)");
    ctx.fillStyle = glass;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(230,220,255,0.65)";
    ctx.stroke();
    // Light inside
    ctx.save();
    ctx.clip();
    const inner = ctx.createLinearGradient(0, J.h / 2, 0, -J.h / 2);
    inner.addColorStop(0, withAlpha(BB_THEME.firefly, 0.15 + fill * 0.5));
    inner.addColorStop(1, withAlpha(BB_THEME.firefly, 0.02 + fill * 0.12));
    ctx.fillStyle = inner;
    ctx.fillRect(-J.w, -J.h, J.w * 2, J.h * 2);
    ctx.globalCompositeOperation = "lighter";
    for (const p of s.inside) {
      const x = p.x + Math.sin(t * 0.9 + p.phase) * 10, y = p.y + Math.cos(t * 0.7 + p.phase) * 8;
      const b = 0.6 + 0.4 * Math.sin(t * 3 + p.phase);
      drawGlow(ctx, BB_THEME.firefly, x, y, 26, b);
      drawGlow(ctx, "#ffffff", x, y, 5, 1);
    }
    ctx.restore();
    // Highlight streak on the glass
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-J.w * 0.32, -J.h * 0.18);
    ctx.lineTo(-J.w * 0.32, J.h * 0.22);
    ctx.stroke();
    // Gold lid
    const lid = ctx.createLinearGradient(0, -J.h / 2 - 6, 0, -J.h / 2 + J.h * 0.14);
    lid.addColorStop(0, BB_THEME.goldHi);
    lid.addColorStop(0.5, BB_THEME.gold);
    lid.addColorStop(1, BB_THEME.goldLo);
    ctx.fillStyle = lid;
    roundRect(ctx, -J.w * 0.42, -J.h / 2 - 4, J.w * 0.84, J.h * 0.14, 8);
    ctx.fill();
    ctx.restore();

    // Counter dots under the jar
    for (let i = 0; i < GOAL; i++) {
      const x = J.x + (i - (GOAL - 1) / 2) * 20, y = J.y + J.h / 2 + 14;
      ctx.fillStyle = i < s.caught ? BB_THEME.gold : "rgba(255,255,255,0.18)";
      ctx.beginPath(); ctx.arc(x, y, 5.5, 0, Math.PI * 2); ctx.fill();
    }

    j.draw(ctx, w, h);
    ctx.restore();

    if (!s.done && (s.caught >= GOAL || t > LIMIT_SEC)) {
      s.done = true;
      j.burst(J.x, J.y, BB_THEME.firefly, 50, 420, 20);
      j.doFlash(0.5, BB_THEME.goldHi);
      window.setTimeout(() => api.finish({
        effort: s.caught / GOAL,
        title: "Your jar is glowing!",
        line: s.caught >= GOAL ? "You caught all ten fireflies." : `You caught ${s.caught} fireflies.`,
      }), 900);
    }
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== " " && e.key !== "Enter") return;
      e.preventDefault();
      const f = state.current.flies.find((x) => !x.caught);
      if (f) tryCatch(f.x, f.y);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 h-full w-full"
      style={{ touchAction: "none", cursor: "pointer" }}
      aria-label="Firefly Jar: tap the fireflies"
      onPointerDown={(e) => { const p = pointIn(e.currentTarget, e); tryCatch(p.x, p.y); }}
    />
  );
}
