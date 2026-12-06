"use client";

import { useEffect, useId, useState, useSyncExternalStore, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import { reliqRealmColor } from "@/components/brand/ReliqRealmLogo";
import { FinishActions } from "@/components/finish/FinishParts";
import { finishThemeVars } from "@/components/finish/finishTheme";
import { CHRONOROKS, CRYSTALS_TO_AWAKEN } from "@/lib/chronorok";
import { dismissCrystalReveal, getCrystalReveal, subscribeCrystalReveal } from "@/lib/chrono-crystals";
import { getRevealQueue, subscribeReveal } from "@/lib/gem-reveal";
import { chronorokSounds } from "@/lib/audio/chronorok-sfx";
import { gainedHeadline } from "@/lib/chrono-crystal-plan";
import type { CrystalReveal } from "@/lib/chrono-crystals";

/** The daily Chrono Crystal reveal. Waits until any gem reveal has finished,
 *  then a crystal charges with light, bursts into view and the count ticks up.
 *  An awakening charges the card's back, then turns it over to the card itself.
 *  Everyday crystals close by themselves after a few seconds; milestones stay
 *  until tapped. Students who ask for less motion see the result at once. */

/** How long the light gathers before the crystal or card appears (ms). */
const CHARGE_MS = 750;
const AWAKEN_CHARGE_MS = 1250;
/** An everyday crystal stays this long after it appears (ms). */
const EVERYDAY_MS = 3800;
const SHARDS = 10;
/** The count ticks up one crystal at a time, over at most this long (ms). */
const COUNT_UP_MS = 900;

const NONE: never[] = [];
const listNames = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0]).replaceAll("Chronorok ", "");

/** The Chrono Crystal children earn. Shared by the reveal and the guides. */
export function ChronoCrystal({ size = 120, className = "chronoCrystalGem" }: { size?: number; className?: string }) {
  const id = useId();
  return (
    <svg width={size} height={size * 1.25} viewBox="0 0 80 100" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`${id}a`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff6d0" /><stop offset=".45" stopColor="#ffc94a" /><stop offset="1" stopColor="#d9770f" /></linearGradient>
        <linearGradient id={`${id}b`} x1="1" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffe9a0" /><stop offset="1" stopColor="#b85a0a" /></linearGradient>
      </defs>
      <polygon points="40,2 66,30 56,94 24,94 14,30" fill={`url(#${id}a)`} />
      <polygon points="40,2 66,30 40,40" fill="#fff8e0" opacity=".85" />
      <polygon points="40,40 66,30 56,94" fill={`url(#${id}b)`} />
      <polygon points="40,40 14,30 24,94" fill="#ffd77a" opacity=".9" />
      <polygon points="40,40 56,94 24,94" fill="#e8901e" opacity=".75" />
      <circle cx="40" cy="44" r="6" fill="#fff" opacity=".8" />
    </svg>
  );
}

export default function ChronoCrystalReveal() {
  const reveal = useSyncExternalStore(subscribeCrystalReveal, getCrystalReveal, () => null);
  const gemsWaiting = useSyncExternalStore(subscribeReveal, getRevealQueue, () => NONE).length > 0;
  const showing = reveal && !gemsWaiting ? reveal : null;
  // Keyed by the reveal, so each one starts again from its charge.
  return showing ? <RevealMoment key={`${showing.crystals}:${showing.milestone ?? ""}:${showing.chronorok}`} showing={showing} /> : null;
}

function RevealMoment({ showing }: { showing: CrystalReveal }) {
  const router = useRouter();
  const big = Boolean(showing.milestone);
  const awakened = showing.milestone === "awaken" ? CHRONOROKS.find(card => card.name === showing.chronorok) : null;
  const charge = awakened ? AWAKEN_CHARGE_MS : CHARGE_MS;
  const [lessMotion] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [revealed, setRevealed] = useState(lessMotion);
  // Earned since the learner last saw the count (one, on review pages that don't say).
  const from = Math.max(0, Math.min(showing.crystals, showing.from ?? showing.crystals - 1));
  const gained = showing.gained ?? showing.crystals - from;
  const [count, setCount] = useState(lessMotion ? showing.crystals : from);

  useEffect(() => {
    if (awakened) chronorokSounds.awaken();
    else chronorokSounds.crystalCharge(charge / 1000);
    if (revealed) return;
    const timer = window.setTimeout(() => {
      setRevealed(true);
      if (!awakened) chronorokSounds.crystal(big);
    }, charge);
    return () => window.clearTimeout(timer);
    // Plays once, as the reveal opens.
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Once the crystal appears, the count ticks up from the old total to the new one.
  useEffect(() => {
    if (!revealed || count === showing.crystals) return;
    const step = Math.max(60, Math.min(220, COUNT_UP_MS / Math.max(1, showing.crystals - from)));
    const timer = window.setTimeout(() => setCount((value) => Math.min(showing.crystals, value + 1)), count === from ? 120 : step);
    return () => window.clearTimeout(timer);
  }, [revealed, count, from, showing.crystals]);

  useEffect(() => {
    if (big || !revealed) return;
    const timer = window.setTimeout(() => dismissCrystalReveal(), EVERYDAY_MS);
    return () => window.clearTimeout(timer);
  }, [big, revealed]);

  const left = Math.max(0, CRYSTALS_TO_AWAKEN - showing.crystals);
  const headline =
    showing.milestone === "awaken" ? `${showing.chronorok} awakens!`
    : showing.milestone === "open" ? "Chronorok is open!"
    : showing.milestone === "first" ? "Your first Chrono Crystal!"
    : showing.milestone === "quarter" ? `${showing.crystals} Chrono Crystals!`
    : gainedHeadline(gained);
  const line =
    showing.milestone === "awaken" ? (showing.catchUp?.length ? `Your first 100! ${listNames(showing.catchUp)} wake up too.` : "Your Chronorok RELIQ card is yours to keep.")
    : showing.milestone === "open" ? "Your portal to the Chronorok games awaits in the Tower."
    : showing.milestone === "first" ? `You earn one every day you learn. Collect ${CRYSTALS_TO_AWAKEN} to awaken ${showing.chronorok}.`
    : left === 0 ? `${showing.chronorok} is awake. Keep learning!`
    : `${left} more learning day${left === 1 ? "" : "s"} to awaken ${showing.chronorok}.`;
  // Before the burst the count still shows the last total; the bar fills from there.
  const barStyle = { "--from": `${(from / CRYSTALS_TO_AWAKEN) * 100}%`, width: `${(showing.crystals / CRYSTALS_TO_AWAKEN) * 100}%` } as CSSProperties;

  return (
    <div className={`chronoCrystal ${big ? "isBig" : ""} ${revealed ? "isRevealed" : "isCharging"}`} role="status" aria-live="polite" onClick={() => !big && dismissCrystalReveal()}>
      <div className="chronoCrystalCard">
        <div className="chronoCrystalStage" aria-hidden={!revealed}>
          <div className="chronoCrystalRays" />
          <div className="chronoCrystalGlow" />
          {revealed ? <div className="chronoCrystalShards">{Array.from({ length: SHARDS }, (_, i) => <i key={i} style={{ "--a": `${(i / SHARDS) * 360}deg` } as CSSProperties} />)}</div> : null}
          {awakened ? (
            <div className="relative flex items-end justify-center gap-2">
              {revealed ? (showing.catchUp ?? []).map((name) => CHRONOROKS.find((card) => card.name === name)).filter((card) => card !== undefined).map((card, i) => (
                <Image key={card.id} src={card.images.cardFront} alt={`${card.name} RELIQ card`} width={70} height={98} className="chronoCatchUp max-h-[14svh] w-auto rounded-md object-contain opacity-90" style={{ animationDelay: `${400 + i * 140}ms` }} />
              )) : null}
              <div className="chronoAwakenCard">
                <Image src={awakened.images.cardBack} alt="" width={180} height={252} className="chronoAwakenFace isBack max-h-[35svh] w-auto object-contain" priority />
                <Image src={awakened.images.cardFront} alt={`${awakened.name} RELIQ card`} width={180} height={252} className="chronoAwakenFace isFront max-h-[35svh] w-auto object-contain" priority />
                <span className="chronoAwakenSheen" />
              </div>
            </div>
          ) : <ChronoCrystal size={big ? 130 : 84} />}
        </div>
        <p className="chronoCrystalKicker">CHRONO CRYSTALS · <b className="chronoCrystalCount" key={count}>{count}</b> / {CRYSTALS_TO_AWAKEN}</p>
        <h2 className="chronoCrystalTitle">{revealed ? headline : awakened ? "Something is waking…" : "A crystal is forming…"}</h2>
        <div className="chronoCrystalBar"><i style={barStyle} /></div>
        <p className="chronoCrystalLine">{line}</p>
        {big && revealed ? (
          <>
            <ReadAloudBtn text={`${headline} ${line}`} size="md" label="Listen" className="relative mt-3 !border-white/25 !bg-white/10 !text-white hover:!bg-white/20" />
            <div className="chronoCrystalActions" style={finishThemeVars(reliqRealmColor("chronorok"))}>
              <FinishActions
                delay={0}
                primary={showing.milestone === "open" || showing.milestone === "awaken"
                  ? { label: "Go to Chronorok", detail: awakened ? "See your new RELIQ card" : "Play the games", onClick: () => { dismissCrystalReveal(); router.push(awakened ? "/legends/chronorok" : "/world/chronorok"); } }
                  : { label: "Keep learning", onClick: () => dismissCrystalReveal() }}
              />
              {showing.milestone === "open" || showing.milestone === "awaken" ? (
                <button type="button" onClick={() => dismissCrystalReveal()} className="mt-3 text-[15px] font-bold text-[var(--ink-dim)] underline-offset-4 hover:text-white hover:underline">Not now</button>
              ) : null}
            </div>
          </>
        ) : null}
      </div>
      <style>{`
        .chronoCrystal{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;pointer-events:auto;background:rgba(10,6,20,.35);animation:ccFade .35s ease-out}
        .chronoCrystal.isBig{background:radial-gradient(circle at 50% 40%,rgba(60,30,10,.55),rgba(10,6,20,.78) 70%)}
        .chronoCrystal:not(.isBig){background:transparent;pointer-events:none;align-items:end;padding-bottom:12vh}
        .chronoCrystal:not(.isBig) .chronoCrystalCard{pointer-events:auto;cursor:pointer}
        .chronoCrystalCard{position:relative;width:min(400px,90vw);max-height:94svh;overflow-y:auto;overflow-x:hidden;padding:22px 24px 20px;border-radius:26px;text-align:center;color:#fff;font-family:var(--font-sans);background:rgba(28,16,8,.9);border:1px solid rgba(255,214,120,.45);box-shadow:0 20px 60px rgba(0,0,0,.45),0 0 60px rgba(255,180,60,.25);animation:ccPop .5s cubic-bezier(.2,1.4,.4,1)}
        .isBig .chronoCrystalCard{width:min(460px,92vw);padding:30px 28px 24px}
        .chronoCrystalStage{position:relative;display:grid;place-items:center;min-height:120px}
        .chronoCrystalRays{position:absolute;left:50%;top:50%;width:420px;height:420px;margin:-210px 0 0 -210px;border-radius:50%;background:repeating-conic-gradient(from 0deg,rgba(255,214,120,.32) 0 9deg,transparent 9deg 24deg);-webkit-mask:radial-gradient(circle,#000 0,transparent 62%);mask:radial-gradient(circle,#000 0,transparent 62%);opacity:0;transform:scale(.4);transition:opacity .5s ease,transform .7s cubic-bezier(.2,1.2,.4,1);pointer-events:none}
        .isRevealed .chronoCrystalRays{opacity:1;transform:scale(1);animation:ccSpinRays 14s linear infinite}
        .chronoCrystal:not(.isBig) .chronoCrystalRays{width:260px;height:260px;margin:-130px 0 0 -130px}
        .chronoCrystalGlow{position:absolute;left:50%;top:50%;width:200px;height:200px;margin:-100px 0 0 -100px;border-radius:50%;background:radial-gradient(circle,rgba(255,200,80,.6),rgba(255,160,40,0) 65%);pointer-events:none;animation:ccPulse 1.6s ease-in-out infinite}
        .isCharging .chronoCrystalGlow{animation:ccGather ${CHARGE_MS}ms ease-in forwards}
        .isCharging .chronoCrystalGem{opacity:.25;filter:brightness(0) drop-shadow(0 0 10px rgba(255,190,70,.9));animation:ccShake .12s linear infinite}
        .chronoCrystalGem{position:relative;display:block;margin:0 auto;filter:drop-shadow(0 0 18px rgba(255,190,70,.8))}
        .isRevealed .chronoCrystalGem{animation:ccBurst .7s cubic-bezier(.2,1.5,.4,1)}
        .chronoCrystalShards{position:absolute;left:50%;top:50%;width:0;height:0;pointer-events:none}
        .chronoCrystalShards i{position:absolute;left:-4px;top:-4px;width:8px;height:8px;border-radius:2px;background:linear-gradient(135deg,#fff6d0,#ffc94a);box-shadow:0 0 10px #ffc94a;transform:rotate(var(--a)) translateY(0) rotate(45deg);opacity:0;animation:ccShard .9s cubic-bezier(.1,.8,.3,1) forwards}
        .chronoAwakenCard{position:relative;display:grid;perspective:900px;transform-style:preserve-3d}
        .chronoAwakenFace{grid-area:1/1;backface-visibility:hidden;-webkit-backface-visibility:hidden;border-radius:10px;transition:transform .8s cubic-bezier(.3,1.3,.5,1)}
        .chronoAwakenFace.isBack{transform:rotateY(0deg)}
        .chronoAwakenFace.isFront{transform:rotateY(180deg)}
        .isCharging .chronoAwakenCard{animation:ccShake .12s linear infinite;filter:drop-shadow(0 0 24px rgba(255,200,90,.9))}
        .isRevealed .chronoAwakenFace.isBack{transform:rotateY(-180deg)}
        .isRevealed .chronoAwakenFace.isFront{transform:rotateY(0deg)}
        .isRevealed .chronoAwakenCard{filter:drop-shadow(0 0 28px rgba(255,200,90,.75))}
        .chronoAwakenSheen{position:absolute;inset:0;border-radius:10px;background:linear-gradient(105deg,transparent 35%,rgba(255,255,255,.55) 50%,transparent 65%);background-size:250% 100%;background-position:120% 0;mix-blend-mode:screen;pointer-events:none;opacity:0}
        .isRevealed .chronoAwakenSheen{opacity:1;animation:ccSheen 1.6s .7s ease-in-out both}
        .chronoCatchUp{animation:ccRise .55s cubic-bezier(.2,1.3,.4,1) both}
        .chronoCrystalKicker{position:relative;margin:10px 0 0;font:900 11px var(--font-display);letter-spacing:.18em;color:#ffd9a0}
        .chronoCrystalCount{display:inline-block;color:#fff1c4}
        .isRevealed .chronoCrystalCount{animation:ccTick .5s cubic-bezier(.2,1.6,.4,1)}
        .chronoCrystalTitle{position:relative;margin:4px 0 0;font:900 26px var(--font-display);letter-spacing:.04em;color:#ffe2a0;text-shadow:0 2px 14px rgba(245,180,50,.6)}
        .isBig .chronoCrystalTitle{font-size:32px}
        .isCharging .chronoCrystalTitle{font-size:20px;color:#ffd9a0;opacity:.85}
        .chronoCrystalBar{position:relative;height:10px;margin:12px 0 8px;border-radius:99px;background:rgba(255,255,255,.14);overflow:hidden}
        .chronoCrystalBar i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#ffb347,#ffe08a);box-shadow:0 0 12px #ffc94a}
        .isRevealed .chronoCrystalBar i{animation:ccFill .9s .15s ease-out both}
        .isCharging .chronoCrystalBar i{width:var(--from)!important}
        .chronoCrystalLine{position:relative;margin:0;font-weight:700;font-size:15px;color:#f3ead9}
        .chronoCrystalActions{position:relative;margin-top:14px;animation:ccFade .4s .3s ease-out both}
        @keyframes ccFade{from{opacity:0}to{opacity:1}}
        @keyframes ccPop{from{opacity:0;transform:translateY(24px) scale(.85)}to{opacity:1;transform:none}}
        @keyframes ccBurst{0%{opacity:0;transform:scale(.3) rotate(-120deg)}60%{opacity:1;transform:scale(1.18) rotate(8deg)}100%{transform:none}}
        @keyframes ccShake{0%,100%{transform:translate(0,0)}25%{transform:translate(1px,-1px)}50%{transform:translate(-1px,1px)}75%{transform:translate(1px,1px)}}
        @keyframes ccGather{from{opacity:.2;transform:scale(1.8)}to{opacity:1;transform:scale(.7)}}
        @keyframes ccPulse{0%,100%{opacity:.7;transform:scale(.95)}50%{opacity:1;transform:scale(1.08)}}
        @keyframes ccSpinRays{to{transform:rotate(360deg)}}
        @keyframes ccShard{0%{opacity:1;transform:rotate(var(--a)) translateY(0) rotate(45deg) scale(1.2)}100%{opacity:0;transform:rotate(var(--a)) translateY(-120px) rotate(45deg) scale(.4)}}
        @keyframes ccSheen{from{background-position:120% 0}to{background-position:-60% 0}}
        @keyframes ccRise{from{opacity:0;transform:translateY(30px) rotate(-8deg)}to{opacity:.9;transform:none}}
        @keyframes ccTick{0%{transform:scale(1)}40%{transform:scale(1.7);color:#fff}100%{transform:scale(1)}}
        @keyframes ccFill{from{width:var(--from)}}
        @media (prefers-reduced-motion:reduce){.chronoCrystal,.chronoCrystalCard,.chronoCrystalGem,.chronoCrystalGlow,.chronoCrystalBar i,.chronoCrystalRays,.chronoCrystalShards,.chronoAwakenCard,.chronoAwakenSheen,.chronoCatchUp,.chronoCrystalCount,.chronoCrystalActions{animation:none!important;transition:none!important}.chronoCrystalShards{display:none}}
      `}</style>
    </div>
  );
}
