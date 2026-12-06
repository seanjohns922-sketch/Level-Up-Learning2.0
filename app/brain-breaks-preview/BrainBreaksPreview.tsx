"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Play } from "lucide-react";
import BrainBreak from "@/components/lesson/BrainBreak";
import BrainBreakStage from "@/components/brain-breaks/BrainBreakStage";
import { BREAK_ICONS } from "@/components/brain-breaks/icons";
import { BREAK_REALMS, breakTheme } from "@/components/brain-breaks/theme";
import { VILLAINS, gamesForBand, type BrainBreakGame, type Villain } from "@/lib/brain-break";
import { breaksForBand, type BreakBand, type BreakId } from "@/lib/brain-breaks/catalogue";

type Version = "new" | "today";

const KIND_LABEL = { game: "Screen game", move: "Stand up and move", calm: "Breathing" } as const;

/** Today's game dressed with one of its band's villains, exactly as pickBreak does in a lesson. */
function todayBreak(band: BreakBand, game: BrainBreakGame): Villain {
  const villain = VILLAINS.find((v) => v.band === band)!;
  const def = gamesForBand(band).find((g) => g.id === game)!;
  return { ...villain, game, durationSec: def.durationSec, winCount: band === "senior" ? def.win.senior : def.win.junior };
}

/**
 * Mockup review (brain breaks, 6 Dec 2026): every new brain break for juniors
 * and seniors, launched exactly as it appears mid-lesson, beside today's set.
 * Nothing is saved and no XP is sent. URL: ?band=junior&v=new&play=<id>&xp=1 (&hold=1 keeps the win card up)
 */
export default function BrainBreaksPreview() {
  const router = useRouter();
  const params = useSearchParams();
  const band: BreakBand = params.get("band") === "senior" ? "senior" : "junior";
  const version: Version = params.get("v") === "today" ? "today" : "new";
  const xpPaid = params.get("xp") !== "0";
  const playing = params.get("play");
  const holdWin = params.get("hold") === "1";
  // Pattern Peaks and Chance Hollow start at Level 3, so juniors never see them.
  const realms = band === "junior" ? BREAK_REALMS.filter((r) => r !== "pattern" && r !== "chance") : BREAK_REALMS;
  const realm = realms.includes(params.get("realm") ?? "") ? params.get("realm")! : "space";
  const theme = breakTheme(realm);

  const set = (next: Record<string, string | null>) => {
    const q = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v === null) q.delete(k);
      else q.set(k, v);
    }
    router.replace(`/brain-breaks-preview?${q.toString()}`, { scroll: false });
  };

  const breaks = breaksForBand(band);
  const today = gamesForBand(band);

  return (
    <main className="min-h-screen px-5 py-6 text-[#f3f4f6] sm:px-8" style={{ background: `linear-gradient(180deg, ${theme.night.top}, ${theme.night.mid} 60%, ${theme.night.bottom})` }}>
      <div className="mx-auto max-w-6xl">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.2em] text-[#ffd76a]">Mockup for review · nothing is saved · in a lesson the colour and art follow the realm</p>
            <h1 className="mt-1 text-4xl font-black">Brain breaks</h1>
            <p className="mt-1 max-w-2xl text-sm font-semibold text-white/60">Each one opens exactly as it would 4½ minutes into a lesson: a 3-second how-to, the break, then the win moment with Back to the lesson (it carries on by itself after 6 seconds).</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Toggle options={[["junior", "Juniors (Ground–Level 2)"], ["senior", "Seniors (Levels 3–6)"]]} value={band} onChange={(v) => set({ band: v, play: null })} />
            <Toggle options={[["new", "New set"], ["today", "Today's version"]]} value={version} onChange={(v) => set({ v, play: null })} />
            {version === "new" && <Toggle options={[["1", "XP paid"], ["0", "XP not paid"]]} value={xpPaid ? "1" : "0"} onChange={(v) => set({ xp: v })} />}
            {version === "new" && <Toggle options={realms.map((r) => [r, breakTheme(r).realmName ?? r])} value={realm} onChange={(v) => set({ realm: v })} />}
          </div>
        </header>

        {version === "new" ? (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {breaks.map((b) => {
              const Icon = BREAK_ICONS[b.id];
              return (
                <button key={b.id} type="button" onClick={() => set({ play: b.id })} className="group flex flex-col rounded-3xl border border-white/15 bg-white/[0.06] p-5 text-left transition hover:border-white/40 hover:bg-white/[0.1]">
                  <div className="flex items-center gap-3">
                    <span className="grid h-12 w-12 place-items-center rounded-2xl text-[#ffd76a] ring-1 ring-white/20" style={{ background: `${theme.accent}40` }}><Icon className="h-6 w-6" aria-hidden /></span>
                    <div>
                      <div className="text-xl font-black leading-tight">{b.title}</div>
                      <div className="text-xs font-bold uppercase tracking-[0.14em] text-white/60">{KIND_LABEL[b.kind]} · about {b.seconds} s{b.scored ? " · score + best" : ""}</div>
                    </div>
                  </div>
                  <p className="mt-3 text-sm font-semibold text-white/85">{b.howTo[band]}</p>
                  <p className="mt-2 text-xs font-semibold text-white/60">{b.rests}</p>
                  <span className="mt-4 inline-flex items-center gap-2 self-start rounded-full px-4 py-2 text-sm font-black" style={{ background: theme.accent, color: theme.accentInk }}><Play className="h-4 w-4" fill="currentColor" aria-hidden /> Play</span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {today.map((g) => (
              <button key={g.id} type="button" onClick={() => set({ play: g.id })} className="rounded-3xl border border-white/15 bg-white/[0.04] p-5 text-left hover:border-white/40">
                <div className="text-lg font-black">{g.id}</div>
                <div className="text-xs font-bold uppercase tracking-[0.14em] text-white/60">today · up to {g.durationSec} s</div>
                <span className="mt-3 inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-2 text-sm font-black"><Play className="h-4 w-4" fill="currentColor" aria-hidden /> Play</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {playing && version === "new" && breaks.some((b) => b.id === playing) && (
        <BrainBreakStage key={playing} pick={{ id: playing as BreakId, band }} realmId={realm} xpPreview={xpPaid} holdWin={holdWin} onComplete={() => set({ play: null })} />
      )}
      {playing && version === "today" && today.some((g) => g.id === playing) && (
        <BrainBreak key={playing} villain={todayBreak(band, playing as BrainBreakGame)} onComplete={() => set({ play: null })} />
      )}
    </main>
  );
}

function Toggle({ options, value, onChange }: { options: [string, string][]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="inline-flex rounded-full bg-white/10 p-1 ring-1 ring-white/15">
      {options.map(([v, label]) => (
        <button key={v} type="button" onClick={() => onChange(v)} className={`rounded-full px-4 py-2 text-sm font-black transition ${value === v ? "bg-white text-[#111215] shadow" : "text-white/75 hover:text-white"}`}>{label}</button>
      ))}
    </div>
  );
}
