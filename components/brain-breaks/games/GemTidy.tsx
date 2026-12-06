"use client";

import { useEffect, useRef, useState } from "react";
import GemIcon, { type GemCut } from "@/components/gems/GemIcon";
import type { GemRarity } from "@/lib/gems";
import { BB_THEME } from "../theme";
import { bbSfx } from "../sfx";
import { Juice } from "../canvas/juice";
import { useCanvasGame } from "../canvas/useCanvasGame";
import type { BreakApi } from "../types";

/**
 * Gem Tidy-Up (junior). Gems are scattered on the floor; drag each one into the
 * treasure chest (or just tap it and it hops in by itself). The chest opens as a
 * gem comes near and glows brighter as it fills. Slow, whole-arm dragging with a
 * tidy, finished feeling at the end. The gems are the game's own gem art.
 */
const GEMS: { rarity: GemRarity; cut: GemCut }[] = [
  { rarity: "epic", cut: "round" }, { rarity: "rare", cut: "pear" }, { rarity: "legendary", cut: "heart" }, { rarity: "uncommon", cut: "emerald" },
  { rarity: "epic", cut: "marquise" }, { rarity: "rare", cut: "hexagon" }, { rarity: "legendary", cut: "cushion" }, { rarity: "uncommon", cut: "trillion" },
];
const LIMIT_SEC = 60;
const GEM_SIZE = 92;

type Gem = { id: number; x: number; y: number; home: { x: number; y: number }; state: "floor" | "held" | "flying" | "in" };

export default function GemTidy({ api }: { api: BreakApi }) {
  const wrap = useRef<HTMLDivElement | null>(null);
  const els = useRef(new Map<number, HTMLDivElement>());
  const chestRef = useRef<HTMLDivElement | null>(null);
  const juice = useRef(new Juice());
  const [gems, setGems] = useState<Gem[]>([]);
  const gemsRef = useRef<Gem[]>([]);
  const [inCount, setInCount] = useState(0);
  const [lidOpen, setLidOpen] = useState(false);
  const [bump, setBump] = useState(0);
  const drag = useRef<{ id: number; dx: number; dy: number; sx: number; sy: number; moved: boolean } | null>(null);
  const start = useRef(0);
  // The gem art has blur filters that are slow to repaint on old iPads while gems move, so each gem
  // is drawn once (hidden), turned into a picture, and the picture is what moves.
  const artRef = useRef<HTMLDivElement | null>(null);
  const [sprites, setSprites] = useState<string[] | null>(null);
  useEffect(() => {
    const svgs = artRef.current ? [...artRef.current.querySelectorAll("svg")] : [];
    if (svgs.length !== GEMS.length) return;
    const urls = svgs.map((svg) => {
      const copy = svg.cloneNode(true) as SVGSVGElement;
      copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      return URL.createObjectURL(new Blob([copy.outerHTML], { type: "image/svg+xml" }));
    });
    setSprites(urls);
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, []);
  const done = useRef(false);

  const chestCentre = () => {
    const c = chestRef.current?.getBoundingClientRect(), w = wrap.current?.getBoundingClientRect();
    if (!c || !w) return { x: 0, y: 0, r: 100 };
    return { x: c.left - w.left + c.width / 2, y: c.top - w.top + c.height * 0.45, r: c.width * 0.5 };
  };

  // Scatter the gems over the left two-thirds of the floor, not touching each other.
  useEffect(() => {
    const box = wrap.current!.getBoundingClientRect();
    const placed: Gem[] = [];
    // Spread them out; if the screen is small, let them sit a little closer rather than drop any.
    for (let tries = 0; placed.length < GEMS.length; tries++) {
      const gap = GEM_SIZE * Math.max(0.6, 1.25 - Math.floor(tries / 200) * 0.15);
      const x = box.width * (0.1 + Math.random() * 0.52), y = box.height * (0.28 + Math.random() * 0.58);
      if (placed.every((g) => Math.hypot(g.x - x, g.y - y) > gap) || tries > 1200) placed.push({ id: placed.length, x, y, home: { x, y }, state: "floor" });
    }
    gemsRef.current = placed;
    setGems(placed);
    start.current = performance.now();
  }, []);

  const place = (g: Gem) => {
    const el = els.current.get(g.id);
    if (el) el.style.transform = `translate(${g.x - GEM_SIZE / 2}px, ${g.y - GEM_SIZE / 2}px) scale(${g.state === "held" ? 1.18 : 1})`;
  };

  const sendIn = (g: Gem) => {
    const c = chestCentre();
    g.state = "flying";
    const el = els.current.get(g.id);
    if (el) {
      el.style.transition = "transform 0.42s cubic-bezier(0.5, -0.4, 0.6, 1)";
      el.style.transform = `translate(${c.x - GEM_SIZE / 2}px, ${c.y - GEM_SIZE / 2}px) scale(0.4)`;
    }
    setLidOpen(true);
    bbSfx.whoosh();
    window.setTimeout(() => {
      g.state = "in";
      setGems([...gemsRef.current]);
      const n = gemsRef.current.filter((x) => x.state === "in").length;
      setInCount(n);
      setBump((b) => b + 1);
      bbSfx.catch(n + 1);
      juice.current.burst(c.x, c.y - 10, BB_THEME.gold, 26, 340, 18);
      juice.current.ring(c.x, c.y, BB_THEME.gold, c.r * 0.5, 240, 0.45, 4);
      juice.current.float(c.x, c.y - c.r * 1.2, `${n}`, BB_THEME.gold, 40);
      api.progress(n / GEMS.length);
      window.setTimeout(() => setLidOpen(false), 380);
      if (n >= GEMS.length) end(1);
    }, 420);
  };

  const end = (effort: number) => {
    if (done.current) return;
    done.current = true;
    const c = chestCentre();
    juice.current.burst(c.x, c.y, BB_THEME.gold, 60, 520, 22);
    juice.current.doFlash(0.4, BB_THEME.goldHi);
    window.setTimeout(() => api.finish({ effort, title: "All tidy!", line: effort >= 1 ? "Every gem is safe in the chest." : "The gems are safe in the chest." }), 900);
  };

  const fx = useCanvasGame(({ ctx, w, h, dt, density, reduced }) => {
    const j = juice.current;
    j.density = density;
    j.reduced = reduced;
    j.step(dt);
    j.draw(ctx, w, h);
    if (!done.current && start.current && performance.now() - start.current > LIMIT_SEC * 1000) {
      end(gemsRef.current.filter((g) => g.state === "in").length / GEMS.length);
    }
  }, { transparent: true });

  const local = (e: { clientX: number; clientY: number }) => {
    const r = wrap.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const onDown = (g: Gem, e: React.PointerEvent) => {
    if (g.state !== "floor" || drag.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = local(e);
    drag.current = { id: g.id, dx: g.x - p.x, dy: g.y - p.y, sx: p.x, sy: p.y, moved: false };
    g.state = "held";
    const el = els.current.get(g.id);
    if (el) el.style.transition = "transform 0.08s ease-out";
    place(g);
    bbSfx.pop();
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const g = gemsRef.current[d.id]!;
    const p = local(e);
    if (Math.hypot(p.x - d.sx, p.y - d.sy) > 8) d.moved = true;
    g.x = p.x + d.dx;
    g.y = p.y + d.dy;
    const el = els.current.get(g.id);
    if (el) el.style.transition = "none";
    place(g);
    const c = chestCentre();
    setLidOpen(Math.hypot(g.x - c.x, g.y - c.y) < c.r * 2.2);
    if (Math.random() < 0.3) juice.current.mote(g.x, g.y, api.theme.accentGlow, 12, 0.4);
  };
  const onUp = () => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    const g = gemsRef.current[d.id]!;
    const c = chestCentre();
    // A tap (no drag) sends it in by itself; a drop near the chest is pulled in.
    if (!d.moved || Math.hypot(g.x - c.x, g.y - c.y) < c.r * 1.7) sendIn(g);
    else {
      g.state = "floor";
      const el = els.current.get(g.id);
      if (el) el.style.transition = "transform 0.2s ease-out";
      place(g);
      setLidOpen(false);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== " " && e.key !== "Enter") return;
      e.preventDefault();
      const g = gemsRef.current.find((x) => x.state === "floor");
      if (g) sendIn(g);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // sendIn reads only refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fill = inCount / GEMS.length;
  return (
    <div ref={wrap} className="absolute inset-0" style={{ touchAction: "none" }} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
      {/* Floor light */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[55%]" style={{ background: "radial-gradient(70% 80% at 50% 100%, rgb(var(--bb-accent-rgb) / 0.35), transparent 70%)" }} />
      <div className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(40% 50% at 82% 62%, rgb(255 215 106 / 0.12), transparent 70%)" }} />

      {/* The chest */}
      <div ref={chestRef} className="pointer-events-none absolute" style={{ right: "7%", top: "40%", width: "min(26vw, 300px)" }}>
        <div key={bump} style={{ animation: bump ? "bbChestBump 0.35s cubic-bezier(0.2,1.6,0.4,1)" : undefined }}>
          <TreasureChest open={lidOpen} glow={fill} />
        </div>
        <div className="mt-3 flex justify-center gap-1.5">
          {GEMS.map((_, i) => <span key={i} className="h-3 w-3 rounded-full" style={{ background: i < inCount ? BB_THEME.gold : "rgb(255 255 255 / 0.18)", boxShadow: i < inCount ? `0 0 8px ${BB_THEME.gold}` : undefined }} />)}
        </div>
      </div>

      {gems.map((g) => g.state !== "in" && (
        <div
          key={g.id}
          ref={(el) => { if (el) els.current.set(g.id, el); else els.current.delete(g.id); }}
          className="absolute left-0 top-0 cursor-grab"
          style={{ width: GEM_SIZE, height: GEM_SIZE, transform: `translate(${g.home.x - GEM_SIZE / 2}px, ${g.home.y - GEM_SIZE / 2}px)`, touchAction: "none", willChange: "transform" }}
          onPointerDown={(e) => onDown(g, e)}
          role="button"
          aria-label="Gem: drag it to the chest, or tap it"
        >
          <span className="pointer-events-none absolute inset-x-3 -bottom-2 h-4 rounded-[50%] bg-black/40 blur-[3px]" aria-hidden />
          <div style={{ animation: `bbGemBob 2.4s ease-in-out ${g.id * 0.3}s infinite`, willChange: "transform" }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- a picture made in the browser (blob URL), not a file to optimise */}
            {sprites ? <img src={sprites[g.id]} alt="" width={GEM_SIZE} height={GEM_SIZE} draggable={false} className="pointer-events-none select-none" /> : <div style={{ width: GEM_SIZE, height: GEM_SIZE }} />}
          </div>
        </div>
      ))}

      <canvas ref={fx} className="pointer-events-none absolute inset-0 h-full w-full" />
      {!sprites && (
        <div ref={artRef} className="pointer-events-none absolute -left-[9999px] top-0" aria-hidden>
          {GEMS.map((gem, i) => <GemIcon key={i} rarity={gem.rarity} cut={gem.cut} size={GEM_SIZE} />)}
        </div>
      )}
      <style>{`
        @keyframes bbGemBob { 0%, 100% { transform: translateY(0) rotate(-3deg); } 50% { transform: translateY(-8px) rotate(3deg); } }
        @keyframes bbChestBump { 0% { transform: scale(1.12, 0.9); } 100% { transform: none; } }
        @media (prefers-reduced-motion: reduce) { [style*="bbGemBob"] { animation: none !important; } }
      `}</style>
    </div>
  );
}

/** A rich wooden chest with gold bands; the lid swings open and light spills out as it fills. */
function TreasureChest({ open, glow }: { open: boolean; glow: number }) {
  return (
    <svg viewBox="0 0 300 250" className="w-full overflow-visible">
      <defs>
        <linearGradient id="gt-wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#9a5a26" /><stop offset="1" stopColor="#5e3010" /></linearGradient>
        <linearGradient id="gt-lid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#b26b2e" /><stop offset="1" stopColor="#7a3f14" /></linearGradient>
        <linearGradient id="gt-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff3c4" /><stop offset="0.5" stopColor="#ffd76a" /><stop offset="1" stopColor="#d08a0b" /></linearGradient>
        <radialGradient id="gt-light"><stop offset="0" stopColor="#fff6d8" /><stop offset="0.4" stopColor="#ffd76a" stopOpacity="0.8" /><stop offset="1" stopColor="#ffd76a" stopOpacity="0" /></radialGradient>
      </defs>
      <ellipse cx="150" cy="238" rx="130" ry="12" fill="rgb(0 0 0 / 0.4)" />
      {/* Light from inside */}
      <ellipse cx="150" cy="110" rx={110 + glow * 60} ry={60 + glow * 50} fill="url(#gt-light)" opacity={(open ? 0.9 : 0.25) * (0.4 + glow * 0.6)} />
      {/* Body */}
      <rect x="30" y="110" width="240" height="122" rx="14" fill="url(#gt-wood)" stroke="#3a1a06" strokeWidth="4" />
      {[150, 185, 215].map((y) => <path key={y} d={`M34 ${y} H266`} stroke="#4a2408" strokeWidth="2" opacity="0.5" />)}
      <rect x="30" y="110" width="240" height="16" fill="url(#gt-gold)" />
      <rect x="58" y="110" width="20" height="122" fill="url(#gt-gold)" />
      <rect x="222" y="110" width="20" height="122" fill="url(#gt-gold)" />
      <rect x="132" y="120" width="36" height="44" rx="7" fill="url(#gt-gold)" stroke="#8a5a00" strokeWidth="2" />
      <circle cx="150" cy="138" r="6" fill="#4a2408" /><rect x="147" y="140" width="6" height="14" rx="2" fill="#4a2408" />
      {/* Lid (hinged at the back edge) */}
      <g style={{ transform: open ? "rotate(-28deg)" : "none", transformOrigin: "270px 112px", transition: "transform 0.25s cubic-bezier(0.3,1.6,0.5,1)" }}>
        <path d="M30 112 V78 Q30 26 150 26 Q270 26 270 78 V112 Z" fill="url(#gt-lid)" stroke="#3a1a06" strokeWidth="4" />
        <path d="M58 112 V56 Q60 38 78 34 V112 Z M222 34 Q240 38 242 56 V112 H222 Z" fill="url(#gt-gold)" />
        <path d="M30 104 H270 V112 H30 Z" fill="url(#gt-gold)" />
        <path d="M70 60 Q150 40 230 60" stroke="rgb(255 255 255 / 0.18)" strokeWidth="6" fill="none" strokeLinecap="round" />
      </g>
    </svg>
  );
}
