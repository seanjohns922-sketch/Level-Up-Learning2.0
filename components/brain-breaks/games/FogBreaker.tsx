"use client";

import { useEffect, useRef } from "react";
import { BB_THEME, realmArt } from "../theme";
import { bbSfx } from "../sfx";
import { Juice, drawGlow, withAlpha } from "../canvas/juice";
import { NightSky, clamp, ease, roundRect } from "../canvas/scene";
import { pointIn, useCanvasGame, useQaReadout } from "../canvas/useCanvasGame";
import type { BreakApi } from "../types";

/**
 * Fog Breaker (both bands). A bank of Fog hangs over the realm. Move your bar
 * to bounce a ball of light up into it; every cloud it breaks shows more of the
 * realm's own picture behind.
 *  - Juniors: a wide bar, a slow light, big clouds, and a safety net, so the
 *    light can never be lost. Near the end the bar aims the light at the last
 *    clouds. Clear the fog (or about a minute) and it's done.
 *  - Seniors: more clouds, thick fog that takes two hits, gold clouds worth
 *    extra, and the light speeds up. Clouds broken in a row build a multiplier
 *    (x5); dropping the light only resets it. Clear the bank and another rolls
 *    in. 60 seconds, a score and a personal best.
 * Drag anywhere (or move the mouse) to move the bar, or the arrow keys / A and D.
 */
type Cloud = { col: number; row: number; hp: number; gold: boolean; alive: boolean; born: number; hitAt: number };
type Kind = "fog" | "thick" | "gold";

const HUD = 84;
const GAP = 8;
const TREEHOUSE_VIEW = "/images/treehouse-views/aurora.jpg";

const TUNING = {
  junior: { cols: 5, rows: 3, speed: 430, speedUp: 0, paddle: 0.26, paddleMin: 210, paddleMax: 340, ball: 17, limit: 70 },
  senior: { cols: 9, rows: 5, speed: 470, speedUp: 230, paddle: 0.15, paddleMin: 130, paddleMax: 210, ball: 12, limit: 60 },
} as const;

export default function FogBreaker({ api }: { api: BreakApi }) {
  const junior = api.band === "junior";
  const tune = TUNING[api.band];
  const T = api.theme;
  const juice = useRef(new Juice());
  const sky = useRef(new NightSky(T, { aurora: 0.4 }));
  const sprites = useRef(new Map<string, HTMLCanvasElement>());
  const art = useRef<HTMLImageElement[]>([]);
  const s = useRef({
    clouds: [] as Cloud[], wave: 0, px: 0, target: 0, squash: 0, x: 0, y: 0, vx: 0, vy: 0, held: true, heldUntil: 0.9, trail: [] as { x: number; y: number }[],
    keys: { left: false, right: false }, broken: 0, total: 0, combo: 0, bestCombo: 0, score: 0, walls: 0, netFlash: 0, nextWave: -1,
    done: false, t: 0, w: 0, h: 0,
  });

  const buildWave = (t: number) => {
    const st = s.current;
    const clouds: Cloud[] = [];
    for (let row = 0; row < tune.rows; row++) for (let col = 0; col < tune.cols; col++) {
      // Seniors: the top two rows are thick fog (two hits).
      clouds.push({ col, row, hp: !junior && row < 2 ? 2 : 1, gold: false, alive: true, born: t + (row * tune.cols + col) * 0.012, hitAt: -10 });
    }
    if (!junior) {
      // Three gold clouds, anywhere but the thick rows.
      const plain = clouds.filter((c) => c.hp === 1).sort(() => Math.random() - 0.5).slice(0, 3);
      for (const c of plain) c.gold = true;
    }
    st.clouds = clouds;
    st.total += clouds.length;
  };

  useEffect(() => {
    const views = realmArt(T.realmId) ?? [TREEHOUSE_VIEW, TREEHOUSE_VIEW];
    // The second realm picture first (the how-to card showed the first), then they take turns.
    art.current = [views[1], views[0]].map((src) => { const img = new Image(); img.decoding = "async"; img.src = src; return img; });
  }, [T.realmId]);

  /** Where everything sits for this screen size. */
  const geometry = (w: number, h: number) => {
    const margin = Math.max(24, w * 0.04);
    const ch = junior ? clamp(h * 0.085, 48, 74) : clamp(h * 0.052, 30, 44);
    const cw = (w - margin * 2 - GAP * (tune.cols - 1)) / tune.cols;
    const top = HUD + 14;
    const pw = clamp(w * tune.paddle, tune.paddleMin, tune.paddleMax);
    return {
      margin, cw, ch, top, pw, ph: junior ? 24 : 20, py: h - (junior ? 84 : 64), netY: h - 30,
      wall: { x: margin - 8, y: top - 8, w: w - margin * 2 + 16, h: tune.rows * (ch + GAP) - GAP + 16 },
      cloud: (c: Cloud) => ({ x: margin + c.col * (cw + GAP), y: top + c.row * (ch + GAP), w: cw, h: ch }),
    };
  };

  const launch = () => {
    const st = s.current;
    if (!st.held || st.done) return;
    st.held = false;
    const a = (-90 + (Math.random() * 50 - 25)) * (Math.PI / 180);
    st.vx = Math.cos(a);
    st.vy = Math.sin(a);
    bbSfx.whoosh();
  };

  const hitCloud = (c: Cloud, x: number, y: number) => {
    const st = s.current;
    const j = juice.current;
    c.hp -= 1;
    c.hitAt = st.t;
    if (c.hp > 0) {
      bbSfx.block(st.combo);
      j.burst(x, y, BB_THEME.fog, 8, 160, 14);
      j.shake(2);
      return;
    }
    c.alive = false;
    st.broken += 1;
    st.combo += 1;
    st.bestCombo = Math.max(st.bestCombo, st.combo);
    const mult = Math.min(5, 1 + Math.floor(st.combo / 6));
    if (c.gold) {
      bbSfx.gold(st.combo);
      j.burst(x, y, BB_THEME.gold, 26, 320, 18);
      j.ring(x, y, BB_THEME.gold, 12, 280, 0.45, 4);
      j.hitStop(0.04);
      j.shake(5);
    } else {
      bbSfx.catch(Math.min(9, st.combo - 1));
      j.burst(x, y, BB_THEME.fog, junior ? 18 : 12, 220, junior ? 22 : 18);
      j.burst(x, y, T.accentGlow, 6, 200, 12);
      j.shake(junior ? 3 : 2);
    }
    if (!junior) {
      const points = (c.gold ? 50 : c.row < 2 ? 20 : 10) * mult;
      st.score += points;
      api.score(st.score, mult);
      j.float(x, y, `+${points}`, c.gold ? BB_THEME.gold : T.accentGlow, c.gold ? 32 : 24);
      if (st.combo % 6 === 0 && mult > 1) j.float(st.w / 2, st.h * 0.55, `x${mult}!`, BB_THEME.gold, 44);
    } else {
      j.float(x, y, `${st.broken}`, BB_THEME.gold, 34);
    }
  };

  /** A cloud of Fog, painted once per size and kind: a soft rounded bank with puffs along the top. */
  const cloudSprite = (kind: Kind, cw: number, ch: number) => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const key = `${kind}:${Math.round(cw)}x${Math.round(ch)}:${dpr}`;
    const hit = sprites.current.get(key);
    if (hit) return hit;
    const pad = { x: 6, y: 10 };
    const canvas = document.createElement("canvas");
    canvas.width = Math.round((cw + pad.x * 2) * dpr);
    canvas.height = Math.round((ch + pad.y + 6) * dpr);
    const g = canvas.getContext("2d")!;
    g.scale(dpr, dpr);
    g.translate(pad.x, pad.y);
    const [top, bottom, rim] = kind === "gold"
      ? [BB_THEME.goldHi, BB_THEME.goldLo, "rgba(255,243,196,0.9)"]
      : kind === "thick"
        ? ["#8f8aa6", BB_THEME.fogDeep, "rgba(220,216,236,0.55)"]
        : ["#e4e1ef", "#9893ad", "rgba(255,255,255,0.8)"];
    const fill = g.createLinearGradient(0, -pad.y, 0, ch);
    fill.addColorStop(0, top);
    fill.addColorStop(1, bottom);
    g.fillStyle = fill;
    // Body plus three puffs on top.
    roundRect(g, 0, ch * 0.18, cw, ch * 0.82, Math.min(ch * 0.4, 18));
    g.fill();
    const puffs = [[0.24, 0.36], [0.52, 0.46], [0.78, 0.32]] as const;
    for (const [px, pr] of puffs) {
      g.beginPath();
      g.arc(cw * px, ch * 0.3, ch * pr, 0, Math.PI * 2);
      g.fill();
    }
    // A soft light rim along the top and a shadow along the bottom.
    g.strokeStyle = rim;
    g.lineWidth = 2;
    for (const [px, pr] of puffs) {
      g.beginPath();
      g.arc(cw * px, ch * 0.3, ch * pr - 1, Math.PI * 1.1, Math.PI * 1.9);
      g.stroke();
    }
    sprites.current.set(key, canvas);
    return canvas;
  };

  const canvasRef = useCanvasGame(({ ctx, w, h, dt, t, density, reduced }) => {
    const st = s.current;
    const j = juice.current;
    j.density = density;
    j.reduced = reduced;
    const gdt = j.step(dt);
    st.t = t; st.w = w; st.h = h;
    const G = geometry(w, h);
    const k = clamp(t / tune.limit, 0, 1);
    const scale = clamp(h / 820, 0.7, 1.3);
    const speed = (tune.speed + tune.speedUp * k) * scale * (1 + 0.08 * st.walls);
    const r = tune.ball * clamp(scale, 0.85, 1.15);

    // The bar: follows the finger or mouse quickly; the keys slide it.
    if (!st.px) st.px = st.target = w / 2;
    if (st.keys.left) st.target -= 1100 * dt;
    if (st.keys.right) st.target += 1100 * dt;
    st.target = clamp(st.target, G.pw / 2, w - G.pw / 2);
    st.px += (st.target - st.px) * Math.min(1, dt * 28);
    st.squash = Math.max(0, st.squash - dt * 5);
    st.netFlash = Math.max(0, st.netFlash - dt * 3);

    if (!st.clouds.length) buildWave(t);
    // A new bank of fog rolls in after one is cleared (seniors).
    if (st.nextWave > 0 && t >= st.nextWave) {
      st.nextWave = -1;
      st.wave += 1;
      buildWave(t);
    }

    if (st.held) {
      st.x = st.px;
      st.y = G.py - G.ph / 2 - r - 2;
      if (t >= st.heldUntil && !st.done) launch();
    } else if (!st.done) {
      const dist = speed * gdt;
      const n = Math.max(1, Math.ceil(dist / (r * 0.6)));
      for (let i = 0; i < n && !st.held; i++) {
        st.x += (st.vx * dist) / n;
        st.y += (st.vy * dist) / n;
        let bounced = false;
        if (st.x - r < 0) { st.x = r; st.vx = Math.abs(st.vx); bounced = true; }
        if (st.x + r > w) { st.x = w - r; st.vx = -Math.abs(st.vx); bounced = true; }
        if (st.y - r < HUD) { st.y = HUD + r; st.vy = Math.abs(st.vy); bounced = true; }
        // The bar
        if (st.vy > 0 && st.y + r >= G.py - G.ph / 2 && st.y - r <= G.py + G.ph / 2 && Math.abs(st.x - st.px) <= G.pw / 2 + r) {
          const off = clamp((st.x - st.px) / (G.pw / 2), -1, 1);
          let a = off * (62 * Math.PI) / 180;
          // Juniors: the bar quietly helps aim at a cloud it can reach (more so for the last few).
          const left = st.clouds.filter((c) => c.alive);
          if (junior && left.length) {
            const near = left.map((c) => G.cloud(c)).sort((p, q) => q.y - p.y || Math.abs(p.x + p.w / 2 - st.x) - Math.abs(q.x + q.w / 2 - st.x))[0]!;
            const aim = clamp(Math.atan2(near.x + near.w / 2 - st.x, st.y - (near.y + near.h / 2)), -1.1, 1.1);
            const help = left.length <= 4 ? 0.65 : 0.35;
            a = a * (1 - help) + aim * help;
          }
          st.vx = Math.sin(a);
          st.vy = -Math.cos(a);
          st.y = G.py - G.ph / 2 - r;
          st.squash = 1;
          bbSfx.bounce();
          j.burst(st.x, st.y + r, T.accentGlow, 6, 160, 10);
        }
        // Clouds: one per sub-step, bouncing off the side it was hit on.
        for (const c of st.clouds) {
          if (!c.alive || t < c.born) continue;
          const b = G.cloud(c);
          const nx = clamp(st.x, b.x, b.x + b.w), ny = clamp(st.y, b.y, b.y + b.h);
          if ((st.x - nx) ** 2 + (st.y - ny) ** 2 >= r * r) continue;
          const ox = Math.min(st.x + r - b.x, b.x + b.w - (st.x - r));
          const oy = Math.min(st.y + r - b.y, b.y + b.h - (st.y - r));
          if (ox < oy) st.vx = st.x < b.x + b.w / 2 ? -Math.abs(st.vx) : Math.abs(st.vx);
          else st.vy = st.y < b.y + b.h / 2 ? -Math.abs(st.vy) : Math.abs(st.vy);
          hitCloud(c, nx, ny);
          bounced = true;
          break;
        }
        // The bottom: juniors' net bounces it back; seniors lose the light (and the multiplier).
        if (junior && st.y + r > G.netY && st.vy > 0) {
          st.y = G.netY - r;
          st.vy = -Math.abs(st.vy);
          st.netFlash = 1;
          bbSfx.pop();
          bounced = true;
        } else if (!junior && st.y - r > h) {
          st.held = true;
          st.heldUntil = t + 0.9;
          st.combo = 0;
          api.score(st.score, 1);
          bbSfx.miss();
          j.shake(6);
          j.doFlash(0.15, BB_THEME.danger);
        }
        // Never let the light skim flat across the screen for ages.
        if (bounced && Math.abs(st.vy) < 0.3) {
          st.vy = st.vy < 0 ? -0.3 : 0.3;
          st.vx = Math.sign(st.vx || 1) * Math.sqrt(1 - 0.09);
        }
      }
    }

    // Cleared the bank?
    if (!st.done && st.nextWave < 0 && st.clouds.length && st.clouds.every((c) => !c.alive)) {
      j.doFlash(0.35, BB_THEME.goldHi);
      j.burst(w / 2, G.wall.y + G.wall.h / 2, BB_THEME.gold, 40, 420, 20);
      bbSfx.gold(8);
      if (junior) {
        st.done = true;
        window.setTimeout(() => api.finish({ effort: 1, title: "Fog cleared!", line: "You broke every cloud of fog." }), 900);
      } else {
        st.walls += 1;
        st.score += 250;
        api.score(st.score, Math.min(5, 1 + Math.floor(st.combo / 6)));
        j.float(w / 2, G.wall.y + G.wall.h / 2, "Wall cleared! +250", BB_THEME.gold, 40);
        st.nextWave = t + 1.2;
      }
    }

    // ── Draw ──
    const off = j.offset();
    ctx.save();
    ctx.translate(off.x, off.y);
    sky.current.draw(ctx, w, h, t);

    // The realm behind the fog.
    const img = art.current[st.wave % 2];
    const A = G.wall;
    ctx.save();
    roundRect(ctx, A.x, A.y, A.w, A.h, 22);
    ctx.clip();
    if (img?.complete && img.naturalWidth) {
      const s0 = Math.max(A.w / img.naturalWidth, A.h / img.naturalHeight);
      const sw = A.w / s0, sh = A.h / s0;
      ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, A.x, A.y, A.w, A.h);
    } else {
      ctx.fillStyle = withAlpha(T.accent, 0.25);
      ctx.fillRect(A.x, A.y, A.w, A.h);
    }
    ctx.restore();
    roundRect(ctx, A.x, A.y, A.w, A.h, 22);
    ctx.strokeStyle = withAlpha(T.accentGlow, 0.45);
    ctx.lineWidth = 2;
    ctx.stroke();

    // The clouds.
    for (const c of st.clouds) {
      if (!c.alive) continue;
      const b = G.cloud(c);
      const drop = ease.outBack(clamp((t - c.born) / 0.45, 0, 1));
      if (drop <= 0) continue;
      const bob = reduced ? 0 : Math.sin(t * 1.6 + c.col * 0.8 + c.row * 1.3) * 1.6;
      const jolt = clamp(1 - (t - c.hitAt) / 0.2, 0, 1) * 4;
      const kind: Kind = c.gold ? "gold" : !junior && c.row < 2 ? "thick" : "fog";
      const y = b.y + bob - (1 - drop) * 60 + jolt;
      ctx.globalAlpha = clamp(drop, 0, 1);
      if (c.gold) drawGlow(ctx, BB_THEME.gold, b.x + b.w / 2, y + b.h / 2, b.w * 0.55, 0.35 + 0.15 * Math.sin(t * 4));
      ctx.drawImage(cloudSprite(kind, b.w, b.h), b.x - 6, y - 10, b.w + 12, b.h + 16);
      if (kind === "thick" && c.hp === 1) {
        // A cracked thick cloud: one more hit.
        ctx.strokeStyle = "rgba(255,255,255,0.55)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(b.x + b.w * 0.3, y + 4); ctx.lineTo(b.x + b.w * 0.45, y + b.h * 0.5); ctx.lineTo(b.x + b.w * 0.38, y + b.h - 4);
        ctx.moveTo(b.x + b.w * 0.45, y + b.h * 0.5); ctx.lineTo(b.x + b.w * 0.62, y + b.h * 0.42);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    // Juniors' safety net.
    if (junior) {
      ctx.setLineDash([16, 12]);
      ctx.strokeStyle = withAlpha(T.accentGlow, 0.25 + st.netFlash * 0.6);
      ctx.lineWidth = 3 + st.netFlash * 3;
      ctx.beginPath(); ctx.moveTo(16, G.netY); ctx.lineTo(w - 16, G.netY); ctx.stroke();
      ctx.setLineDash([]);
    }

    // The bar.
    const pw = G.pw * (1 + st.squash * 0.08), ph = G.ph * (1 - st.squash * 0.25);
    const bx = st.px - pw / 2, by = G.py - ph / 2;
    ctx.globalCompositeOperation = "lighter";
    drawGlow(ctx, T.accent, st.px, G.py, pw * 0.55, 0.5);
    ctx.globalCompositeOperation = "source-over";
    const face = ctx.createLinearGradient(0, by, 0, by + ph);
    face.addColorStop(0, T.accentHi);
    face.addColorStop(1, T.accentLo);
    roundRect(ctx, bx, by, pw, ph, ph / 2);
    ctx.fillStyle = face;
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(bx + ph / 2, by + 4); ctx.lineTo(bx + pw - ph / 2, by + 4); ctx.stroke();

    // The light and its trail.
    st.trail.push({ x: st.x, y: st.y });
    if (st.trail.length > 12) st.trail.shift();
    ctx.globalCompositeOperation = "lighter";
    st.trail.forEach((p, i) => drawGlow(ctx, T.accentGlow, p.x, p.y, r * (0.6 + i * 0.09), (i / st.trail.length) * 0.45));
    drawGlow(ctx, T.accent, st.x, st.y, r * 3.2, 0.8);
    drawGlow(ctx, BB_THEME.light, st.x, st.y, r * 1.6, 1);
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(st.x, st.y, r * 0.75, 0, Math.PI * 2); ctx.fill();

    j.draw(ctx, w, h);
    ctx.restore();

    const alive = st.clouds.filter((c) => c.alive).length;
    api.progress(junior ? 1 - alive / Math.max(1, st.clouds.length) : k);
    if (!st.done && t >= tune.limit) {
      st.done = true;
      const stars = st.score >= 900 ? 3 : st.score >= 350 ? 2 : 1;
      api.finish(junior
        ? { effort: st.broken / Math.max(1, st.total), title: "Nice breaking!", line: `You broke ${st.broken} clouds of fog.` }
        : {
          effort: Math.min(1, st.broken / 30),
          score: st.score,
          stars,
          title: stars === 3 ? "Wall smashed!" : "Nice breaking!",
          line: `${st.broken} clouds broken. Best run: ${st.bestCombo}.`,
        });
    }
  });

  useEffect(() => {
    const keys = (down: boolean) => (e: KeyboardEvent) => {
      const st = s.current;
      if (["ArrowLeft", "a", "A"].includes(e.key)) st.keys.left = down;
      else if (["ArrowRight", "d", "D"].includes(e.key)) st.keys.right = down;
      else if (down && [" ", "Enter", "ArrowUp", "w", "W"].includes(e.key)) launch();
      else return;
      e.preventDefault();
    };
    const onDown = keys(true), onUp = keys(false);
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
    };
  }, []);

  const follow = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType !== "mouse" && e.buttons === 0) return;
    s.current.target = pointIn(e.currentTarget, e).x;
  };

  useQaReadout(s);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 h-full w-full"
      style={{ touchAction: "none", cursor: "none" }}
      aria-label="Fog Breaker: move the bar to bounce the light"
      onPointerDown={(e) => { follow(e); launch(); }}
      onPointerMove={follow}
    />
  );
}
