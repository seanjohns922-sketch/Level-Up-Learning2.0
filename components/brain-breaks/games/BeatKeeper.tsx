"use client";

import { useEffect, useRef } from "react";
import { BB_THEME } from "../theme";
import { bbSfx } from "../sfx";
import { Juice, drawGlow, withAlpha } from "../canvas/juice";
import { NightSky, clamp } from "../canvas/scene";
import { pointIn, useCanvasGame } from "../canvas/useCanvasGame";
import type { BreakApi } from "../types";

/**
 * Beat Keeper (senior). Two gems, left (the realm's colour) and right (gold). Rings close in on them to a
 * steady beat; tap that side (or press F / J, or the arrow keys) as each ring
 * lands. Perfect and Good hits chain a combo. The beat is shown as well as
 * heard, so it works with the sound off. The pattern builds from single beats
 * to quicker pairs and both-at-once. About a minute.
 */
const BPM = 104;
const BEAT = 60 / BPM;
const FIRST = 2.2;
const LENGTH = 58;
const PERFECT = 0.075, GOOD = 0.15;

type Note = { t: number; side: 0 | 1; hit: "" | "perfect" | "good" | "miss" };

function makeChart(): Note[] {
  const notes: Note[] = [];
  const add = (t: number, side: 0 | 1) => { if (t < LENGTH) notes.push({ t, side, hit: "" }); };
  let beat = 0;
  for (let bar = 0; FIRST + beat * BEAT < LENGTH; bar++) {
    const t0 = FIRST + beat * BEAT;
    const stage = bar < 4 ? 0 : bar < 9 ? 1 : bar < 15 ? 2 : 3;
    const r = Math.random();
    if (stage === 0) { add(t0, 0); add(t0 + 2 * BEAT, 1); }
    else if (stage === 1) { for (let i = 0; i < 4; i++) add(t0 + i * BEAT, (i % 2) as 0 | 1); }
    else if (stage === 2) {
      if (r < 0.4) { add(t0, 0); add(t0 + BEAT, 0); add(t0 + 2 * BEAT, 1); add(t0 + 3 * BEAT, 1); }
      else if (r < 0.7) { add(t0, 1); add(t0 + BEAT, 0); add(t0 + 1.5 * BEAT, 0); add(t0 + 2 * BEAT, 1); add(t0 + 3 * BEAT, 0); }
      else { add(t0, 0); add(t0, 1); add(t0 + 2 * BEAT, 0); add(t0 + 3 * BEAT, 1); }
    } else {
      if (r < 0.35) { for (let i = 0; i < 4; i++) { add(t0 + i * BEAT, 0); if (i % 2) add(t0 + (i + 0.5) * BEAT, 1); } }
      else if (r < 0.7) { add(t0, 0); add(t0, 1); add(t0 + BEAT, 1); add(t0 + 1.5 * BEAT, 0); add(t0 + 2 * BEAT, 1); add(t0 + 2.5 * BEAT, 0); add(t0 + 3 * BEAT, 0); add(t0 + 3 * BEAT, 1); }
      else { for (let i = 0; i < 8; i++) add(t0 + i * BEAT * 0.5, (i % 2) as 0 | 1); }
    }
    beat += 4;
  }
  return notes.sort((a, b) => a.t - b.t);
}

export default function BeatKeeper({ api }: { api: BreakApi }) {
  const juice = useRef(new Juice());
  const sky = useRef(new NightSky(api.theme, { aurora: 0.7 }));
  const s = useRef({
    notes: makeChart(), t: 0, at: 0, lastBeat: -1, score: 0, combo: 0, bestCombo: 0, perfect: 0, good: 0, miss: 0,
    flash: [0, 0], judge: [{ text: "", life: 0 }, { text: "", life: 0 }], done: false, w: 0, h: 0, pulse: 0,
  });

  const gems = (w: number, h: number) => {
    const G = clamp(Math.min(w, h) * 0.1, 56, 92);
    const y = h * 0.54;
    return { G, pos: [{ x: w * 0.3, y }, { x: w * 0.7, y }] };
  };
  /** Left gem in the realm's colour, right gem gold, so the two sides never look alike. */
  const laneColour = (side: 0 | 1) => (side === 0 ? api.theme.accentGlow : BB_THEME.gold);
  const now = () => { const st = s.current; return st.t + (performance.now() - st.at) / 1000; };

  const hit = (side: 0 | 1) => {
    const st = s.current;
    if (st.done) return;
    const t = now();
    const note = st.notes.find((n) => n.side === side && !n.hit && Math.abs(n.t - t) <= GOOD);
    const { G, pos } = gems(st.w, st.h);
    const p = pos[side]!;
    const colour = laneColour(side);
    const j = juice.current;
    if (!note) {
      j.ring(p.x, p.y, withAlpha("#ffffff", 0.35), G, 80, 0.2, 2);
      return;
    }
    const perfect = Math.abs(note.t - t) <= PERFECT;
    note.hit = perfect ? "perfect" : "good";
    st.combo += 1;
    st.bestCombo = Math.max(st.bestCombo, st.combo);
    const mult = Math.min(4, 1 + Math.floor(st.combo / 8));
    const pts = (perfect ? 100 : 50) * mult;
    st.score += pts;
    if (perfect) st.perfect += 1; else st.good += 1;
    api.score(st.score, mult);
    st.flash[side] = 1;
    st.judge[side] = { text: perfect ? "Perfect" : "Good", life: 0.5 };
    if (perfect) bbSfx.perfect(st.combo); else bbSfx.good();
    j.burst(p.x, p.y, colour, perfect ? 18 : 10, perfect ? 340 : 220, 14);
    j.ring(p.x, p.y, perfect ? "#ffffff" : colour, G, 220, 0.35, perfect ? 5 : 3);
    if (st.combo % 8 === 0) {
      j.shake(5);
      j.float(st.w / 2, st.h * 0.26, `Combo x${mult}!`, BB_THEME.gold, 38);
      j.doFlash(0.12, colour);
    }
  };

  const canvasRef = useCanvasGame(({ ctx, w, h, dt, t, density, reduced }) => {
    const st = s.current;
    const j = juice.current;
    j.density = density;
    j.reduced = reduced;
    j.step(dt);
    st.t = t; st.at = performance.now(); st.w = w; st.h = h;
    const { G, pos } = gems(w, h);
    const approach = 1.35 - 0.3 * clamp(t / LENGTH, 0, 1);

    // The beat: a kick on every beat once the music starts.
    const beatNo = Math.floor((t - FIRST) / BEAT);
    if (t >= FIRST - 4 * BEAT && beatNo !== st.lastBeat && t < LENGTH + 0.5) {
      st.lastBeat = beatNo;
      st.pulse = 1;
      bbSfx.kick();
    }
    st.pulse = Math.max(0, st.pulse - dt * 4);

    // Misses
    for (const n of st.notes) {
      if (!n.hit && t - n.t > GOOD) {
        n.hit = "miss";
        st.miss += 1;
        st.combo = 0;
        api.score(st.score, 1);
        st.judge[n.side] = { text: "Miss", life: 0.4 };
      }
    }

    const off = j.offset();
    ctx.save();
    ctx.translate(off.x, off.y);
    sky.current.draw(ctx, w, h, t);
    // Beat pulse across the floor
    ctx.globalCompositeOperation = "lighter";
    drawGlow(ctx, api.theme.accent, w / 2, h * 1.05, w * 0.55, 0.25 + st.pulse * 0.35);

    // A track from the edge to each gem.
    for (const side of [0, 1] as const) {
      const p = pos[side]!;
      const colour = laneColour(side);
      st.flash[side] = Math.max(0, st.flash[side]! - dt * 5);
      drawGlow(ctx, colour, p.x, p.y, G * (2.4 + st.pulse * 0.4 + st.flash[side]! * 1.2), 0.45 + st.flash[side]! * 0.5);
    }
    ctx.globalCompositeOperation = "source-over";

    // Rings closing in
    for (const n of st.notes) {
      if (n.hit === "perfect" || n.hit === "good") continue;
      const until = n.t - t;
      if (until > approach || until < -GOOD) continue;
      const p = pos[n.side]!;
      const k = 1 - until / approach;
      const r = G + (1 - k) * G * 3.2;
      const colour = laneColour(n.side);
      ctx.globalAlpha = n.hit === "miss" ? 0.25 : clamp(k * 2, 0, 1);
      ctx.strokeStyle = colour;
      ctx.lineWidth = 4 + k * 5;
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(G, r), 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // The gems: faceted, lit, with a target edge where the ring should land.
    for (const side of [0, 1] as const) {
      const p = pos[side]!;
      const colour = laneColour(side);
      const bounce = 1 + st.flash[side]! * 0.12 + st.pulse * 0.03;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(bounce, bounce);
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, G, 0, Math.PI * 2); ctx.stroke();
      const sides = 8, gr = G * 0.72;
      for (let i = 0; i < sides; i++) {
        const a0 = (i / sides) * Math.PI * 2 + Math.PI / 8, a1 = ((i + 1) / sides) * Math.PI * 2 + Math.PI / 8;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a0) * gr, Math.sin(a0) * gr); ctx.lineTo(Math.cos(a1) * gr, Math.sin(a1) * gr); ctx.closePath();
        ctx.fillStyle = i % 2 ? colour : withAlpha("#ffffff", 0.85);
        ctx.globalAlpha = i % 2 ? 1 : 0.55;
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = withAlpha("#ffffff", 0.9);
      ctx.beginPath(); ctx.arc(0, 0, gr * 0.36, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      // Key hint and judgement
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "800 15px Montserrat, system-ui, sans-serif";
      ctx.fillStyle = "rgba(241,235,255,0.55)";
      ctx.fillText(side === 0 ? "Tap left  ·  F" : "Tap right  ·  J", p.x, p.y + G * 2.1);
      const jd = st.judge[side]!;
      if (jd.life > 0) {
        jd.life -= dt;
        ctx.globalAlpha = clamp(jd.life * 3, 0, 1);
        ctx.font = "900 30px Montserrat, system-ui, sans-serif";
        ctx.fillStyle = jd.text === "Perfect" ? BB_THEME.gold : jd.text === "Good" ? "#ffffff" : "rgba(255,255,255,0.5)";
        ctx.fillText(jd.text, p.x, p.y - G * 1.75 - (0.5 - jd.life) * 30);
        ctx.globalAlpha = 1;
      }
    }

    j.draw(ctx, w, h);
    ctx.restore();

    api.progress(clamp(t / LENGTH, 0, 1));
    if (!st.done && t > LENGTH + 0.6) {
      st.done = true;
      const total = st.notes.length;
      const hits = st.perfect + st.good;
      api.finish({
        effort: total ? hits / total : 1,
        score: st.score,
        stars: hits / Math.max(1, total) >= 0.85 ? 3 : hits / Math.max(1, total) >= 0.55 ? 2 : 1,
        title: hits / Math.max(1, total) >= 0.85 ? "Right on the beat!" : "Nice rhythm!",
        line: `${st.perfect} perfect, ${st.good} good. Best combo: ${st.bestCombo}.`,
      });
    }
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const left = ["f", "F", "d", "D", "ArrowLeft"].includes(e.key), right = ["j", "J", "k", "K", "ArrowRight"].includes(e.key);
      if (!left && !right) return;
      e.preventDefault();
      hit(left ? 0 : 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // hit reads only refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 h-full w-full"
      style={{ touchAction: "none", cursor: "pointer" }}
      aria-label="Beat Keeper: tap left or right on the beat"
      onPointerDown={(e) => { const p = pointIn(e.currentTarget, e); hit(p.x < s.current.w / 2 ? 0 : 1); }}
    />
  );
}
