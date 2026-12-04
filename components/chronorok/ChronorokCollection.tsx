"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import { ChronoCrystal } from "@/components/chronorok/ChronoCrystalReveal";
import { ChronorokSoundButton } from "@/components/chronorok/ChronorokSoundButton";
import { chronorokSounds } from "@/lib/audio/chronorok-sfx";
import { CHRONOROK_CARDS } from "@/data/chronorok-artwork";
import { CRYSTALS_TO_AWAKEN, gradeName } from "@/lib/chronorok";
import { buyChronorokCard, buyableCards, type ChronorokState, type OwnedCard } from "@/lib/chronorok-cards";
import { useChronorokProgress } from "@/lib/useChronorokProgress";

const HOW: Record<OwnedCard["how"], string> = { awakened: "Awakened", catch_up: "Woke up with your first 100", bought: "Unlocked with XP" };

/** What a card says under it: kept (with its year), this year's count, or how it can still be won. */
function cardStatus(cardId: string, index: number, state: ChronorokState | null, owned: OwnedCard | undefined) {
  if (owned) return `${HOW[owned.how]} · ${owned.year}`;
  if (!state || state.gradeIndex === null) return "Card preview";
  if (index === state.gradeIndex) return `${Math.max(0, CRYSTALS_TO_AWAKEN - state.crystals)} more crystals to awaken`;
  if (index > state.gradeIndex) return `Awakens in ${index === 6 ? "Grade 6" : gradeName(CHRONOROK_CARDS[index].grade)}`;
  return state.cards.length ? "Missed. Unlock it with XP" : "Wakes up with your first 100 crystals";
}

export default function ChronorokCollection() {
  const { preview, progress, chronorok, grade, loading, error, signedIn, cards: state } = useChronorokProgress();
  const [backs, setBacks] = useState<Record<string, boolean>>({});
  const [confirming, setConfirming] = useState<string | null>(null);
  const [buying, setBuying] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const suffix = preview ? "?teacher_preview=1" : "";
  const owned = new Map((state?.cards ?? []).map((card) => [card.cardId, card]));
  const buyable = new Set(state ? buyableCards(state).map((card) => card.id) : []);
  const instructions = `Earn one Chrono Crystal for each day you finish a lesson or quiz. Collect ${CRYSTALS_TO_AWAKEN} in a school year to awaken your grade’s Chronorok, and keep it for good. Your first ${CRYSTALS_TO_AWAKEN} wakes up the earlier grades too. Tap a card to see its back.`;

  async function unlock(cardId: string) {
    setBuying(true);
    setMessage(null);
    try {
      await buyChronorokCard(cardId);
      setMessage(`${CHRONOROK_CARDS.find((card) => card.id === cardId)?.name} is yours!`);
    } catch (problem) {
      setMessage(problem instanceof Error ? problem.message : "That didn't work just now.");
    } finally {
      setBuying(false);
      setConfirming(null);
    }
  }

  return (
    <main className="chronoVault min-h-screen bg-[#201526] px-5 py-6 text-amber-50 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <nav className="flex flex-wrap items-center justify-between gap-4 font-bold"><Link className="py-3" href={`/legends${suffix}`}>← My RELIQS</Link><span className="flex items-center gap-3"><ChronorokSoundButton className="bg-black/30 ring-1 ring-amber-200/30" /><Link className="py-3" href={`/world/chronorok${suffix}`}>Enter Chronorok →</Link></span></nav>
        <header className="my-6 rounded-3xl border border-amber-200/25 bg-black/25 p-6 sm:flex sm:items-center sm:gap-6">
          {grade ? (
            <div className="chronoVaultHero relative mx-auto h-44 w-48 shrink-0">
              <span className="chronoVaultHalo" aria-hidden="true" />
              <Image src={chronorok.images.avatar} alt={chronorok.name} width={180} height={180} className="relative h-40 w-44 object-contain" priority />
              {progress ? (
                <span className="absolute -bottom-1 left-1/2 flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full bg-black/70 px-3 py-1 font-display text-sm font-black text-amber-200 ring-1 ring-amber-300/50">
                  <ChronoCrystal size={14} className="" />{progress.crystals} / {CRYSTALS_TO_AWAKEN}
                </span>
              ) : null}
            </div>
          ) : null}
          <div><p className="text-sm font-bold uppercase tracking-widest text-amber-300">The realm of time</p><h1 className="mt-2 font-display text-3xl font-black sm:text-4xl">Chronorok RELIQS</h1><p className="mt-3 max-w-2xl">{instructions}</p><ReadAloudBtn text={instructions} label="Listen" className="mt-3" />
          <p role="status" className="mt-3 font-bold text-amber-200">{loading ? "Loading your Chrono Crystals…" : error ? error : !signedIn && !preview ? "Sign in to see your Chrono Crystals." : `${gradeName(grade)} · ${progress?.crystals ?? 0} / ${CRYSTALS_TO_AWAKEN} crystals this year · ${owned.size} of ${CHRONOROK_CARDS.length} Chronoroks kept${preview ? " · demo" : ""}`}</p>
          {message ? <p role="status" className="mt-2 font-bold text-[#7dff8a]">{message}</p> : null}</div>
        </header>
        <div className="grid grid-cols-1 gap-7 min-[440px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
          {CHRONOROK_CARDS.map((card, index) => {
            const mine = owned.get(card.id);
            const canBuy = buyable.has(card.id);
            return <article key={card.id} className={`chronoVaultSlot rounded-2xl border p-4 ${mine ? "isKept border-amber-300/60 bg-black/30" : "border-amber-200/15 bg-black/20"}`} style={{ animationDelay: `${index * 70}ms` }}>
              <button type="button" className={`chronoFlip relative mx-auto block w-full max-w-[280px] rounded-xl focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-amber-300 ${backs[card.id] ? "isTurned" : ""} ${mine ? "isKept" : ""}`} onClick={() => { chronorokSounds.flip(); setBacks(old => ({ ...old, [card.id]: !old[card.id] })); }} aria-label={`Show ${backs[card.id] ? "front" : "back"} of ${card.name} card`}>
                <span className="chronoFlipInner">
                  <span className="chronoFlipFace">
                    <Image src={card.images.cardFront} alt={backs[card.id] ? "" : `${card.name} RELIQ card front`} width={1008} height={1408} sizes="(max-width: 439px) 280px, (max-width: 767px) 45vw, 280px" className={`h-auto w-full rounded-lg object-contain ${mine ? "" : "brightness-[.45] grayscale"}`} />
                    {mine ? <span className="chronoFoil" aria-hidden="true" /> : null}
                    {mine ? <span className="absolute right-2 top-[18%] rotate-[8deg] rounded-md bg-amber-300 px-2.5 py-1 font-display text-xs font-black tracking-wider text-amber-950 shadow-lg">{mine.year}</span> : null}
                  </span>
                  <span className="chronoFlipFace isBack">
                    <Image src={card.images.cardBack} alt={backs[card.id] ? `${card.name} RELIQ card back` : ""} width={1008} height={1408} sizes="(max-width: 439px) 280px, (max-width: 767px) 45vw, 280px" className="h-auto w-full rounded-lg object-contain" />
                  </span>
                </span>
              </button>
              <h2 className="mt-4 font-display text-xl font-black">{card.name}</h2><p className="text-sm text-amber-100/80">{card.grade === "Year 6" ? "Grade 6 and above" : gradeName(card.grade)}</p>
              <p className="mt-2 text-sm font-bold text-amber-300">{cardStatus(card.id, index, state, mine)}</p>
              {canBuy ? (
                confirming === card.id ? (
                  <div className="mt-3 rounded-xl border border-amber-300/40 bg-black/40 p-3">
                    <p className="text-sm font-bold">Spend {(state?.buyXp ?? 5000).toLocaleString()} XP to unlock {card.name}?</p>
                    <div className="mt-2 flex gap-2">
                      <button type="button" disabled={buying} onClick={() => void unlock(card.id)} className="min-h-11 flex-1 rounded-xl bg-amber-300 font-display text-sm font-black text-amber-950">{buying ? "UNLOCKING…" : "YES, UNLOCK"}</button>
                      <button type="button" disabled={buying} onClick={() => setConfirming(null)} className="min-h-11 rounded-xl border border-white/30 px-4 font-bold">Not now</button>
                    </div>
                  </div>
                ) : (
                  <button type="button" onClick={() => setConfirming(card.id)} className="mt-3 min-h-11 w-full rounded-xl bg-amber-300/15 font-display text-sm font-black text-amber-200 ring-1 ring-amber-300/60">UNLOCK FOR {(state?.buyXp ?? 5000).toLocaleString()} XP</button>
                )
              ) : null}
            </article>;
          })}
        </div>
      </div>
      <style>{`
        .chronoVault{background:radial-gradient(120% 70% at 50% 0%,#3a2232 0%,#201526 55%,#150d1a 100%)}
        .chronoVaultHalo{position:absolute;inset:-8px;border-radius:50%;background:radial-gradient(circle,rgba(255,200,90,.45),rgba(255,160,40,0) 68%);animation:cvHalo 3.2s ease-in-out infinite}
        .chronoVaultSlot{animation:cvRise .5s cubic-bezier(.2,1.2,.4,1) both}
        .chronoVaultSlot.isKept{box-shadow:0 0 0 1px rgba(255,214,120,.25),0 12px 40px rgba(255,170,60,.18)}
        .chronoFlip{perspective:1100px}
        .chronoFlipInner{position:relative;display:grid;transform-style:preserve-3d;transition:transform .6s cubic-bezier(.3,1.25,.5,1)}
        .chronoFlip.isTurned .chronoFlipInner{transform:rotateY(180deg)}
        .chronoFlipFace{grid-area:1/1;position:relative;display:block;overflow:hidden;border-radius:.5rem;backface-visibility:hidden;-webkit-backface-visibility:hidden}
        .chronoFlipFace.isBack{transform:rotateY(180deg)}
        .chronoFlip.isKept .chronoFlipFace:not(.isBack){box-shadow:0 0 26px rgba(255,196,80,.45)}
        .chronoFoil{position:absolute;inset:0;background:linear-gradient(110deg,transparent 30%,rgba(255,255,255,.4) 45%,rgba(255,220,150,.25) 50%,transparent 62%);background-size:260% 100%;mix-blend-mode:screen;pointer-events:none;animation:cvFoil 4.5s ease-in-out infinite}
        .chronoFlip:hover .chronoFlipInner{transform:translateY(-4px) rotateX(4deg)}
        .chronoFlip.isTurned:hover .chronoFlipInner{transform:translateY(-4px) rotateY(180deg)}
        @keyframes cvRise{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:none}}
        @keyframes cvHalo{0%,100%{opacity:.6;transform:scale(.94)}50%{opacity:1;transform:scale(1.06)}}
        @keyframes cvFoil{0%,55%{background-position:130% 0}100%{background-position:-40% 0}}
        @media (prefers-reduced-motion:reduce){.chronoVaultHalo,.chronoVaultSlot,.chronoFoil{animation:none}.chronoFlipInner{transition:none}}
      `}</style>
    </main>
  );
}
