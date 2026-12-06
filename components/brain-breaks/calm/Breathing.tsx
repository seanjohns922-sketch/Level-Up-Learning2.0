"use client";

import { useEffect, useRef, useState } from "react";
import type { BreakId } from "@/lib/brain-breaks/catalogue";
import { BB_THEME } from "../theme";
import { bbSfx } from "../sfx";
import type { BreakApi } from "../types";

/**
 * The calm breaks. No tapping needed: just breathe along with the picture and the voice.
 *  - Balloon Breathing (junior): five breaths. The balloon grows as you breathe in
 *    (4 s) and shrinks as you breathe out slowly (5 s).
 *  - Box Breathing (senior): four boxes of 4 in, 4 hold, 4 out, 4 hold, with a light
 *    travelling round the square and a count inside it.
 * Everything moves with transforms only; the reduced-motion setting keeps it gentle.
 */
type Part = { label: string; say: string; seconds: number; kind: "in" | "hold" | "out" };
const BALLOON: Part[] = [
  { label: "Breathe in", say: "Breathe in", seconds: 4, kind: "in" },
  { label: "Breathe out", say: "And slowly out", seconds: 5, kind: "out" },
];
const BOX: Part[] = [
  { label: "Breathe in", say: "Breathe in", seconds: 4, kind: "in" },
  { label: "Hold", say: "Hold", seconds: 4, kind: "hold" },
  { label: "Breathe out", say: "Breathe out", seconds: 4, kind: "out" },
  { label: "Hold", say: "Hold", seconds: 4, kind: "hold" },
];

export default function Breathing({ api, id }: { api: BreakApi; id: BreakId }) {
  const box = id === "box-breathing";
  const parts = box ? BOX : BALLOON;
  const rounds = box ? 4 : 5;
  const cycle = parts.reduce((n, p) => n + p.seconds, 0);
  const total = cycle * rounds;

  const [step, setStep] = useState({ round: 0, part: 0, left: parts[0]!.seconds });
  const shape = useRef<HTMLDivElement | null>(null);
  const dot = useRef<HTMLDivElement | null>(null);
  const done = useRef(false);

  useEffect(() => {
    const start = performance.now();
    let raf = 0, lastKey = "";
    const loop = (now: number) => {
      // The first frame can be stamped a moment before the effect ran, so never let the clock go below zero.
      const t = Math.max(0, (now - start) / 1000);
      if (t >= total) {
        if (!done.current) {
          done.current = true;
          api.progress(1);
          api.finish({ effort: 1, title: box ? "Calm and focused." : "Calm and ready!", line: box ? "Four slow boxes. Your brain is ready to go." : "Five big breaths. Well done." });
        }
        return;
      }
      const round = Math.floor(t / cycle);
      let within = t - round * cycle, part = 0;
      while (within >= parts[part]!.seconds) { within -= parts[part]!.seconds; part += 1; }
      const p = parts[part]!;
      const k = within / p.seconds;
      const key = `${round}:${part}`;
      if (key !== lastKey) {
        lastKey = key;
        api.say(p.say);
        if (p.kind !== "hold") bbSfx.breath(p.kind, p.seconds);
      }
      setStep((s) => (s.round === round && s.part === part && s.left === Math.ceil(p.seconds - within) ? s : { round, part, left: Math.ceil(p.seconds - within) }));
      api.progress(t / total);
      // Size: grows on "in", stays on "hold", shrinks on "out" (eased like a real breath).
      const eased = 0.5 - Math.cos(Math.PI * k) / 2;
      let size = 0;
      if (box) {
        const before = parts.slice(0, part).map((x) => x.kind);
        const full = p.kind === "in" ? eased : p.kind === "out" ? 1 - eased : before.includes("out") ? 0 : 1;
        size = full;
        // The light goes up the left side, across the top, down the right, back along the bottom.
        if (dot.current) {
          const side = part, u = k;
          const pos = side === 0 ? [0, 1 - u] : side === 1 ? [u, 0] : side === 2 ? [1, u] : [1 - u, 1];
          dot.current.style.transform = `translate(${pos[0]! * 100}%, ${pos[1]! * 100}%)`;
        }
      } else {
        size = p.kind === "in" ? eased : 1 - eased;
      }
      if (shape.current) shape.current.style.transform = box ? `scale(${0.55 + size * 0.45})` : `scale(${0.5 + size * 0.5})`;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // The breathing plan is fixed for this break.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const part = parts[step.part]!;
  return (
    <div className="absolute inset-0 overflow-hidden">
      <div className="pointer-events-none absolute inset-0" style={{ background: `radial-gradient(60% 60% at 50% 55%, ${box ? "rgb(var(--bb-accent-rgb) / 0.14)" : "rgb(var(--bb-accent-rgb) / 0.16)"}, transparent 70%)` }} />
      <Motes />
      <div className="absolute inset-x-0 top-[86px] text-center">
        <div key={`${step.round}:${step.part}`} className="text-[44px] font-black text-white sm:text-[56px]" style={{ animation: "bbWordIn 0.6s ease-out both", textShadow: "0 3px 0 rgb(0 0 0 / 0.9)" }}>{part.label}</div>
        <div className="mt-1 text-lg font-bold text-[var(--bb-ink-dim)]">{box ? `Box ${step.round + 1} of ${rounds}` : `Breath ${step.round + 1} of ${rounds}`}</div>
      </div>

      <div className="absolute left-1/2 top-[56%] -translate-x-1/2 -translate-y-1/2">
        {box ? (
          <div className="relative h-[min(44vh,300px)] w-[min(44vh,300px)]">
            <div className="absolute inset-0 rounded-[28px] border-[5px]" style={{ borderColor: "rgb(var(--bb-accent-rgb) / 0.6)", boxShadow: "0 0 40px rgb(var(--bb-accent-rgb) / 0.25), inset 0 0 40px rgb(var(--bb-accent-rgb) / 0.12)" }} />
            <div ref={shape} className="absolute inset-[14%] grid place-items-center rounded-[22px]" style={{ background: "radial-gradient(circle, rgb(var(--bb-accent-rgb) / 0.5), rgb(var(--bb-accent-rgb) / 0.12) 70%)", transform: "scale(0.55)", willChange: "transform" }}>
              <span className="text-[64px] font-black tabular-nums text-white">{step.left}</span>
            </div>
            {/* The travelling light: a 0x0 anchor moved across the box, the glow centred on it. */}
            <div className="absolute inset-0">
              <div ref={dot} className="absolute left-0 top-0 h-full w-full" style={{ willChange: "transform" }}>
                <div className="absolute left-0 top-0 h-11 w-11 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ background: `radial-gradient(circle, #fff 0 22%, ${api.theme.accentGlow} 45%, transparent 72%)` }} />
              </div>
            </div>
          </div>
        ) : (
          <div className="relative flex flex-col items-center">
            <div ref={shape} style={{ transform: "scale(0.5)", transformOrigin: "50% 85%", willChange: "transform" }}>
              <svg width="300" height="340" viewBox="0 0 300 340" aria-hidden>
                <defs>
                  <radialGradient id="bb-balloon" cx="0.36" cy="0.3" r="0.75"><stop offset="0" stopColor="#ffffff" stopOpacity="0.95" /><stop offset="0.2" stopColor={api.theme.accentGlow} /><stop offset="0.6" stopColor={api.theme.accent} /><stop offset="1" stopColor={api.theme.accentEdge} /></radialGradient>
                  <radialGradient id="bb-balloon-glow"><stop offset="0" stopColor={api.theme.accent} stopOpacity="0.45" /><stop offset="1" stopColor={api.theme.accent} stopOpacity="0" /></radialGradient>
                </defs>
                <circle cx="150" cy="150" r="150" fill="url(#bb-balloon-glow)" />
                <path d="M150 20 C 235 20 270 95 262 150 C 252 225 190 280 150 290 C 110 280 48 225 38 150 C 30 95 65 20 150 20 Z" fill="url(#bb-balloon)" />
                <ellipse cx="105" cy="85" rx="26" ry="40" fill="#fff" opacity="0.35" transform="rotate(-24 105 85)" />
                <path d="M140 288 L150 304 L160 288 Z" fill={api.theme.accentLo} />
              </svg>
            </div>
            <svg width="40" height="150" viewBox="0 0 40 150" className="-mt-3" aria-hidden><path d="M20 0 C 5 40 35 70 18 110 C 10 130 24 140 20 150" stroke="#f1ebff" strokeOpacity="0.7" strokeWidth="2.5" fill="none" /></svg>
          </div>
        )}
      </div>

      <div className="absolute inset-x-0 bottom-8 flex justify-center gap-3">
        {Array.from({ length: rounds }, (_, i) => (
          <span key={i} className="h-4 w-4 rounded-full transition-all duration-500" style={{ background: i < step.round ? BB_THEME.gold : i === step.round ? "rgb(255 255 255 / 0.55)" : "rgb(255 255 255 / 0.16)", boxShadow: i < step.round ? `0 0 10px ${BB_THEME.gold}` : undefined }} />
        ))}
      </div>
      <style>{`@keyframes bbWordIn { 0% { opacity: 0; transform: translateY(10px); } 100% { opacity: 1; transform: none; } }
        @keyframes bbMote { 0% { transform: translateY(0); opacity: 0; } 15% { opacity: 0.8; } 100% { transform: translateY(-70vh); opacity: 0; } }
        @media (prefers-reduced-motion: reduce) { .bb-mote { display: none; } }`}</style>
    </div>
  );
}

/** A few soft lights drifting slowly upwards. */
function Motes() {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      {Array.from({ length: 14 }, (_, i) => (
        <span key={i} className="bb-mote absolute bottom-[-20px] h-2 w-2 rounded-full bg-white" style={{ left: `${(i * 41) % 100}%`, boxShadow: "0 0 12px 4px rgb(214 196 255 / 0.5)", animation: `bbMote ${9 + (i % 5) * 2}s linear ${(i * 0.9) % 8}s infinite` }} />
      ))}
    </div>
  );
}
