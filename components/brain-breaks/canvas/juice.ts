/**
 * Game feel for the canvas brain breaks: particles, screen shake, hit-stop,
 * floating words and flashes. Everything is drawn from small cached glow
 * sprites with additive blending, which stays cheap on 2018 iPads.
 */
import { BB_THEME } from "../theme";

type Particle = { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; colour: string; drag: number; gravity: number };
type Floater = { x: number; y: number; text: string; colour: string; life: number; max: number; size: number };
type Ring = { x: number; y: number; r: number; grow: number; life: number; max: number; colour: string; width: number };

const spriteCache = new Map<string, HTMLCanvasElement>();

/** A soft round glow in `colour`, 64 px, made once and reused (drawn with "lighter" for light). */
export function glowSprite(colour: string): HTMLCanvasElement {
  let sprite = spriteCache.get(colour);
  if (sprite) return sprite;
  sprite = document.createElement("canvas");
  sprite.width = sprite.height = 64;
  const g = sprite.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.18, colour);
  grad.addColorStop(0.5, withAlpha(colour, 0.35));
  grad.addColorStop(1, withAlpha(colour, 0));
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  spriteCache.set(colour, sprite);
  return sprite;
}

/** `#rrggbb` with an alpha, as rgba(). */
export function withAlpha(hex: string, alpha: number): string {
  const n = Number.parseInt(hex.replace("#", ""), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

export function drawGlow(ctx: CanvasRenderingContext2D, colour: string, x: number, y: number, radius: number, alpha = 1) {
  if (radius <= 0 || alpha <= 0) return;
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(glowSprite(colour), x - radius, y - radius, radius * 2, radius * 2);
  ctx.globalAlpha = 1;
}

export class Juice {
  particles: Particle[] = [];
  floaters: Floater[] = [];
  rings: Ring[] = [];
  private shakeAmount = 0;
  private stopFor = 0;
  flash = 0;
  flashColour: string = BB_THEME.light;
  /** 1 on good devices; lower when the frame rate steps down. */
  density = 1;
  reduced = false;

  /** Burst of light sparks. */
  burst(x: number, y: number, colour: string, count: number, speed = 260, size = 14) {
    const n = Math.max(2, Math.round(count * this.density * (this.reduced ? 0.5 : 1)));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.35 + Math.random() * 0.75);
      const max = 0.45 + Math.random() * 0.45;
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: max, max, size: size * (0.5 + Math.random() * 0.7), colour, drag: 3.2, gravity: 160 });
    }
    if (this.particles.length > 420) this.particles.splice(0, this.particles.length - 420);
  }

  /** A trail mote that hangs and fades. */
  mote(x: number, y: number, colour: string, size = 10, life = 0.4) {
    if (Math.random() > this.density) return;
    this.particles.push({ x, y, vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30, life, max: life, size, colour, drag: 2, gravity: 0 });
  }

  ring(x: number, y: number, colour: string, r = 10, grow = 260, life = 0.45, width = 4) {
    this.rings.push({ x, y, r, grow, life, max: life, colour, width });
  }

  float(x: number, y: number, text: string, colour: string = BB_THEME.gold, size = 30) {
    this.floaters.push({ x, y, text, colour, life: 0.9, max: 0.9, size });
  }

  shake(amount: number) {
    if (this.reduced) return;
    this.shakeAmount = Math.min(18, Math.max(this.shakeAmount, amount));
  }

  /** Hold the game still for a beat so a big hit lands (hit-stop). */
  hitStop(seconds: number) {
    if (this.reduced) return;
    this.stopFor = Math.max(this.stopFor, seconds);
  }

  doFlash(amount: number, colour: string = BB_THEME.light) {
    this.flash = Math.max(this.flash, this.reduced ? amount * 0.4 : amount);
    this.flashColour = colour;
  }

  /** Advance the effects; returns the game's own time step (0 during hit-stop). */
  step(dt: number): number {
    for (const p of this.particles) {
      p.life -= dt;
      const k = Math.exp(-p.drag * dt);
      p.vx *= k;
      p.vy = p.vy * k + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const f of this.floaters) { f.life -= dt; f.y -= 46 * dt; }
    this.floaters = this.floaters.filter((f) => f.life > 0);
    for (const r of this.rings) { r.life -= dt; r.r += r.grow * dt; }
    this.rings = this.rings.filter((r) => r.life > 0);
    this.shakeAmount *= Math.exp(-dt * 12);
    this.flash *= Math.exp(-dt * 7);
    if (this.stopFor > 0) {
      this.stopFor -= dt;
      return 0;
    }
    return dt;
  }

  /** The camera offset for this frame. */
  offset(): { x: number; y: number } {
    if (this.shakeAmount < 0.3) return { x: 0, y: 0 };
    return { x: (Math.random() - 0.5) * 2 * this.shakeAmount, y: (Math.random() - 0.5) * 2 * this.shakeAmount };
  }

  draw(ctx: CanvasRenderingContext2D, w: number, h: number) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const p of this.particles) drawGlow(ctx, p.colour, p.x, p.y, p.size * (0.4 + 0.6 * (p.life / p.max)), p.life / p.max);
    ctx.globalCompositeOperation = "source-over";
    for (const r of this.rings) {
      ctx.globalAlpha = Math.max(0, r.life / r.max);
      ctx.strokeStyle = r.colour;
      ctx.lineWidth = r.width;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const f of this.floaters) {
      const k = f.life / f.max;
      const pop = k > 0.8 ? 1 + (k - 0.8) * 2.5 : 1;
      ctx.globalAlpha = Math.min(1, k * 1.6);
      ctx.font = `900 ${Math.round(f.size * pop)}px Montserrat, system-ui, sans-serif`;
      ctx.lineWidth = 5;
      ctx.strokeStyle = BB_THEME.outline;
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.colour;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    if (this.flash > 0.01) {
      ctx.globalAlpha = Math.min(0.6, this.flash);
      ctx.fillStyle = this.flashColour;
      ctx.fillRect(-20, -20, w + 40, h + 40);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
}
