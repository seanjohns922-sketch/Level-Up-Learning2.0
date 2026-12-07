"use client";
// A realm badge: a hexagon in the realm's own colour with its emblem. Locked (no quest done yet) it is dark with a
// padlock; earned it glows, and its rim shows the stage (Explorer, Bronze, Silver, Gold, Legendary).
import { useId } from "react";
import { REALM_BADGES, badgeStage, type QuestRealm } from "@/lib/realm-quest-config";

const HEX = "50,3 91,26.5 91,73.5 50,97 9,73.5 9,26.5";
const INNER = "50,15 80.5,32.5 80.5,67.5 50,85 19.5,67.5 19.5,32.5";
/** Rim colour per stage index (Explorer uses the realm's own colour). */
const STAGE_RIM = [null, "#d4894a", "#e3ebf3", "#ffcf4a", "#ffcf4a"] as const;

/** Each realm's emblem, drawn inside a 100 × 100 badge. Controlled, fixed shapes. */
function Emblem({ realm, fill }: { realm: QuestRealm; fill: string }) {
  switch (realm) {
    case "number": return <g><polygon points="50,24 66,48 50,78 34,48" fill={fill} /><polygon points="50,24 66,48 50,52" fill="#fff" opacity=".55" /><polygon points="34,48 50,52 50,78" fill="#000" opacity=".12" /></g>;
    case "measurement": return <g transform="rotate(-30 50 50)"><rect x="22" y="41" width="56" height="18" rx="3" fill={fill} />{[30, 38, 46, 54, 62, 70].map((x, k) => <rect key={x} x={x} y="41" width="2.4" height={k % 2 ? 6 : 10} fill="#000" opacity=".35" />)}</g>;
    case "pattern": return <g><polygon points="22,72 44,34 58,56 64,46 80,72" fill={fill} /><polygon points="44,34 50,44 46,48 41,42" fill="#fff" opacity=".7" /></g>;
    case "statistics": return <g>{[[28, 50, 22], [44, 36, 36], [60, 26, 46]].map(([x, y, h]) => <rect key={x} x={x} y={y} width="12" height={h} rx="2" fill={fill} />)}</g>;
    case "chance": return <g><rect x="30" y="30" width="40" height="40" rx="9" fill={fill} />{[[40, 40], [60, 40], [50, 50], [40, 60], [60, 60]].map(([cx, cy]) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="4" fill="#1a1030" opacity=".8" />)}</g>;
    case "space": return <polygon points="50,22 57.6,40.5 77.5,42 62.3,55 67,74.5 50,64 33,74.5 37.7,55 22.5,42 42.4,40.5" fill={fill} />;
  }
}

export function RealmBadge({ realm, total, size = 64, comingSoon = false }: { realm: QuestRealm; total: number; size?: number; comingSoon?: boolean }) {
  const id = useId().replace(/:/g, "");
  const { colour, name } = REALM_BADGES[realm];
  const { stage, index } = badgeStage(total);
  const earned = stage !== null;
  const rim = earned ? STAGE_RIM[index] ?? colour : colour;
  const label = earned ? `${name} badge, ${stage}` : comingSoon ? `${name} badge, coming soon` : `${name} badge, locked`;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={label} style={{ flex: "none", overflow: "visible", filter: earned ? `drop-shadow(0 0 ${size / 6}px ${colour}88)` : undefined }}>
      <defs>
        <linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={earned ? colour : "#2a1f45"} stopOpacity={earned ? 1 : 0.95} />
          <stop offset="1" stopColor={earned ? colour : "#140d26"} stopOpacity={earned ? 0.62 : 0.95} />
        </linearGradient>
      </defs>
      <polygon points={HEX} fill={`url(#${id}f)`} stroke={rim} strokeWidth={earned && index > 0 ? 7 : 5} strokeLinejoin="round" opacity={comingSoon ? 0.55 : 1} />
      <polygon points={INNER} fill="none" stroke={earned ? "#ffffff" : colour} strokeOpacity={earned ? 0.45 : 0.4} strokeWidth="2" />
      <g opacity={earned ? 1 : 0.4}><Emblem realm={realm} fill={earned ? "#ffffff" : colour} /></g>
      {earned ? null : (
        <g transform="translate(50 54)" opacity={comingSoon ? 0.7 : 1}>
          <path d="M-9 -4 v-6 a9 9 0 0 1 18 0 v6" fill="none" stroke={colour} strokeWidth="4.5" />
          <rect x="-13" y="-5" width="26" height="20" rx="4" fill={colour} />
        </g>
      )}
      {index === 4 ? [[18, 12], [84, 16], [88, 84], [14, 86]].map(([x, y]) => <path key={`${x}-${y}`} d={`M${x} ${y - 6} L${x + 2} ${y - 2} L${x + 6} ${y} L${x + 2} ${y + 2} L${x} ${y + 6} L${x - 2} ${y + 2} L${x - 6} ${y} L${x - 2} ${y - 2} Z`} fill="#fff6c8" />) : null}
    </svg>
  );
}
