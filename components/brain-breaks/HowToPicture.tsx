"use client";

import { Hand, Pointer } from "lucide-react";
import GemIcon from "@/components/gems/GemIcon";
import type { BreakId } from "@/lib/brain-breaks/catalogue";
import { BB_THEME, type BreakTheme } from "./theme";
import styles from "./stage.module.css";

/**
 * The one picture on each break's 3-second "how to play" card: the thing you
 * touch and the gesture, animated.
 */
export default function HowToPicture({ id, theme }: { id: BreakId; theme: BreakTheme }) {
  return (
    <div className="relative mx-auto grid h-[190px] w-[300px] place-items-center" aria-hidden>
      {picture(id, theme)}
    </div>
  );
}

const glow = (id: string, colour: string) => (
  <radialGradient id={id}>
    <stop offset="0%" stopColor="#fff" />
    <stop offset="25%" stopColor={colour} />
    <stop offset="100%" stopColor={colour} stopOpacity="0" />
  </radialGradient>
);

function HandOn({ className, x, y, kind = "tap" }: { className: string; x: number; y: number; kind?: "tap" | "open" }) {
  const Icon = kind === "tap" ? Pointer : Hand;
  return (
    <div className="absolute" style={{ left: x, top: y }}>
      <div className={className}>
        <Icon className="h-14 w-14 drop-shadow-[0_4px_10px_rgba(0,0,0,0.6)]" fill="#fff" color="#17181c" strokeWidth={1.6} />
      </div>
    </div>
  );
}

function picture(id: BreakId, theme: BreakTheme) {
  // The realm's colour stands in for the "you" parts (crystal, comet, trail); gold stays gold.
  const T = { ...BB_THEME, cyan: theme.accentGlow, pink: theme.accent };
  switch (id) {
    case "firefly-jar":
      return (
        <>
          <svg viewBox="0 0 300 190" className="absolute inset-0 h-full w-full">
            <defs>{glow("hf", T.firefly)}</defs>
            {[[60, 50], [230, 40], [120, 30]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="26" fill="url(#hf)" className={styles.pulseSoft} style={{ animationDelay: `${i * 0.4}s` }} />)}
            <circle cx="150" cy="120" r="70" fill="url(#hf)" opacity="0.35" />
            <rect x="118" y="92" width="64" height="86" rx="16" fill="rgba(255,255,255,0.1)" stroke="rgba(230,220,255,0.7)" strokeWidth="3" />
            <rect x="122" y="84" width="56" height="13" rx="5" fill={T.gold} />
            <circle cx="142" cy="140" r="14" fill="url(#hf)" /><circle cx="160" cy="125" r="12" fill="url(#hf)" />
          </svg>
          <HandOn className={styles.tapHand} x={210} y={48} />
        </>
      );
    case "misty-window":
      return (
        <>
          <svg viewBox="0 0 300 190" className="absolute inset-0 h-full w-full">
            <defs>
              <linearGradient id="hw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={theme.accentLo} /><stop offset="1" stopColor={theme.accentGlow} /></linearGradient>
            </defs>
            <rect x="40" y="18" width="220" height="156" rx="14" fill="url(#hw)" />
            <circle cx="210" cy="60" r="18" fill="#fff3c4" />
            <path d="M40 140 Q110 100 170 132 T260 120 V174 H40 Z" fill="#17181c" opacity="0.8" />
            <rect x="40" y="18" width="220" height="156" rx="14" fill={T.fog} opacity="0.85" />
            <ellipse cx="128" cy="96" rx="58" ry="40" fill="url(#hw)" opacity="0.95" />
            <rect x="40" y="18" width="220" height="156" rx="14" fill="none" stroke="#3a3d45" strokeWidth="8" />
            <path d="M150 18 V174 M40 96 H260" stroke="#3a3d45" strokeWidth="6" />
          </svg>
          <HandOn className={styles.rubHand} x={100} y={64} kind="open" />
        </>
      );
    case "gem-tidy":
      return (
        <>
          <svg viewBox="0 0 300 190" className="absolute inset-0 h-full w-full">
            <defs>{glow("hg", T.gold)}</defs>
            <circle cx="222" cy="132" r="60" fill="url(#hg)" opacity="0.45" />
            <path d="M180 120 h84 v46 a8 8 0 0 1 -8 8 h-68 a8 8 0 0 1 -8 -8 z" fill="#7a3f12" stroke={T.gold} strokeWidth="4" />
            <path d="M176 120 q46 -46 92 0 z" fill="#93501a" stroke={T.gold} strokeWidth="4" transform="rotate(-18 176 120)" />
            <rect x="212" y="130" width="20" height="16" rx="3" fill={T.gold} />
            <path d="M110 70 Q170 70 205 110" stroke="rgba(255,255,255,0.5)" strokeWidth="4" strokeDasharray="2 10" strokeLinecap="round" fill="none" />
          </svg>
          <div className="absolute" style={{ left: 50, top: 36 }}><GemIcon rarity="epic" size={64} /></div>
          <HandOn className={styles.dragHand} x={128} y={88} />
        </>
      );
    case "fog-guard":
      return (
        <>
          <svg viewBox="0 0 300 190" className="absolute inset-0 h-full w-full">
            <defs>{glow("hc", T.cyan)}{glow("hfg", T.fog)}{glow("hgo", T.gold)}</defs>
            <circle cx="150" cy="95" r="44" fill="url(#hc)" />
            <path d="M150 95 m-62 0 a62 62 0 0 1 44 -59" stroke={T.cyan} strokeWidth="10" strokeLinecap="round" fill="none" style={{ filter: `drop-shadow(0 0 8px ${T.cyan})` }} />
            <circle cx="40" cy="40" r="16" fill="url(#hfg)" className={styles.pulseSoft} />
            <circle cx="270" cy="150" r="16" fill="url(#hfg)" className={styles.pulseSoft} />
            <circle cx="260" cy="30" r="13" fill="url(#hgo)" className={styles.pulseSoft} />
          </svg>
          <div className="absolute left-[122px] top-[66px]"><div className={styles.circleHand}><Pointer className="h-12 w-12" fill="#fff" color="#17181c" strokeWidth={1.6} /></div></div>
        </>
      );
    case "beat-keeper":
      return (
        <>
          <svg viewBox="0 0 300 190" className="absolute inset-0 h-full w-full">
            <defs>{glow("hp", T.pink)}{glow("hcy", T.cyan)}</defs>
            <circle cx="90" cy="88" r="34" fill="url(#hp)" />
            <circle cx="210" cy="88" r="34" fill="url(#hcy)" />
            <circle cx="90" cy="88" r="30" fill="none" stroke={T.pink} strokeWidth="5" className={styles.ringClose} />
            <circle cx="210" cy="88" r="30" fill="none" stroke={T.cyan} strokeWidth="5" className={styles.ringClose} style={{ animationDelay: "0.6s" }} />
          </svg>
          <HandOn className={styles.tapHand} x={64} y={112} />
          <HandOn className={styles.tapHand} x={184} y={112} />
        </>
      );
    case "comet-hop":
      return (
        <>
          <svg viewBox="0 0 300 190" className="absolute inset-0 h-full w-full">
            <defs>{glow("hs", T.gold)}{glow("hco", T.cyan)}</defs>
            <circle cx="150" cy="95" r="26" fill="url(#hs)" />
            {[44, 64, 84].map((r) => <circle key={r} cx="150" cy="95" r={r} fill="none" stroke="rgba(214,196,255,0.4)" strokeWidth="2" />)}
            <circle cx="214" cy="95" r="5" fill={T.gold} /><circle cx="150" cy="11" r="5" fill={T.gold} />
          </svg>
          <div className="absolute left-[140px] top-[85px]"><div className={styles.orbitDot}><svg width="22" height="22"><circle cx="11" cy="11" r="10" fill="url(#hco)" /></svg></div></div>
          <HandOn className={styles.tapHand} x={226} y={110} />
        </>
      );
    case "glow-trail":
      return (
        <>
          <svg viewBox="0 0 300 190" className="absolute inset-0 h-full w-full">
            <defs>{glow("ht", T.cyan)}{glow("htc", T.cyan)}</defs>
            <rect x="20" y="12" width="260" height="166" rx="16" fill="rgba(255,255,255,0.04)" stroke={T.cyan} strokeOpacity="0.45" strokeWidth="3" />
            {Array.from({ length: 40 }, (_, i) => <circle key={i} cx={42 + (i % 8) * 31} cy={34 + Math.floor(i / 8) * 31} r="2" fill="rgba(255,255,255,0.14)" />)}
            <polyline points="42,158 42,96 135,96 135,65" fill="none" stroke={T.pink} strokeOpacity="0.3" strokeWidth="26" strokeLinecap="round" strokeLinejoin="round" />
            <polyline points="42,158 42,96 135,96 135,65" fill="none" stroke={T.pink} strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" />
            <polyline points="42,158 42,96 135,96 135,65" fill="none" stroke={T.cyan} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="135" cy="65" r="22" fill="url(#ht)" />
            <circle cx="135" cy="65" r="7" fill="#fff" />
            <g className={styles.pulseSoft}>
              <circle cx="228" cy="65" r="26" fill="url(#htc)" opacity="0.6" />
              <path d="M228 45 l11 12 v16 l-11 12 l-11 -12 v-16 z" fill={T.cyan} stroke="#fff" strokeWidth="2" />
            </g>
            <path d="M150 65 H200" stroke="rgba(255,255,255,0.5)" strokeWidth="4" strokeDasharray="2 10" strokeLinecap="round" />
          </svg>
          <HandOn className={styles.swipeHand} x={168} y={100} />
        </>
      );
    case "fog-breaker":
      return (
        <>
          <svg viewBox="0 0 300 190" className="absolute inset-0 h-full w-full">
            <defs>
              {glow("hl", T.light)}
              <linearGradient id="hfog" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e4e1ef" /><stop offset="1" stopColor="#9893ad" /></linearGradient>
              <linearGradient id="hsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={theme.accentLo} /><stop offset="1" stopColor={theme.accentGlow} /></linearGradient>
            </defs>
            <rect x="24" y="10" width="252" height="74" rx="14" fill="url(#hsky)" />
            {[0, 1, 2, 3, 4].flatMap((col) => [0, 1].map((row) => (col === 2 && row === 1) || (col === 3 && row === 1) ? null : (
              <g key={`${col}-${row}`} transform={`translate(${30 + col * 49} ${16 + row * 34})`}>
                <rect x="0" y="6" width="44" height="24" rx="10" fill="url(#hfog)" />
                <circle cx="12" cy="10" r="9" fill="url(#hfog)" /><circle cx="26" cy="8" r="10" fill="url(#hfog)" /><circle cx="36" cy="11" r="7" fill="url(#hfog)" />
              </g>
            )))}
            <path d="M185 70 L165 128" stroke="rgba(255,255,255,0.45)" strokeWidth="4" strokeDasharray="2 10" strokeLinecap="round" />
            <circle cx="190" cy="62" r="22" fill="url(#hl)" className={styles.pulseSoft} />
            <circle cx="190" cy="62" r="7" fill="#fff" />
          </svg>
          <div className={`${styles.slideHand} absolute left-[100px] top-[138px]`}>
            <div className="h-[16px] w-[100px] rounded-full" style={{ background: `linear-gradient(${theme.accentHi}, ${theme.accentLo})`, boxShadow: `0 0 18px ${theme.accent}` }} />
            <div className="ml-[30px] mt-[-2px]"><Pointer className="h-12 w-12 drop-shadow-[0_4px_10px_rgba(0,0,0,0.6)]" fill="#fff" color="#17181c" strokeWidth={1.6} /></div>
          </div>
        </>
      );
  }
}
