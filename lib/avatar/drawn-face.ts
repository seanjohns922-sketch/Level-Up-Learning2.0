import * as THREE from "three";
import type { FaceType } from "@/components/avatar/StudentAvatar";

/**
 * Flat drawn explorer faces. Each face is painted on a transparent square canvas that the 3D head
 * wears as a decal, so a new face is only a new drawing. Coordinates are in a 512-unit square: the
 * eyes sit on y=222 and the mouth around y=300-350. Brows take the explorer's hair colour.
 */

const INK = "#1c1a24";
const L = 178, R = 334, EY = 222;
type Ctx = CanvasRenderingContext2D;

function eye(ctx: Ctx, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.ellipse(x - w * 0.3, y - h * 0.38, w * 0.36, h * 0.24, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + w * 0.32, y + h * 0.3, w * 0.16, 0, Math.PI * 2); ctx.fill();
}
const eyes = (ctx: Ctx, w = 24, h = 36, dy = 0) => { eye(ctx, L, EY + dy, w, h); eye(ctx, R, EY + dy, w, h); };

function line(ctx: Ctx, width: number, draw: () => void, colour = INK) {
  ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.beginPath(); draw(); ctx.stroke();
}
const arc = (ctx: Ctx, x: number, y: number, r: number, from: number, to: number, width = 14) =>
  line(ctx, width, () => ctx.arc(x, y, r, from * Math.PI, to * Math.PI));
/** A smile or frown through three points. */
const curve = (ctx: Ctx, x1: number, y1: number, cx: number, cy: number, x2: number, y2: number, width = 14) =>
  line(ctx, width, () => { ctx.moveTo(x1, y1); ctx.quadraticCurveTo(cx, cy, x2, y2); });

function brow(ctx: Ctx, x: number, y: number, tilt: number, colour: string) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(tilt);
  line(ctx, 15, () => { ctx.moveTo(-34, 4); ctx.quadraticCurveTo(0, -8, 34, 4); }, colour);
  ctx.restore();
}
const brows = (ctx: Ctx, colour: string, y = 158, tilt = 0.08) => { brow(ctx, L, y, -tilt, colour); brow(ctx, R, y, tilt, colour); };

function blush(ctx: Ctx, alpha = 0.35) {
  ctx.fillStyle = `rgba(255,120,130,${alpha})`;
  for (const x of [118, 394]) { ctx.beginPath(); ctx.ellipse(x, 318, 46, 26, 0, 0, Math.PI * 2); ctx.fill(); }
}
function freckles(ctx: Ctx) {
  ctx.fillStyle = "rgba(150,80,50,0.55)";
  for (const [x, y] of [[110, 290], [132, 304], [104, 312], [126, 326], [380, 290], [402, 304], [386, 316], [408, 326]]) {
    ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill();
  }
}
/** An open D-shaped mouth with top teeth and a tongue. */
function openMouth(ctx: Ctx, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = "#3a1220";
  ctx.beginPath(); ctx.moveTo(x - w, y); ctx.quadraticCurveTo(x, y + h * 2, x + w, y); ctx.closePath(); ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = "#ffffff"; ctx.fillRect(x - w, y - 4, w * 2, h * 0.42);
  ctx.fillStyle = "#e86a7d"; ctx.beginPath(); ctx.ellipse(x, y + h * 1.15, w * 0.5, h * 0.4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
function star(ctx: Ctx, x: number, y: number, r: number) {
  ctx.fillStyle = "#f5b301"; ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, k = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
  }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(x - r * 0.25, y - r * 0.2, r * 0.16, 0, Math.PI * 2); ctx.fill();
}
function heart(ctx: Ctx, x: number, y: number, s: number) {
  ctx.fillStyle = "#e5385a"; ctx.beginPath();
  ctx.moveTo(x, y + s * 0.9);
  ctx.bezierCurveTo(x - s * 1.4, y - s * 0.1, x - s * 0.7, y - s * 1.1, x, y - s * 0.35);
  ctx.bezierCurveTo(x + s * 0.7, y - s * 1.1, x + s * 1.4, y - s * 0.1, x, y + s * 0.9);
  ctx.fill();
  ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.ellipse(x - s * 0.45, y - s * 0.35, s * 0.18, s * 0.12, -0.5, 0, Math.PI * 2); ctx.fill();
}
function lashes(ctx: Ctx, dy = 0) {
  for (const [x, s] of [[L, -1], [R, 1]] as const) {
    line(ctx, 8, () => { ctx.moveTo(x + s * 30, EY - 36 + dy); ctx.lineTo(x + s * 46, EY - 50 + dy); });
    line(ctx, 8, () => { ctx.moveTo(x + s * 36, EY - 22 + dy); ctx.lineTo(x + s * 54, EY - 30 + dy); });
  }
}

const FACES: Record<FaceType, (ctx: Ctx, brow: string) => void> = {
  smile: ctx => { eyes(ctx); arc(ctx, 256, 280, 74, 0.2, 0.8); },
  bigSmile: (ctx, b) => { brows(ctx, b); eyes(ctx, 24, 34); openMouth(ctx, 256, 318, 82, 44); },
  happy: ctx => {
    arc(ctx, L, EY + 16, 28, 1.15, 1.85); arc(ctx, R, EY + 16, 28, 1.15, 1.85);
    openMouth(ctx, 256, 312, 56, 36); blush(ctx, 0.45);
  },
  determined: (ctx, b) => {
    brow(ctx, L, 168, 0.32, b); brow(ctx, R, 168, -0.32, b);
    eyes(ctx, 22, 28, 6); curve(ctx, 206, 334, 262, 352, 312, 322);
  },
  freckles: ctx => { eyes(ctx); openMouth(ctx, 256, 316, 62, 34); freckles(ctx); },
  rosy: ctx => { eyes(ctx, 26, 36); arc(ctx, 256, 286, 56, 0.22, 0.78); blush(ctx, 0.5); },
  wink: (ctx, b) => {
    brow(ctx, L, 160, -0.05, b); brow(ctx, R, 150, 0.12, b);
    eye(ctx, L, EY, 24, 36); arc(ctx, R, EY - 6, 30, 0.15, 0.85);
    arc(ctx, 262, 282, 70, 0.18, 0.72); blush(ctx, 0.3);
  },
  calm: (ctx, b) => {
    brows(ctx, b, 166, 0.04);
    arc(ctx, L, EY - 4, 26, 0.12, 0.88, 12); arc(ctx, R, EY - 4, 26, 0.12, 0.88, 12);
    arc(ctx, 256, 292, 44, 0.25, 0.75, 12);
  },
  confident: (ctx, b) => {
    brow(ctx, L, 166, 0.1, b); brow(ctx, R, 160, -0.04, b);
    ctx.fillStyle = INK;
    for (const x of [L, R]) {
      ctx.beginPath(); ctx.ellipse(x, EY + 4, 24, 22, 0, Math.PI, Math.PI * 2);
      ctx.lineTo(x + 24, EY + 14); ctx.lineTo(x - 24, EY + 14); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = "#ffffff";
    for (const x of [L, R]) { ctx.beginPath(); ctx.arc(x - 8, EY - 4, 6, 0, Math.PI * 2); ctx.fill(); }
    curve(ctx, 214, 330, 270, 350, 312, 312);
  },
  cute: ctx => { eyes(ctx, 34, 44); lashes(ctx); arc(ctx, 256, 300, 34, 0.2, 0.8, 12); blush(ctx, 0.45); },
  surprised: (ctx, b) => {
    brows(ctx, b, 140, 0.05); eyes(ctx, 26, 40);
    ctx.fillStyle = "#3a1220"; ctx.beginPath(); ctx.ellipse(256, 330, 26, 32, 0, 0, Math.PI * 2); ctx.fill();
  },
  cheeky: ctx => {
    eye(ctx, L, EY, 24, 36); arc(ctx, R, EY + 14, 28, 1.15, 1.85);
    ctx.fillStyle = "#e86a7d"; ctx.beginPath(); ctx.ellipse(276, 330, 26, 30, 0, 0, Math.PI); ctx.fill();
    line(ctx, 6, () => { ctx.moveTo(276, 334); ctx.lineTo(276, 352); }, "#c4475c");
    curve(ctx, 200, 316, 256, 344, 318, 312);
  },
  sleepy: ctx => {
    arc(ctx, L, EY - 2, 26, 0.1, 0.9, 12); arc(ctx, R, EY - 2, 26, 0.1, 0.9, 12);
    ctx.fillStyle = "#3a1220"; ctx.beginPath(); ctx.ellipse(256, 326, 16, 20, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#7aa7ff";
    ctx.font = "bold 46px system-ui, sans-serif"; ctx.fillText("z", 392, 150);
    ctx.font = "bold 32px system-ui, sans-serif"; ctx.fillText("z", 428, 116);
  },
  starry: ctx => { star(ctx, L, EY, 40); star(ctx, R, EY, 40); openMouth(ctx, 256, 312, 60, 38); },
  braces: (ctx, b) => {
    brows(ctx, b); eyes(ctx);
    openMouth(ctx, 256, 316, 74, 40);
    line(ctx, 5, () => { ctx.moveTo(190, 322); ctx.lineTo(322, 322); }, "#9aa6b8");
    ctx.fillStyle = "#c3ccd8";
    for (const x of [206, 234, 262, 290, 312]) ctx.fillRect(x - 5, 316, 10, 10);
  },
  laugh: ctx => {
    line(ctx, 13, () => { ctx.moveTo(L - 26, EY - 20); ctx.lineTo(L + 20, EY); ctx.lineTo(L - 26, EY + 20); });
    line(ctx, 13, () => { ctx.moveTo(R + 26, EY - 20); ctx.lineTo(R - 20, EY); ctx.lineTo(R + 26, EY + 20); });
    openMouth(ctx, 256, 300, 88, 52); blush(ctx, 0.4);
  },
  shy: ctx => {
    eye(ctx, L + 8, EY + 8, 22, 32); eye(ctx, R + 8, EY + 8, 22, 32);
    arc(ctx, 266, 300, 28, 0.22, 0.78, 11); blush(ctx, 0.6);
  },
  focused: (ctx, b) => {
    brow(ctx, L, 172, 0.2, b); brow(ctx, R, 172, -0.2, b);
    eyes(ctx, 22, 30, 6);
    line(ctx, 13, () => { ctx.moveTo(222, 330); ctx.lineTo(290, 330); });
  },
  hearts: ctx => { heart(ctx, L, EY, 38); heart(ctx, R, EY, 38); arc(ctx, 256, 282, 64, 0.2, 0.8); blush(ctx, 0.4); },
  kind: (ctx, b) => {
    brows(ctx, b, 162, 0.12); eyes(ctx, 24, 32); lashes(ctx, 4);
    arc(ctx, 256, 288, 54, 0.2, 0.8, 12);
  },
  gappy: (ctx, b) => {
    brows(ctx, b); eyes(ctx);
    openMouth(ctx, 256, 318, 78, 42);
    ctx.fillStyle = "#3a1220"; ctx.fillRect(250, 314, 14, 18);
  },
};

/** Every face, in the order the outfit page shows them. */
export const DRAWN_FACES = Object.keys(FACES) as FaceType[];

/** Paints a face onto a fresh transparent canvas, `size` pixels square. */
export function paintFace(face: FaceType, browColour: string, size = 512) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(size / 512, size / 512);
  // Draw a little larger than the 512 frame around the eye line, so the face fills the front of the head.
  ctx.translate(256, EY); ctx.scale(1.3, 1.3); ctx.translate(-256, -EY);
  (FACES[face] ?? FACES.smile)(ctx, browColour);
  return canvas;
}

type Shared = { texture: THREE.CanvasTexture; users: number };
const textures = new Map<string, Shared>();

/**
 * A face texture shared by every explorer wearing the same face and brow colour. Call `release`
 * when the head goes; the texture is freed once nobody wears it. World heads use 512px, which keeps
 * a crowd of townsfolk light on old iPads; close-ups (the outfit page, portraits) ask for 1024px.
 */
export function acquireFaceTexture(face: FaceType, browColour: string, size: 512 | 1024 = 512) {
  const key = `${face}|${browColour}|${size}`;
  let shared = textures.get(key);
  if (!shared) {
    const texture = new THREE.CanvasTexture(paintFace(face, browColour, size));
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    textures.set(key, shared = { texture, users: 0 });
  }
  shared.users++;
  const entry = shared;
  let released = false;
  return {
    texture: entry.texture,
    release: () => {
      if (released) return;
      released = true;
      if (--entry.users > 0) return;
      entry.texture.dispose();
      textures.delete(key);
    },
  };
}
