"use client";

import { useEffect, useRef } from "react";
import { BB_THEME } from "../theme";
import { bbSfx } from "../sfx";
import { Juice, drawGlow, withAlpha } from "../canvas/juice";
import { NightSky, clamp } from "../canvas/scene";
import { pointIn, useCanvasGame } from "../canvas/useCanvasGame";
import type { BreakApi } from "../types";

/**
 * Fog Guard (senior). Your focus crystal sits in the middle. Wisps of the Fog fly
 * in from every side: swing your shield round to block them (drag, move the
 * mouse, or the arrow keys). Gold sparks fly in too, and those you let through.
 * Blocks chain into a combo multiplier; a wisp that gets through only breaks the
 * combo. It speeds up as you go. 60 seconds, a score, a personal best.
 */
const LENGTH = 60;
const ARC = (80 * Math.PI) / 180;

type Bolt = { a: number; d: number; speed: number; gold: boolean; wobble: number; dead: boolean; bounced: number };

const angleDiff = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

export default function FogGuard({ api }: { api: BreakApi }) {
  const T = api.theme;
  const juice = useRef(new Juice());
  const sky = useRef(new NightSky(api.theme, { aurora: 0.6 }));
  const s = useRef({
    shield: -Math.PI / 2, target: -Math.PI / 2, bolts: [] as Bolt[], nextSpawn: 1.2, score: 0, combo: 0, bestCombo: 0, blocks: 0, golds: 0,
    coreHit: 0, corePower: 0, keys: { left: false, right: false }, done: false, cx: 0, cy: 0,
  });

  const canvasRef = useCanvasGame(({ ctx, w, h, dt, t, density, reduced }) => {
    const st = s.current;
    const j = juice.current;
    j.density = density;
    j.reduced = reduced;
    const gdt = j.step(dt);
    const cx = w / 2, cy = h / 2 + 24;
    st.cx = cx; st.cy = cy;
    const R = clamp(Math.min(w, h) * 0.2, 110, 190);
    const coreR = R * 0.32;
    const edge = Math.hypot(w, h) / 2 + 40;
    const k = clamp(t / LENGTH, 0, 1);

    // Shield follows the pointer quickly; the keys turn it.
    if (st.keys.left) st.target -= 4.2 * dt;
    if (st.keys.right) st.target += 4.2 * dt;
    const diff = Math.atan2(Math.sin(st.target - st.shield), Math.cos(st.target - st.shield));
    st.shield += diff * Math.min(1, dt * 22);

    // Spawning: gentle start, faster and with pairs later on.
    if (!st.done && t < LENGTH) {
      st.nextSpawn -= gdt;
      if (st.nextSpawn <= 0) {
        const speed = 170 + 170 * k;
        const a = Math.random() * Math.PI * 2;
        const gold = Math.random() < 0.14 + 0.08 * k;
        st.bolts.push({ a, d: edge, speed: speed * (gold ? 0.85 : 1), gold, wobble: Math.random() * 6, dead: false, bounced: 0 });
        if (k > 0.35 && Math.random() < 0.3) st.bolts.push({ a: a + Math.PI * (0.6 + Math.random() * 0.8), d: edge + 60, speed, gold: false, wobble: Math.random() * 6, dead: false, bounced: 0 });
        st.nextSpawn = 1.05 - 0.55 * k + Math.random() * 0.25;
      }
    }

    for (const b of st.bolts) {
      if (b.dead) continue;
      if (b.bounced > 0) {
        b.d += b.speed * 1.6 * gdt;
        b.bounced -= gdt;
        if (b.bounced <= 0) b.dead = true;
        continue;
      }
      const before = b.d;
      b.d -= b.speed * gdt;
      // Crossing the shield ring?
      if (before > R && b.d <= R) {
        const onShield = angleDiff(b.a, st.shield) <= ARC / 2 + 0.08;
        if (onShield) {
          const x = cx + Math.cos(b.a) * R, y = cy + Math.sin(b.a) * R;
          if (b.gold) {
            // Blocked a gold spark: it pings off, no harm done but no bonus.
            b.bounced = 0.4;
            bbSfx.good();
            j.burst(x, y, BB_THEME.gold, 6, 140, 10);
            j.float(x, y - 20, "Let gold in!", BB_THEME.gold, 20);
          } else {
            b.dead = true;
            st.combo += 1;
            st.blocks += 1;
            st.bestCombo = Math.max(st.bestCombo, st.combo);
            const mult = Math.min(5, 1 + Math.floor(st.combo / 5));
            const pts = 10 * mult;
            st.score += pts;
            api.score(st.score, mult);
            bbSfx.block(st.combo);
            j.hitStop(0.035);
            j.shake(4 + mult);
            j.burst(x, y, T.accentGlow, 16, 300, 14);
            j.burst(x, y, BB_THEME.fog, 10, 200, 18);
            j.ring(x, y, T.accentGlow, 8, 200, 0.3, 3);
            j.float(x - Math.cos(b.a) * 34, y - Math.sin(b.a) * 34, `+${pts}`, mult > 1 ? BB_THEME.gold : "#ffffff", 22 + mult * 3);
            if (st.combo > 0 && st.combo % 5 === 0) {
              j.float(cx, cy - R - 50, `Combo x${mult}!`, BB_THEME.gold, 34);
              j.ring(cx, cy, BB_THEME.gold, R, 260, 0.5, 5);
            }
          }
        }
      }
      if (!b.dead && b.bounced <= 0 && b.d <= coreR) {
        b.dead = true;
        if (b.gold) {
          st.golds += 1;
          st.score += 50;
          st.corePower = 1;
          api.score(st.score, Math.min(5, 1 + Math.floor(st.combo / 5)));
          bbSfx.gold(st.golds);
          j.burst(cx, cy, BB_THEME.gold, 26, 360, 18);
          j.float(cx, cy - coreR - 30, "+50", BB_THEME.gold, 36);
          j.doFlash(0.18, BB_THEME.goldHi);
        } else {
          st.combo = 0;
          api.score(st.score, 1);
          st.coreHit = 1;
          bbSfx.miss();
          j.shake(7);
          j.burst(cx, cy, BB_THEME.fog, 14, 220, 20);
        }
      }
    }
    st.bolts = st.bolts.filter((b) => !b.dead);
    st.coreHit = Math.max(0, st.coreHit - dt * 2.5);
    st.corePower = Math.max(0, st.corePower - dt * 1.5);

    // ── Draw ──
    const off = j.offset();
    ctx.save();
    ctx.translate(off.x, off.y);
    sky.current.draw(ctx, w, h, t);

    // Guard ring
    ctx.strokeStyle = "rgba(214,196,255,0.13)";
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 10]);
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);

    // Bolts
    ctx.globalCompositeOperation = "lighter";
    for (const b of st.bolts) {
      const wob = Math.sin(t * 7 + b.wobble) * 0.05;
      const x = cx + Math.cos(b.a + wob) * b.d, y = cy + Math.sin(b.a + wob) * b.d;
      const colour = b.gold ? BB_THEME.gold : BB_THEME.fog;
      for (let i = 1; i <= 4; i++) {
        const td = b.d + i * 16 * (b.bounced > 0 ? -1 : 1);
        drawGlow(ctx, colour, cx + Math.cos(b.a) * td, cy + Math.sin(b.a) * td, (b.gold ? 18 : 24) - i * 3, 0.35 - i * 0.06);
      }
      drawGlow(ctx, colour, x, y, b.gold ? 26 : 30, 0.95);
      drawGlow(ctx, "#ffffff", x, y, b.gold ? 8 : 6, b.gold ? 1 : 0.6);
    }

    // Core crystal
    const pulse = 1 + 0.04 * Math.sin(t * 3) + st.corePower * 0.15;
    drawGlow(ctx, st.coreHit > 0.1 ? BB_THEME.danger : T.accent, cx, cy, coreR * 3.2 * pulse, 0.55 + st.corePower * 0.4);
    drawGlow(ctx, BB_THEME.gold, cx, cy, coreR * 2.6, st.corePower * 0.8);
    ctx.globalCompositeOperation = "source-over";
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * 0.4);
    ctx.scale(pulse, pulse);
    const facets = 6;
    for (let i = 0; i < facets; i++) {
      const a0 = (i / facets) * Math.PI * 2, a1 = ((i + 1) / facets) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a0) * coreR, Math.sin(a0) * coreR);
      ctx.lineTo(Math.cos(a1) * coreR, Math.sin(a1) * coreR);
      ctx.closePath();
      ctx.fillStyle = i % 2 ? T.accent : T.accentGlow;
      ctx.fill();
    }
    ctx.strokeStyle = "rgba(255,255,255,0.8)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= facets; i++) ctx.lineTo(Math.cos((i / facets) * Math.PI * 2) * coreR, Math.sin((i / facets) * Math.PI * 2) * coreR);
    ctx.stroke();
    ctx.restore();

    // Shield arc
    const a0 = st.shield - ARC / 2, a1 = st.shield + ARC / 2;
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";
    ctx.strokeStyle = withAlpha(T.accent, 0.35);
    ctx.lineWidth = 30;
    ctx.beginPath(); ctx.arc(cx, cy, R, a0, a1); ctx.stroke();
    ctx.strokeStyle = T.accentGlow;
    ctx.lineWidth = 12;
    ctx.beginPath(); ctx.arc(cx, cy, R, a0, a1); ctx.stroke();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(cx, cy, R, a0 + 0.04, a1 - 0.04); ctx.stroke();
    ctx.globalCompositeOperation = "source-over";

    j.draw(ctx, w, h);
    ctx.restore();

    api.progress(k);
    if (!st.done && t >= LENGTH && st.bolts.length === 0) {
      st.done = true;
      api.finish({
        effort: Math.min(1, st.blocks / 30),
        score: st.score,
        stars: st.score >= 1100 ? 3 : st.score >= 500 ? 2 : 1,
        title: st.score >= 1100 ? "Fog smashed!" : "Fog blocked!",
        line: `You blocked ${st.blocks} wisps. Best combo: ${st.bestCombo}.`,
      });
    }
  });

  useEffect(() => {
    const set = (e: KeyboardEvent, down: boolean) => {
      const left = ["ArrowLeft", "a", "A", "ArrowUp"].includes(e.key), right = ["ArrowRight", "d", "D", "ArrowDown"].includes(e.key);
      if (!left && !right) return;
      e.preventDefault();
      if (down) s.current.target = s.current.shield;
      if (left) s.current.keys.left = down;
      if (right) s.current.keys.right = down;
    };
    const down = (e: KeyboardEvent) => set(e, true), up = (e: KeyboardEvent) => set(e, false);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, []);

  const aim = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType !== "mouse" && e.buttons === 0 && e.type === "pointermove") return;
    const p = pointIn(e.currentTarget, e);
    s.current.target = Math.atan2(p.y - s.current.cy, p.x - s.current.cx);
  };

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 h-full w-full"
      style={{ touchAction: "none", cursor: "crosshair" }}
      aria-label="Fog Guard: turn the shield to block the fog"
      onPointerDown={aim}
      onPointerMove={aim}
    />
  );
}
