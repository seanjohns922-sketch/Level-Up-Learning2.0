"use client";

import { useEffect } from "react";
import { joinSpeechParts, WorldVoiceButton } from "@/components/world3d/WorldVoiceButton";
import { districtWeekNodes, weekNodeAction } from "@/lib/world3d/realm-world-link";
import type { RealmWorldDistrict, RealmWorldState, RealmWorldWeekNode } from "@/lib/world3d/realm-world-state";

const STATUS: Record<RealmWorldWeekNode["state"], string> = { completed: "Mastered", current: "Up next", available: "Open", locked: "Locked" };

/**
 * Entering a district gate opens this card: the district's weeks, each one tap from its
 * lesson page. It replaces walking into a separate district room.
 */
export function RealmWeekPicker({ district, worldState, accent, opening, onPick, onClose }: {
  district: RealmWorldDistrict;
  worldState: RealmWorldState;
  accent: string;
  opening: boolean;
  onPick: (node: RealmWorldWeekNode) => void;
  onClose: () => void;
}) {
  const nodes = districtWeekNodes(worldState, district.id);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const speech = joinSpeechParts([district.label, district.weekRangeLabel, ...nodes.map((node) => `${node.label}, ${STATUS[node.state]}`)]);

  return (
    <div className="realmWeekPickerBackdrop" onPointerDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="realmWeekPicker" role="dialog" aria-modal="true" aria-label={`${district.label} weeks`} style={{ "--picker-accent": accent } as React.CSSProperties}>
        <header>
          <div><span>{district.weekRangeLabel.replace("-", "–")}</span><strong>{district.label}</strong></div>
          <WorldVoiceButton text={speech} compact label={`Read ${district.label}`} />
          <button type="button" className="realmWeekPickerClose" onClick={onClose} aria-label="Close">✕</button>
        </header>
        <ul>
          {nodes.map((node) => {
            const locked = node.state === "locked";
            return (
              <li key={node.id} data-state={node.state}>
                <div><strong>{node.label}</strong><span>{STATUS[node.state]}</span></div>
                <button type="button" disabled={locked || opening} onClick={() => onPick(node)}>
                  {locked ? "🔒 LOCKED" : opening ? "OPENING..." : `▶ ${weekNodeAction(node)}`}
                </button>
              </li>
            );
          })}
        </ul>
      </section>
      <style>{`
        .realmWeekPickerBackdrop{position:absolute;inset:0;z-index:60;display:grid;place-items:center;background:rgba(10,8,20,.42);backdrop-filter:blur(2px)}
        .realmWeekPicker{width:min(440px,calc(100vw - 32px));border-radius:22px;padding:18px;background:rgba(20,16,34,.96);border:2px solid var(--picker-accent);box-shadow:0 24px 60px rgba(0,0,0,.45);color:#fff;font-family:inherit}
        .realmWeekPicker header{display:flex;align-items:center;gap:10px;margin-bottom:14px}
        .realmWeekPicker header>div{flex:1;display:flex;flex-direction:column}
        .realmWeekPicker header span{font-size:12px;font-weight:900;letter-spacing:.12em;text-transform:uppercase;color:var(--picker-accent)}
        .realmWeekPicker header strong{font-size:22px;font-weight:950;line-height:1.15}
        .realmWeekPickerClose{width:40px;height:40px;border-radius:50%;border:0;background:rgba(255,255,255,.12);color:#fff;font-size:16px;cursor:pointer}
        .realmWeekPicker ul{list-style:none;margin:0;padding:0;display:grid;gap:10px}
        .realmWeekPicker li{display:flex;align-items:center;gap:12px;padding:12px 12px 12px 16px;border-radius:16px;background:rgba(255,255,255,.07)}
        .realmWeekPicker li[data-state=current]{background:rgba(255,255,255,.14);outline:2px solid var(--picker-accent)}
        .realmWeekPicker li>div{flex:1;display:flex;flex-direction:column}
        .realmWeekPicker li strong{font-size:18px;font-weight:900}
        .realmWeekPicker li span{font-size:13px;font-weight:750;opacity:.75}
        .realmWeekPicker li button{min-height:48px;padding:0 18px;border:0;border-radius:999px;background:var(--picker-accent);color:#160f24;font-size:14px;font-weight:950;letter-spacing:.04em;cursor:pointer;white-space:nowrap}
        .realmWeekPicker li button:disabled{cursor:default;background:rgba(255,255,255,.16);color:rgba(255,255,255,.7)}
      `}</style>
    </div>
  );
}
