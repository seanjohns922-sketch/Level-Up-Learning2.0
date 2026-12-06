/**
 * The realm's own treasure for the canvas games: crystals, gems or stardust,
 * tinted with the realm's colour (stardust is always gold). Each kind is painted
 * once into a small sprite and reused, so drawing dozens a frame stays cheap.
 */
import { BB_THEME, type BreakTheme } from "../theme";
import { withAlpha } from "./juice";

export type TreasureKind = "crystal" | "gem" | "stardust";

const KIND_BY_REALM: Record<string, TreasureKind> = {
  number: "crystal", pattern: "crystal", measurement: "gem", statistics: "gem", space: "stardust", chance: "stardust",
};

/** What a realm's treasure is (outside a realm: crystals). */
export function treasureKind(realmId: string | null): TreasureKind {
  return (realmId && KIND_BY_REALM[realmId]) || "crystal";
}

const SPRITE = 128;
const cache = new Map<string, HTMLCanvasElement>();

/** A treasure sprite (128 px square, centred, with its own soft glow). `gold` paints it in gold for bonus pickups. */
export function treasureSprite(kind: TreasureKind, theme: BreakTheme, gold = false): HTMLCanvasElement {
  const key = `${kind}:${gold ? "gold" : theme.accent}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SPRITE;
  const g = canvas.getContext("2d")!;
  const c = SPRITE / 2;
  const hi = gold ? BB_THEME.goldHi : theme.accentGlow;
  const mid = gold ? BB_THEME.gold : theme.accentHi;
  const lo = gold ? BB_THEME.goldLo : theme.accent;
  const deep = gold ? "#8a4a00" : theme.accentLo;

  // A soft halo so the treasure reads on the dark night.
  const halo = g.createRadialGradient(c, c, 0, c, c, c);
  halo.addColorStop(0, withAlpha(hi, 0.55));
  halo.addColorStop(0.45, withAlpha(mid, 0.18));
  halo.addColorStop(1, withAlpha(mid, 0));
  g.fillStyle = halo;
  g.fillRect(0, 0, SPRITE, SPRITE);

  const facet = (points: number[][], fill: string) => {
    g.beginPath();
    points.forEach(([x, y], i) => (i ? g.lineTo(c + x!, c + y!) : g.moveTo(c + x!, c + y!)));
    g.closePath();
    g.fillStyle = fill;
    g.fill();
  };
  g.lineJoin = "round";

  if (kind === "crystal") {
    // A tall six-sided crystal: light left faces, darker right faces, a bright edge.
    const w = 20, top = -40, sh = -20, sl = 22, bottom = 40;
    facet([[0, top], [-w, sh], [0, sh + 6]], hi);
    facet([[0, top], [w, sh], [0, sh + 6]], mid);
    facet([[-w, sh], [0, sh + 6], [0, sl + 6], [-w, sl]], mid);
    facet([[w, sh], [0, sh + 6], [0, sl + 6], [w, sl]], lo);
    facet([[-w, sl], [0, sl + 6], [0, bottom]], lo);
    facet([[w, sl], [0, sl + 6], [0, bottom]], deep);
    g.strokeStyle = "rgba(255,255,255,0.75)";
    g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(c, c + top); g.lineTo(c - w, c + sh); g.lineTo(c - w, c + sl); g.lineTo(c, c + bottom); g.lineTo(c + w, c + sl); g.lineTo(c + w, c + sh); g.closePath(); g.stroke();
    g.fillStyle = "rgba(255,255,255,0.8)";
    g.fillRect(c - w + 5, c + sh + 4, 4, 22);
  } else if (kind === "gem") {
    // A cut gem seen from the front: a table, crown facets and a pointed pavilion.
    const tw = 18, cw = 36, ty = -24, gy = -8, by = 36;
    facet([[-tw, ty], [tw, ty], [cw, gy], [-cw, gy]], mid);
    facet([[-tw, ty], [-cw, gy], [-12, gy]], hi);
    facet([[tw, ty], [cw, gy], [12, gy]], lo);
    facet([[-tw, ty], [tw, ty], [0, gy]], hi);
    facet([[-cw, gy], [-12, gy], [0, by]], lo);
    facet([[-12, gy], [12, gy], [0, by]], mid);
    facet([[12, gy], [cw, gy], [0, by]], deep);
    g.strokeStyle = "rgba(255,255,255,0.7)";
    g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(c - tw, c + ty); g.lineTo(c + tw, c + ty); g.lineTo(c + cw, c + gy); g.lineTo(c, c + by); g.lineTo(c - cw, c + gy); g.closePath(); g.stroke();
    g.fillStyle = "rgba(255,255,255,0.85)";
    g.beginPath(); g.ellipse(c - 8, c + ty + 7, 7, 3, -0.3, 0, Math.PI * 2); g.fill();
  } else {
    // Stardust: a four-point star with a hot white core (always gold, the colour of stars).
    const star = (r: number, inner: number, fill: string) => {
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 - Math.PI / 2, rr = i % 2 ? inner : r;
        const x = c + Math.cos(a) * rr, y = c + Math.sin(a) * rr;
        if (i) g.lineTo(x, y); else g.moveTo(x, y);
      }
      g.closePath();
      g.fillStyle = fill;
      g.fill();
    };
    star(44, 11, gold ? BB_THEME.gold : "#ffd76a");
    star(30, 8, BB_THEME.goldHi);
    const core = g.createRadialGradient(c, c, 0, c, c, 14);
    core.addColorStop(0, "#ffffff");
    core.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = core;
    g.fillRect(c - 14, c - 14, 28, 28);
  }
  cache.set(key, canvas);
  return canvas;
}

/** Draw a treasure centred at x, y, `size` px across its body (the halo spills a little past it). */
export function drawTreasure(ctx: CanvasRenderingContext2D, sprite: HTMLCanvasElement, x: number, y: number, size: number, angle = 0, alpha = 1) {
  const s = size * 1.45;
  ctx.globalAlpha = alpha;
  if (angle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.drawImage(sprite, -s / 2, -s / 2, s, s);
    ctx.restore();
  } else {
    ctx.drawImage(sprite, x - s / 2, y - s / 2, s, s);
  }
  ctx.globalAlpha = 1;
}
