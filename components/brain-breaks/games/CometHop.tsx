"use client";

import { useEffect, useRef } from "react";
import { BB_THEME } from "../theme";
import { bbSfx } from "../sfx";
import { Juice, drawGlow } from "../canvas/juice";
import { NightSky, clamp, ease } from "../canvas/scene";
import { useCanvasGame } from "../canvas/useCanvasGame";
import type { BreakApi } from "../types";

/**
 * Comet Hop (senior). Your comet circles a star on one of three orbits. Tap to
 * hop out to the next orbit; from the outside orbit a tap dives back to the
 * inside one. Sweep up the stardust, hop round the fog. Stardust in a row builds
 * a multiplier; fog only breaks it. Faster as it goes. 60 seconds, score and best.
 */
const LENGTH = 60;
const RINGS = 3;
const HOP = 0.2;

type Item = { ring: number; a: number; kind: "dust" | "fog"; span: number; dead: boolean; born: number };

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export default function CometHop({ api }: { api: BreakApi }) {
  const juice = useRef(new Juice());
  const sky = useRef(new NightSky(api.theme, { aurora: 0.5 }));
  const s = useRef({
    ring: 1, from: 1, hopAt: -10, a: -Math.PI / 2, items: [] as Item[], nextWave: 0.8, score: 0, combo: 0, bestCombo: 0, dust: 0, dustSeen: 0, bumps: 0,
    safeUntil: 0, trail: [] as { x: number; y: number }[], done: false, t: 0,
  });

  const hop = () => {
    const st = s.current;
    if (st.done) return;
    st.from = st.ring;
    st.ring = (st.ring + 1) % RINGS;
    st.hopAt = st.t;
    bbSfx.whoosh();
  };

  const canvasRef = useCanvasGame(({ ctx, w, h, dt, t, density, reduced }) => {
    const st = s.current;
    const j = juice.current;
    j.density = density;
    j.reduced = reduced;
    const gdt = j.step(dt);
    st.t = t;
    const cx = w / 2, cy = h / 2 + 26;
    const maxR = Math.min(w * 0.42, (h - 120) * 0.47);
    const radii = [maxR * 0.42, maxR * 0.71, maxR];
    const k = clamp(t / LENGTH, 0, 1);
    const speed = 210 + 150 * k; // px per second along the orbit

    // Radius now (easing between orbits during a hop).
    const hk = clamp((t - st.hopAt) / HOP, 0, 1);
    const r = radii[st.from]! + (radii[st.ring]! - radii[st.from]!) * ease.outCubic(hk);
    if (hk >= 1) st.from = st.ring;
    st.a = wrap(st.a + (speed / r) * gdt);

    // Waves of things ahead of the comet: a stardust arc on one orbit, maybe fog on another.
    if (!st.done && t < LENGTH - 2) {
      st.nextWave -= gdt;
      if (st.nextWave <= 0) {
        const ahead = st.a + 1.6 + Math.random() * 0.9;
        const dustRing = Math.floor(Math.random() * RINGS);
        const n = 3 + Math.floor(Math.random() * 3);
        for (let i = 0; i < n; i++) st.items.push({ ring: dustRing, a: wrap(ahead + i * (34 / radii[dustRing]!)), kind: "dust", span: 0, dead: false, born: t });
        st.dustSeen += n;
        const fogs = k < 0.25 ? 1 : k < 0.6 ? (Math.random() < 0.5 ? 1 : 2) : 2;
        const rings = [0, 1, 2].filter((x) => x !== dustRing).sort(() => Math.random() - 0.5).slice(0, fogs);
        // Never block all three orbits at the same angle.
        for (const fr of rings) st.items.push({ ring: fr, a: wrap(ahead + (Math.random() - 0.3) * 0.5), kind: "fog", span: 34 + Math.random() * 18, dead: false, born: t });
        st.nextWave = 1.5 - 0.6 * k + Math.random() * 0.4;
      }
    }

    // Collisions
    const x = cx + Math.cos(st.a) * r, y = cy + Math.sin(st.a) * r;
    for (const it of st.items) {
      if (it.dead) continue;
      const ir = radii[it.ring]!;
      if (Math.abs(ir - r) > 16) continue;
      const along = Math.abs(wrap(it.a - st.a)) * ir;
      if (it.kind === "dust" && along < 24) {
        it.dead = true;
        st.dust += 1;
        st.combo += 1;
        st.bestCombo = Math.max(st.bestCombo, st.combo);
        const mult = Math.min(5, 1 + Math.floor(st.combo / 10));
        st.score += 10 * mult;
        api.score(st.score, mult);
        bbSfx.catch(st.combo % 10);
        j.burst(x, y, BB_THEME.gold, 8, 200, 12);
        if (st.combo % 10 === 0) {
          j.float(cx, cy - maxR - 30, `x${mult}!`, BB_THEME.gold, 40);
          j.ring(cx, cy, BB_THEME.gold, radii[0]! * 0.5, 300, 0.5, 4);
          j.shake(4);
        }
      } else if (it.kind === "fog" && along < it.span * 0.75 && t > st.safeUntil) {
        it.dead = true;
        st.combo = 0;
        st.bumps += 1;
        st.safeUntil = t + 1;
        api.score(st.score, 1);
        bbSfx.miss();
        j.hitStop(0.06);
        j.shake(9);
        j.burst(x, y, BB_THEME.fog, 22, 260, 22);
      }
    }
    // Items fade out once the comet has gone round past them.
    st.items = st.items.filter((it) => !it.dead && t - it.born < (2 * Math.PI * radii[it.ring]!) / speed + 1.5);

    // ── Draw ──
    const off = j.offset();
    ctx.save();
    ctx.translate(off.x, off.y);
    sky.current.draw(ctx, w, h, t);

    // Orbits
    for (let i = 0; i < RINGS; i++) {
      ctx.strokeStyle = i === st.ring ? "rgba(214,196,255,0.4)" : "rgba(214,196,255,0.16)";
      ctx.lineWidth = i === st.ring ? 3 : 2;
      ctx.beginPath(); ctx.arc(cx, cy, radii[i]!, 0, Math.PI * 2); ctx.stroke();
    }

    ctx.globalCompositeOperation = "lighter";
    // The star
    const sp = 1 + 0.05 * Math.sin(t * 2);
    drawGlow(ctx, BB_THEME.gold, cx, cy, radii[0]! * 0.9 * sp, 0.85);
    drawGlow(ctx, "#ffffff", cx, cy, radii[0]! * 0.28, 1);

    // Items
    for (const it of st.items) {
      const ir = radii[it.ring]!;
      const ix = cx + Math.cos(it.a) * ir, iy = cy + Math.sin(it.a) * ir;
      const appear = clamp((t - it.born) / 0.4, 0, 1);
      if (it.kind === "dust") {
        drawGlow(ctx, BB_THEME.gold, ix, iy, 20 * appear, 0.9);
        drawGlow(ctx, "#ffffff", ix, iy, 5 * appear, 1);
      }
    }
    ctx.globalCompositeOperation = "source-over";
    // Fog clumps: murky grey puffs with a soft red-violet warning edge, clearly not stardust.
    for (const it of st.items) {
      if (it.kind !== "fog") continue;
      const ir = radii[it.ring]!;
      const appear = clamp((t - it.born) / 0.4, 0, 1);
      const half = (it.span / ir) * 0.5;
      for (let i = -2; i <= 2; i++) {
        const a = it.a + (i / 2) * half;
        const fx = cx + Math.cos(a) * ir, fy = cy + Math.sin(a) * ir + Math.sin(t * 3 + i) * 3;
        drawGlow(ctx, "#ff7aa8", fx, fy, 30, 0.22 * appear);
        drawGlow(ctx, BB_THEME.fog, fx, fy, 22, 0.75 * appear);
      }
      ctx.globalAlpha = 0.85 * appear;
      ctx.fillStyle = "#3a2d63";
      for (let i = -1; i <= 1; i++) {
        const a = it.a + (i / 2) * half;
        ctx.beginPath(); ctx.arc(cx + Math.cos(a) * ir, cy + Math.sin(a) * ir, 9, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Comet + trail
    st.trail.push({ x, y });
    if (st.trail.length > 16) st.trail.shift();
    ctx.globalCompositeOperation = "lighter";
    const blink = t < st.safeUntil && Math.sin(t * 30) > 0;
    st.trail.forEach((p, i) => drawGlow(ctx, api.theme.accentGlow, p.x, p.y, 6 + i * 1.3, (i / st.trail.length) * 0.5));
    if (!blink) {
      drawGlow(ctx, api.theme.accent, x, y, 34, 1);
      drawGlow(ctx, "#ffffff", x, y, 10, 1);
    }
    ctx.globalCompositeOperation = "source-over";

    j.draw(ctx, w, h);
    ctx.restore();

    api.progress(k);
    if (!st.done && t >= LENGTH) {
      st.done = true;
      const share = st.dust / Math.max(1, st.dustSeen);
      api.finish({
        effort: Math.min(1, st.dust / 40),
        score: st.score,
        stars: share >= 0.7 ? 3 : share >= 0.4 ? 2 : 1,
        title: share >= 0.7 ? "Stellar flying!" : "Nice flying!",
        line: `${st.dust} stardust. Best run: ${st.bestCombo}.`,
      });
    }
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || ![" ", "Enter", "ArrowUp", "w", "W"].includes(e.key)) return;
      e.preventDefault();
      hop();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 h-full w-full"
      style={{ touchAction: "none", cursor: "pointer" }}
      aria-label="Comet Hop: tap to hop between orbits"
      onPointerDown={hop}
    />
  );
}
