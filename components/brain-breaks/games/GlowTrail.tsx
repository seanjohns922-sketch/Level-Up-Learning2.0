"use client";

import { useEffect, useRef } from "react";
import { BB_THEME } from "../theme";
import { bbSfx } from "../sfx";
import { Juice, drawGlow, withAlpha } from "../canvas/juice";
import { NightSky, clamp, ease, lerp, roundRect } from "../canvas/scene";
import { drawTreasure, treasureKind, treasureSprite } from "../canvas/treasure";
import { pointIn, useCanvasGame, useQaReadout } from "../canvas/useCanvasGame";
import type { BreakApi } from "../types";

/**
 * Glow Trail (both bands). Steer a growing trail of realm-coloured light round a
 * big board to collect the realm's treasure (crystals, gems or stardust). Each
 * one makes the trail longer.
 *  - Juniors: slow and steady, the trail passes through the walls and comes out
 *    the other side, and there's no crash: running into your own trail just snips
 *    the end off. Swipe, or tap the side of the trail you want to turn to. Fifteen
 *    treasures (or about a minute) and it's done.
 *  - Seniors: solid walls, and it speeds up. Hitting a wall or your own trail
 *    breaks it up; it starts again short, keeping the score. A longer trail scores
 *    more (up to x5), and a gold star now and then is worth extra. Swipe, arrow
 *    keys or WASD. 60 seconds, a score and a personal best.
 */
type Cell = { x: number; y: number };
type Dir = Cell;
type Treasure = Cell & { born: number; bonus: boolean; eatenAt: number; expires: number; points: number };

const UP: Dir = { x: 0, y: -1 }, DOWN: Dir = { x: 0, y: 1 }, LEFT: Dir = { x: -1, y: 0 }, RIGHT: Dir = { x: 1, y: 0 };
const KEYS: Record<string, Dir> = {
  ArrowUp: UP, ArrowDown: DOWN, ArrowLeft: LEFT, ArrowRight: RIGHT, w: UP, s: DOWN, a: LEFT, d: RIGHT, W: UP, S: DOWN, A: LEFT, D: RIGHT,
};
const SWIPE = 22;
const HUD = 84;
const START_LENGTH = 4;

const TUNING = {
  junior: { cell: 76, minRows: 7, stepFrom: 0.34, stepTo: 0.3, goal: 15, limit: 65, treasures: 2 },
  senior: { cell: 54, minRows: 9, stepFrom: 0.15, stepTo: 0.085, goal: 18, limit: 60, treasures: 1 },
} as const;

export default function GlowTrail({ api }: { api: BreakApi }) {
  const junior = api.band === "junior";
  const tune = TUNING[api.band];
  const T = api.theme;
  const juice = useRef(new Juice());
  const sky = useRef(new NightSky(T, { aurora: 0.45 }));
  const board = useRef<{ canvas: HTMLCanvasElement; key: string } | null>(null);
  const s = useRef({
    cols: 0, rows: 0, cell: 0, bx: 0, by: 0,
    cells: [] as Cell[], prevTail: { x: 0, y: 0 } as Cell, dir: RIGHT, queue: [] as Dir[], grow: 0, acc: 0,
    treasures: [] as Treasure[], eaten: 0, sinceBonus: 0, streak: 0, score: 0, bestLength: START_LENGTH,
    crashedAt: -10, headPulse: 0, started: false, done: false, t: 0, step: tune.stepFrom as number,
    swipe: null as null | { id: number; x: number; y: number; turned: boolean },
  });

  const multiplier = () => Math.min(5, 1 + Math.floor((s.current.cells.length - START_LENGTH) / 5));

  const occupied = (x: number, y: number) => s.current.cells.some((c) => c.x === x && c.y === y) || s.current.treasures.some((tr) => tr.eatenAt < 0 && tr.x === x && tr.y === y);

  const spawnTreasure = (bonus: boolean) => {
    const st = s.current;
    const head = st.cells[0]!;
    for (let tries = 0; tries < 400; tries++) {
      const x = Math.floor(Math.random() * st.cols), y = Math.floor(Math.random() * st.rows);
      // Not on the trail, and never right in front of the head (no free ones).
      const ahead = (x - head.x) * st.dir.x + (y - head.y) * st.dir.y;
      const inLine = st.dir.x ? y === head.y : x === head.x;
      if (occupied(x, y) || (inLine && ahead > 0 && ahead < 3)) continue;
      if (Math.abs(x - head.x) + Math.abs(y - head.y) < 3) continue;
      st.treasures.push({ x, y, born: st.t, bonus, eatenAt: -1, expires: bonus ? st.t + 6.5 : Infinity, points: 0 });
      return;
    }
  };

  const resetTrail = () => {
    const st = s.current;
    const y = Math.floor(st.rows / 2), x0 = Math.max(START_LENGTH, Math.floor(st.cols * 0.3));
    st.cells = Array.from({ length: START_LENGTH }, (_, i) => ({ x: x0 - i, y }));
    st.prevTail = { x: x0 - START_LENGTH, y };
    st.dir = RIGHT;
    st.queue = [];
    st.grow = 0;
    st.acc = 0;
  };

  /** Lay out the board: as many cells as fit at this band's size, at least `minRows` tall. */
  const layout = (w: number, h: number) => {
    const st = s.current;
    const availW = w - 32, availH = h - HUD - 18;
    if (!st.cols) {
      const cell = Math.min(tune.cell, availH / tune.minRows);
      st.cols = Math.max(8, Math.floor(availW / cell));
      st.rows = Math.max(tune.minRows, Math.floor(availH / cell));
      resetTrail();
    }
    // After that the grid stays the same; a resize just changes the cell size.
    st.cell = Math.min(availW / st.cols, availH / st.rows);
    st.bx = (w - st.cell * st.cols) / 2;
    st.by = HUD + (availH - st.cell * st.rows) / 2;
  };

  const turn = (d: Dir) => {
    const st = s.current;
    if (st.done) return;
    const last = st.queue[st.queue.length - 1] ?? st.dir;
    if ((d.x === last.x && d.y === last.y) || (d.x === -last.x && d.y === -last.y) || st.queue.length >= 3) return;
    st.queue.push(d);
  };

  const crash = () => {
    const st = s.current;
    const j = juice.current;
    st.crashedAt = st.t;
    st.streak = 0;
    bbSfx.crash();
    j.hitStop(0.09);
    j.shake(12);
    j.doFlash(0.22, BB_THEME.danger);
    for (const c of st.cells) j.burst(st.bx + (c.x + 0.5) * st.cell, st.by + (c.y + 0.5) * st.cell, T.accentGlow, 4, 220, 16);
    const head = st.cells[0]!;
    j.float(clamp(st.bx + (head.x + 0.5) * st.cell, 90, st.bx + st.cols * st.cell - 90), clamp(st.by + head.y * st.cell - 10, st.by + 30, st.by + st.rows * st.cell - 30), "Crash!", BB_THEME.danger, 34);
    st.cells = [];
    api.score(st.score, 1);
  };

  /** One move of the trail, one cell. */
  const advance = () => {
    const st = s.current;
    const j = juice.current;
    const next = st.queue.shift();
    if (next && !(next.x === -st.dir.x && next.y === -st.dir.y)) st.dir = next;
    const head = st.cells[0]!;
    let x = head.x + st.dir.x, y = head.y + st.dir.y;
    if (junior) {
      x = (x + st.cols) % st.cols;
      y = (y + st.rows) % st.rows;
    } else if (x < 0 || y < 0 || x >= st.cols || y >= st.rows) {
      crash();
      return;
    }
    // The tail cell moves away this step (unless growing), so moving into it is fine.
    const body = st.grow > 0 ? st.cells : st.cells.slice(0, -1);
    const bite = body.findIndex((c) => c.x === x && c.y === y);
    if (bite >= 0 && !junior) {
      crash();
      return;
    }
    st.cells.unshift({ x, y });
    if (bite >= 0) {
      // Juniors: running into your trail just snips the end off. No crash, no lost treasure.
      const cut = st.cells.splice(Math.max(START_LENGTH, bite + 1));
      bbSfx.pop();
      for (const c of cut) j.burst(st.bx + (c.x + 0.5) * st.cell, st.by + (c.y + 0.5) * st.cell, T.accentGlow, 3, 160, 14);
      st.prevTail = st.cells[st.cells.length - 1]!;
    } else if (st.grow > 0) {
      st.grow -= 1;
      st.prevTail = st.cells[st.cells.length - 1]!;
    } else {
      st.prevTail = st.cells.pop()!;
    }
    // Treasure: picked up now; the effect plays as the light arrives in the cell.
    const found = st.treasures.find((tr) => tr.eatenAt < 0 && tr.x === x && tr.y === y);
    if (found) {
      found.eatenAt = st.t + st.step;
      st.grow += found.bonus ? 2 : 1;
      st.eaten += 1;
      st.streak += 1;
      if (!junior) {
        found.points = (found.bonus ? 50 : 10) * multiplier();
        st.score += found.points;
        api.score(st.score, multiplier());
      }
      if (found.bonus) st.sinceBonus = 0;
      else st.sinceBonus += 1;
      const want = junior ? tune.treasures : 1;
      if (!(junior && st.eaten >= tune.goal)) {
        if (!found.bonus || st.treasures.filter((tr) => tr.eatenAt < 0 && !tr.bonus).length < want) spawnTreasure(false);
        if (!junior && st.sinceBonus >= 5 && !st.treasures.some((tr) => tr.bonus && tr.eatenAt < 0)) spawnTreasure(true);
      }
    }
  };

  /** The board: a soft panel with a dot at every cell. Seniors' walls glow (they're solid); juniors' are dashed (you pass through). Painted once per size. */
  const drawBoard = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    const st = s.current;
    const key = `${w}x${h}:${st.cell.toFixed(2)}`;
    if (board.current?.key !== key) {
      const canvas = document.createElement("canvas");
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      const g = canvas.getContext("2d")!;
      g.scale(dpr, dpr);
      const bw = st.cell * st.cols, bh = st.cell * st.rows;
      roundRect(g, st.bx, st.by, bw, bh, 18);
      g.fillStyle = "rgba(255,255,255,0.035)";
      g.fill();
      g.fillStyle = "rgba(255,255,255,0.11)";
      for (let x = 0; x < st.cols; x++) for (let y = 0; y < st.rows; y++) {
        g.beginPath();
        g.arc(st.bx + (x + 0.5) * st.cell, st.by + (y + 0.5) * st.cell, Math.max(1.5, st.cell * 0.035), 0, Math.PI * 2);
        g.fill();
      }
      roundRect(g, st.bx - 3, st.by - 3, bw + 6, bh + 6, 20);
      if (junior) {
        g.setLineDash([14, 12]);
        g.strokeStyle = withAlpha(T.accentGlow, 0.35);
        g.lineWidth = 3;
        g.stroke();
      } else {
        g.strokeStyle = withAlpha(T.accent, 0.35);
        g.lineWidth = 10;
        g.stroke();
        g.strokeStyle = withAlpha(T.accentGlow, 0.85);
        g.lineWidth = 3;
        g.stroke();
      }
      board.current = { canvas, key };
    }
    ctx.drawImage(board.current.canvas, 0, 0, w, h);
  };

  const drawTrail = (ctx: CanvasRenderingContext2D, f: number, t: number, reduced: boolean) => {
    const st = s.current;
    const { cell, bx, by, cols, rows, cells } = st;
    // Points in "unwrapped" cells: each step from the last, so a trail through a wall stays in one piece.
    const pts: Cell[] = [{ x: cells[0]!.x, y: cells[0]!.y }];
    const unwrap = (from: Cell, to: Cell): Cell => {
      let dx = to.x - from.x, dy = to.y - from.y;
      if (dx > 1) dx -= cols; else if (dx < -1) dx += cols;
      if (dy > 1) dy -= rows; else if (dy < -1) dy += rows;
      return { x: from.x + dx, y: from.y + dy };
    };
    for (let i = 1; i < cells.length; i++) pts.push(unwrap(cells[i - 1]!, cells[i]!));
    const tail = unwrap(cells[cells.length - 1]!, st.prevTail);
    // Ease the ends: the head slides into its new cell, the tail slides out of its old one.
    const head = cells.length > 1 ? { x: lerp(pts[1]!.x, pts[0]!.x, f), y: lerp(pts[1]!.y, pts[0]!.y, f) } : pts[0]!;
    const end = { x: lerp(tail.x, pts[pts.length - 1]!.x, f), y: lerp(tail.y, pts[pts.length - 1]!.y, f) };
    const line = [head, ...pts.slice(1), end];

    // Draw once, plus once more on the far side of any wall the trail is passing through.
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of line) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); }
    const shiftsX = [0, ...(minX < 0 ? [cols] : []), ...(maxX > cols - 1 ? [-cols] : [])];
    const shiftsY = [0, ...(minY < 0 ? [rows] : []), ...(maxY > rows - 1 ? [-rows] : [])];
    ctx.save();
    roundRect(ctx, bx, by, cell * cols, cell * rows, 18);
    ctx.clip();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const blink = t - st.crashedAt < 2 && Math.sin(t * 24) > 0.3;
    for (const sx of shiftsX) for (const sy of shiftsY) {
      const P = (p: Cell) => [bx + (p.x + sx + 0.5) * cell, by + (p.y + sy + 0.5) * cell] as const;
      const path = () => {
        ctx.beginPath();
        line.forEach((p, i) => { const [x, y] = P(p); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
      };
      ctx.globalAlpha = blink ? 0.45 : 1;
      path();
      ctx.strokeStyle = withAlpha(T.accent, 0.22);
      ctx.lineWidth = cell * 0.95;
      ctx.stroke();
      ctx.strokeStyle = T.accent;
      ctx.lineWidth = cell * 0.6;
      ctx.stroke();
      ctx.strokeStyle = withAlpha(T.accentGlow, 0.8);
      ctx.lineWidth = cell * 0.2;
      ctx.stroke();
      ctx.globalAlpha = 1;
      // The head: a bright light that swells when it collects something.
      const [hx, hy] = P(head);
      const pulse = 1 + st.headPulse * 0.35;
      ctx.globalCompositeOperation = "lighter";
      drawGlow(ctx, T.accent, hx, hy, cell * 0.95 * pulse, 0.9);
      drawGlow(ctx, "#ffffff", hx, hy, cell * 0.36 * pulse, 1);
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(hx, hy, cell * 0.2 * pulse, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // A few sparks drift off the trail.
    if (!reduced && Math.random() < 0.5) {
      const p = line[Math.floor(Math.random() * line.length)]!;
      juice.current.mote(bx + (p.x + 0.5) * cell, by + (p.y + 0.5) * cell, T.accentGlow, cell * 0.16, 0.6);
    }
  };

  const canvasRef = useCanvasGame(({ ctx, w, h, dt, t, density, reduced }) => {
    const st = s.current;
    const j = juice.current;
    j.density = density;
    j.reduced = reduced;
    const gdt = j.step(dt);
    st.t = t;
    const { cell, bx, by, cols, rows } = st;
    const k = clamp(t / tune.limit, 0, 1);
    st.step = lerp(tune.stepFrom, tune.stepTo, k);
    st.headPulse = Math.max(0, st.headPulse - dt * 3);

    if (!st.started) {
      st.started = true;
      for (let i = 0; i < tune.treasures; i++) spawnTreasure(false);
    }

    // Seniors: after a crash the trail comes back short, in the middle, after a moment.
    const crashed = st.cells.length === 0;
    if (crashed && t - st.crashedAt > 1.1 && !st.done) {
      resetTrail();
      st.treasures = st.treasures.filter((tr) => tr.eatenAt >= 0 || !st.cells.some((c) => c.x === tr.x && c.y === tr.y));
      if (!st.treasures.some((tr) => !tr.bonus && tr.eatenAt < 0)) spawnTreasure(false);
      j.float(bx + cell * cols / 2, by + cell * rows / 2 - cell, "Go!", T.accentGlow, 40);
      bbSfx.start();
    }

    if (!st.done && st.cells.length) {
      st.acc += gdt;
      while (st.acc >= st.step && st.cells.length) {
        st.acc -= st.step;
        advance();
      }
    }
    const f = st.cells.length ? clamp(st.acc / st.step, 0, 1) : 0;
    st.bestLength = Math.max(st.bestLength, st.cells.length);

    // Treasure effects as the light reaches them; bonus stars fade if not caught in time.
    for (const tr of st.treasures) {
      const px = bx + (tr.x + 0.5) * cell, py = by + (tr.y + 0.5) * cell;
      if (tr.eatenAt >= 0 && t >= tr.eatenAt) {
        st.headPulse = 1;
        bbSfx.catch(Math.min(9, st.streak - 1));
        if (tr.bonus) {
          bbSfx.gold(st.streak);
          j.burst(px, py, BB_THEME.gold, 26, 320, 18);
          j.ring(px, py, BB_THEME.gold, cell * 0.4, 300, 0.5, 4);
          j.shake(5);
          j.float(px, py - cell * 0.6, `+${tr.points}`, BB_THEME.gold, 34);
        } else {
          j.burst(px, py, T.accentGlow, 16, 240, 15);
          j.ring(px, py, T.accentGlow, cell * 0.3, 220, 0.4, 3);
          j.float(px, py - cell * 0.6, junior ? `${st.eaten}` : `+${tr.points}`, junior ? BB_THEME.gold : T.accentGlow, junior ? 38 : 28);
        }
        tr.eatenAt = Infinity;
      } else if (tr.eatenAt < 0 && t > tr.expires) {
        j.burst(px, py, BB_THEME.gold, 8, 120, 10);
        tr.eatenAt = Infinity;
      }
    }
    st.treasures = st.treasures.filter((tr) => tr.eatenAt !== Infinity);

    // ── Draw ──
    const off = j.offset();
    ctx.save();
    ctx.translate(off.x, off.y);
    sky.current.draw(ctx, w, h, t);
    drawBoard(ctx, w, h);

    // Treasure, bobbing gently.
    const sprite = treasureSprite(treasureKind(T.realmId), T);
    const bonusSprite = treasureSprite("stardust", T, true);
    for (const tr of st.treasures) {
      const px = bx + (tr.x + 0.5) * cell, py = by + (tr.y + 0.5) * cell;
      const pop = ease.outBack(clamp((t - tr.born) / 0.35, 0, 1));
      const bob = reduced ? 0 : Math.sin(t * 2.6 + tr.x) * cell * 0.05;
      if (tr.bonus) {
        const left = tr.expires - t;
        const blink = left < 2 && Math.sin(t * 18) > 0 ? 0.35 : 1;
        drawGlow(ctx, BB_THEME.gold, px, py, cell * 1.1 * pop, 0.45 * blink);
        drawTreasure(ctx, bonusSprite, px, py + bob, cell * 0.95 * pop, reduced ? 0 : t * 1.4, blink);
      } else {
        drawTreasure(ctx, sprite, px, py + bob, cell * 0.78 * pop);
      }
    }

    // The trail: built through the cell centres with the head and tail eased between cells.
    if (st.cells.length) drawTrail(ctx, f, t, reduced);

    j.draw(ctx, w, h);
    ctx.restore();

    api.progress(junior ? Math.max(st.eaten / tune.goal, 0) : k);
    if (!st.done && ((junior && st.eaten >= tune.goal && !st.treasures.some((tr) => tr.eatenAt >= 0)) || t >= tune.limit)) {
      st.done = true;
      const length = st.bestLength;
      if (junior) {
        j.doFlash(0.4, BB_THEME.goldHi);
        window.setTimeout(() => api.finish({
          effort: Math.min(1, st.eaten / tune.goal),
          title: "What a long trail!",
          line: `You collected ${st.eaten} treasures.`,
        }), 700);
      } else {
        api.finish({
          effort: Math.min(1, st.eaten / tune.goal),
          score: st.score,
          stars: st.score >= 500 ? 3 : st.score >= 200 ? 2 : 1,
          title: st.score >= 500 ? "Trail master!" : "Great steering!",
          line: `${st.eaten} treasures. Longest trail: ${length}.`,
        });
      }
    }
  }, { onResize: (w, h) => layout(w, h) });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const d = KEYS[e.key];
      if (!d) return;
      e.preventDefault();
      turn(d);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Swipe anywhere (several turns in one swipe are fine). Juniors can also tap the side to turn to.
  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const p = pointIn(e.currentTarget, e);
    s.current.swipe = { id: e.pointerId, x: p.x, y: p.y, turned: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const sw = s.current.swipe;
    if (!sw || sw.id !== e.pointerId) return;
    const p = pointIn(e.currentTarget, e);
    const dx = p.x - sw.x, dy = p.y - sw.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE) return;
    turn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? RIGHT : LEFT) : dy > 0 ? DOWN : UP);
    s.current.swipe = { ...sw, x: p.x, y: p.y, turned: true };
  };
  const onUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const st = s.current;
    const sw = st.swipe;
    st.swipe = null;
    if (!junior || !sw || sw.turned || sw.id !== e.pointerId || !st.cells.length) return;
    const p = pointIn(e.currentTarget, e);
    const head = st.cells[0]!;
    const hx = st.bx + (head.x + 0.5) * st.cell, hy = st.by + (head.y + 0.5) * st.cell;
    const d = st.queue[st.queue.length - 1] ?? st.dir;
    if (d.x) turn(p.y < hy ? UP : DOWN);
    else turn(p.x < hx ? LEFT : RIGHT);
  };

  useQaReadout(s);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 h-full w-full"
      style={{ touchAction: "none", cursor: "pointer" }}
      aria-label={junior ? "Glow Trail: swipe or tap to steer" : "Glow Trail: swipe or use the arrow keys to steer"}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={() => { s.current.swipe = null; }}
    />
  );
}
