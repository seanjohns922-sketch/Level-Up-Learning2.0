"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Check, Flame, Lock, MessageSquareOff, Play, Shield, Swords, Trophy, Volume2, X } from "lucide-react";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import { ChronoCrystal } from "@/components/chronorok/ChronoCrystalReveal";
import GemIcon from "@/components/gems/GemIcon";
import { ASSESSMENT_THRESHOLDS as T } from "@/lib/assessment-rules";
import { BREAK_ICONS } from "@/components/brain-breaks/icons";
import { breakDef, type BreakId } from "@/lib/brain-breaks/catalogue";
import { CHRONOROK_OPEN_DAYS, CRYSTALS_TO_AWAKEN } from "@/lib/chronorok";
import { STREAK_REWARDS, STREAK_SHIELD_LIMIT } from "@/lib/learning-streak";
import { WEEKLY_QUIZ_QUESTION_COUNT } from "@/lib/weekly-quiz-contract";
import { LESSON_XP, QUIZ_PASS_XP } from "@/lib/xp-rules";

const QUIZ_PASS = Math.ceil((WEEKLY_QUIZ_QUESTION_COUNT * T.weeklyQuizPassPercent) / 100);
const VIOLET = "#C94DF2";

type Card = { title: string; text: string; picture: () => ReactNode };

const CARDS: readonly Card[] = [
  { title: "Welcome, Explorer!", text: "The Fog of Forgetfulness and its villains have hidden the RELIQS. Learn maths to clear the fog and wake them up!", picture: Welcome },
  { title: "Pick a realm", text: "Each realm is a different kind of maths. Start with any realm that's open.", picture: Realms },
  { title: "Do your week", text: `Do 3 lessons, then the quiz. Get ${QUIZ_PASS} out of ${WEEKLY_QUIZ_QUESTION_COUNT} to open the next week.`, picture: Week },
  { title: "Brain breaks", text: "When the Fog makes your brain foggy, a brain break pops up in your lesson. Play a quick game, move with your explorer or breathe. Then back to the lesson!", picture: BrainBreaks },
  { title: "Wake a RELIQ", text: `At the end of a level, take the post-test. Get ${T.posttestPassPercent}% to wake a RELIQ and go up a level!`, picture: Reliq },
  { title: "Earn XP and gems", text: `Every lesson and quiz earns XP. Big moments earn gems to collect.`, picture: Rewards },
  { title: "Keep your streak", text: `Learn on school days to grow your streak. Weekends don't break it. Every 5 days you get a shield that saves a missed day.`, picture: Streaks },
  { title: "Wake your Chronorok", text: `Learn on a day to earn a Chrono Crystal. After ${CHRONOROK_OPEN_DAYS} days, the Chronorok games open. Get ${CRYSTALS_TO_AWAKEN} in a year to wake your Chronorok!`, picture: Chronorok },
  { title: "Build your world", text: "Spend your XP on houses, roads, trees and more. Then go and explore!", picture: World },
  { title: "Friends and battles", text: "Battle your friends with maths. Only share your friend code with people you know.", picture: Friends },
  { title: "You're ready!", text: "Stuck on a question? Tap the speaker to hear it. Now let's wake some RELIQS!", picture: Ready },
];

/**
 * The kids' "How to play": short picture cards about the story, lessons, tests,
 * rewards, their world and friends. Opens from the ? button in the hub, and once
 * straight after the intro film (afterIntro), before their pre-tests.
 */
export default function HowToPlay({ afterIntro = false }: { afterIntro?: boolean }) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const card = CARDS[index]!;
  const last = index === CARDS.length - 1;
  const Picture = card.picture;

  /** On to /home (their pre-test) after the intro; otherwise back to where they opened it, or the hub. */
  function leave() {
    if (afterIntro) router.replace("/home");
    else if (window.history.length > 1) router.back();
    else router.push("/world");
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") setIndex((value) => Math.min(CARDS.length - 1, value + 1));
      if (event.key === "ArrowLeft") setIndex((value) => Math.max(0, value - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return <main className="relative min-h-screen overflow-hidden bg-[#0B0B0E] text-white">
    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_28%_45%,rgba(201,77,242,0.16),transparent_55%),linear-gradient(180deg,rgba(11,11,14,0.35),rgba(11,11,14,0.96))]" />

    <div className="relative z-10 mx-auto flex min-h-screen max-w-6xl flex-col px-4 py-5 sm:px-8">
      <header className="flex items-center gap-4">
        <Image src="/brand/reliq-logo-on-dark.png" alt="RELIQ" width={360} height={110} priority className="h-8 w-auto" />
        <span className="rounded-full bg-white/10 px-3 py-1 text-sm font-black uppercase tracking-[0.14em] text-white/80">How to play</span>
        <button type="button" onClick={leave} aria-label="Close How to play" title="Close" className="ml-auto grid h-12 w-12 place-items-center rounded-2xl border-2 border-white/25 bg-white/5 hover:bg-white/10"><X className="h-6 w-6" aria-hidden="true" /></button>
      </header>

      <div className="grid flex-1 items-center gap-6 py-6 lg:grid-cols-[1.15fr_1fr] lg:gap-12">
        <div key={`picture-${index}`} className="grid min-h-[16rem] place-items-center [animation:howToPlayIn_.45s_ease_both]"><Picture /></div>
        <section key={`text-${index}`} className="rounded-[28px] border-2 border-[#C94DF2]/70 bg-[#141418]/95 p-6 shadow-[0_20px_60px_rgba(0,0,0,0.6)] backdrop-blur-md sm:p-8 [animation:howToPlayIn_.45s_.08s_ease_both]">
          <p className="text-sm font-black uppercase tracking-[0.16em] text-[#E9A8FF]">{index + 1} of {CARDS.length}</p>
          <h1 className="mt-2 font-display text-4xl font-black leading-tight sm:text-5xl">{card.title}</h1>
          <p className="mt-4 text-xl font-semibold leading-relaxed text-white/90 sm:text-2xl sm:leading-relaxed">{card.text}</p>
          <ReadAloudBtn text={`${card.title}. ${card.text}`} label="Read to me" className="mt-6 !min-h-12 !border-[#C94DF2] !bg-[#C94DF2]/20 !px-5 !text-lg !text-white" />
        </section>
      </div>

      <footer className="flex items-center gap-3 pb-2">
        <button type="button" aria-label="Back" disabled={!index} onClick={() => setIndex(index - 1)} className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl border-2 border-white/30 bg-white/5 disabled:opacity-30"><ArrowLeft className="h-7 w-7" aria-hidden="true" /></button>
        <ol className="mx-auto flex min-w-0 gap-1.5 sm:gap-2" aria-label="Cards">{CARDS.map(({ title }, dot) => <li key={title}>
          <button type="button" aria-label={`Card ${dot + 1}: ${title}`} aria-current={dot === index ? "step" : undefined} onClick={() => setIndex(dot)} className={`h-3.5 rounded-full transition-all ${dot === index ? "w-7 bg-[#C94DF2] sm:w-10" : dot < index ? "w-3 bg-white/70 sm:w-3.5" : "w-3 bg-white/25 sm:w-3.5"}`} />
        </li>)}</ol>
        <button type="button" onClick={() => (last ? leave() : setIndex(index + 1))} className="flex h-16 min-w-[7.5rem] shrink-0 items-center justify-center gap-2 rounded-2xl px-5 sm:min-w-[11rem] sm:px-6 font-display text-xl font-black shadow-[inset_0_2px_0_rgba(255,255,255,0.3),inset_0_-4px_0_rgba(0,0,0,0.25)]" style={{ background: `linear-gradient(135deg, ${VIOLET}, #8C2EAC)` }}>
          {last ? <><Play className="h-6 w-6 fill-current" aria-hidden="true" /> Let&apos;s go!</> : <>Next <ArrowRight className="h-6 w-6" aria-hidden="true" /></>}
        </button>
      </footer>
    </div>
    <style>{`@keyframes howToPlayIn{from{opacity:0;transform:translateY(14px) scale(.98)}to{opacity:1;transform:none}}`}</style>
  </main>;
}

/* ---------- Pictures ---------- */

function Glow({ children }: { children: ReactNode }) {
  return <div className="relative grid place-items-center"><div className="absolute inset-[14%] rounded-full bg-[#C94DF2]/20 blur-3xl" />{children}</div>;
}

function Welcome() {
  return <Glow><Image src="/intro/art/numbot.png" alt="Numbot waves hello" width={560} height={560} priority className="relative w-[min(26rem,80vw)] drop-shadow-[0_20px_40px_rgba(0,0,0,0.6)]" /></Glow>;
}

const REALMS = [["number-nexus", "Number Nexus"], ["measurelands", "Measurelands"], ["starpath", "Starpath"], ["statistica", "Statistica"], ["pattern-peaks", "Pattern Peaks"], ["chance-hollow", "Chance Hollow"]] as const;

function Realms() {
  return <div className="grid w-full max-w-xl grid-cols-3 gap-3">{REALMS.map(([slug, name], index) => <div key={slug} className="relative aspect-[3/4] overflow-hidden rounded-2xl border-2 border-white/20 shadow-xl" style={{ transform: `rotate(${(index % 3 - 1) * 2}deg)` }}>
    <Image src={`/intro/art/card-${slug}.jpg`} alt="" fill sizes="180px" className="object-cover" />
    <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-2 pt-8 text-center font-display text-sm font-black sm:text-base">{name}</span>
  </div>)}</div>;
}

function Week() {
  const steps = [{ label: "Lesson 1", done: true }, { label: "Lesson 2", done: true }, { label: "Lesson 3", done: false }];
  return <div className="w-full max-w-xl">
    <div className="grid grid-cols-4 gap-3">
      {steps.map(({ label, done }, index) => <div key={label} className={`grid aspect-[3/4] place-items-center rounded-2xl border-2 p-2 text-center ${done ? "border-[#C94DF2] bg-[#C94DF2]/30" : "border-white/40 bg-white/10 ring-4 ring-[#C94DF2]/40"}`}>
        <span className={`grid h-14 w-14 place-items-center rounded-full font-display text-3xl font-black ${done ? "bg-[#C94DF2]" : "bg-white text-[#0B0B0E]"}`}>{done ? <Check className="h-8 w-8" strokeWidth={3.5} aria-hidden="true" /> : index + 1}</span>
        <span className="font-black">{label}</span>
      </div>)}
      <div className="grid aspect-[3/4] place-items-center rounded-2xl border-2 border-amber-300/70 bg-amber-300/15 p-2 text-center">
        <Trophy className="h-12 w-12 text-amber-300" aria-hidden="true" /><span className="font-black">Quiz</span>
      </div>
    </div>
    <div className="mt-5 flex items-center justify-center gap-3 rounded-2xl bg-white/10 p-3 font-display text-xl font-black">
      <span className="text-amber-300">{QUIZ_PASS}/{WEEKLY_QUIZ_QUESTION_COUNT}</span><ArrowRight className="h-6 w-6" aria-hidden="true" /><Lock className="h-6 w-6 text-white/60" aria-hidden="true" /> Next week opens!
    </div>
  </div>;
}

const SHOWN_BREAKS: BreakId[] = ["firefly-jar", "copy-the-explorer", "freeze-dance", "fog-guard", "comet-hop", "balloon-breathing"];

function BrainBreaks() {
  return <div className="grid w-full max-w-xl grid-cols-3 gap-3">{SHOWN_BREAKS.map((id, index) => {
    const Icon = BREAK_ICONS[id];
    return <div key={id} className="flex flex-col items-center gap-2 rounded-2xl border-2 border-[#a78bfa]/60 bg-[#141418]/80 p-3 text-center shadow-[0_0_24px_rgba(124,58,237,0.35)]" style={{ transform: `rotate(${(index % 3 - 1) * 3}deg)` }}>
      <span className="grid h-20 w-20 place-items-center rounded-full bg-[radial-gradient(circle,rgba(124,58,237,0.55),transparent_70%)] text-[#ffd76a]" aria-hidden="true"><Icon className="h-11 w-11" strokeWidth={2.2} /></span>
      <b className="font-display text-sm font-black leading-tight sm:text-base">{breakDef(id).title}</b>
    </div>;
  })}</div>;
}

function Reliq() {
  return <div className="flex items-center gap-6">
    <div className="grid h-36 w-36 shrink-0 place-items-center rounded-full border-[10px] border-[#C94DF2] bg-[#141418] shadow-[0_0_40px_rgba(201,77,242,0.6)] sm:h-44 sm:w-44">
      <span className="text-center font-display font-black leading-none"><span className="block text-5xl sm:text-6xl">{T.posttestPassPercent}%</span><span className="text-base text-white/80">to pass</span></span>
    </div>
    <ArrowRight className="h-10 w-10 shrink-0 text-[#E9A8FF]" aria-hidden="true" />
    <Glow><Image src="/cards/approved-2026-11-04-v1/number-nexus/numbot-builder-y2-front.webp" alt="Numbot Builder RELIQ card" width={1008} height={1408} className="relative w-[min(14rem,38vw)] rotate-3 rounded-2xl shadow-[0_0_50px_rgba(201,77,242,0.7)]" /></Glow>
  </div>;
}

function Rewards() {
  const items: readonly [ReactNode, string, string][] = [
    [<span key="xp" className="font-display text-4xl font-black text-[#C9F55B]">+{LESSON_XP}</span>, "XP", `every lesson · +${QUIZ_PASS_XP} for a quiz`],
    [<GemIcon key="gem" rarity="epic" cut="pear" size={84} />, "Gems", "for big moments"],
  ];
  return <div className="grid w-full max-w-md grid-cols-2 gap-3">{items.map(([icon, name, text]) => <div key={name} className="flex flex-col items-center gap-2 rounded-2xl border-2 border-white/15 bg-white/10 p-4 text-center">
    <div className="grid h-24 place-items-center">{icon}</div><b className="font-display text-xl font-black">{name}</b><span className="text-sm font-bold text-white/75">{text}</span>
  </div>)}</div>;
}

function Streaks() {
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri"];
  return <div className="w-full max-w-xl space-y-4">
    <div className="flex items-center gap-4">
      <div className="relative grid h-32 w-28 shrink-0 place-items-center"><Flame className="absolute h-32 w-32 text-orange-500" fill="currentColor" aria-hidden="true" /><span className="relative mt-6 font-display text-4xl font-black">5</span></div>
      <div className="grid flex-1 grid-cols-5 gap-2">{days.map((day) => <div key={day} className="grid place-items-center gap-1 rounded-xl border-2 border-orange-400/60 bg-orange-500/15 py-2 text-xs font-black"><Flame className="h-6 w-6 text-orange-400" fill="currentColor" aria-hidden="true" />{day}</div>)}</div>
    </div>
    <div className="flex flex-wrap items-center gap-2">
      <span className="flex items-center gap-2 rounded-xl border-2 border-sky-300/60 bg-sky-400/15 px-3 py-2 font-black"><Shield className="h-6 w-6 text-sky-300" fill="currentColor" aria-hidden="true" /> Shield (hold {STREAK_SHIELD_LIMIT})</span>
      {STREAK_REWARDS.map(({ day, xp }) => <span key={day} className="rounded-xl border-2 border-white/15 bg-white/5 px-3 py-2 text-center text-sm font-black leading-tight"><span className="block text-white/70">Day {day}</span><span className="text-[#C9F55B]">+{xp} XP</span></span>)}
    </div>
  </div>;
}

const CHRONOROK_CARDS = ["ember-y1", "current-y3", "blaze-y5"];

function Chronorok() {
  const crystals = 37;
  return <div className="w-full max-w-xl space-y-5">
    <div className="flex items-end justify-center">{CHRONOROK_CARDS.map((card, index) => <Image key={card} src={`/cards/chronorok-2026-11-04-v1/chronorok-${card}-front.webp`} alt="" width={1008} height={1408}
      className={`w-[30%] max-w-[10rem] rounded-xl shadow-2xl ${index === 1 ? "z-10 -mx-3 mb-3 shadow-[0_0_40px_rgba(255,201,74,0.5)]" : index ? "rotate-6" : "-rotate-6"}`} />)}</div>
    <div className="flex items-center gap-3 rounded-2xl border-2 border-white/15 bg-white/5 p-3">
      <ChronoCrystal size={40} className="shrink-0" />
      <div className="flex-1"><div className="flex justify-between font-black"><span>Chrono Crystals</span><span className="text-amber-300">{crystals} / {CRYSTALS_TO_AWAKEN}</span></div>
        <div className="mt-2 h-4 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-amber-300 to-orange-500" style={{ width: `${crystals}%` }} /></div></div>
    </div>
  </div>;
}

function World() {
  return <div className="relative w-full max-w-2xl">
    <Image src="/images/guides/town.jpg" width={2200} height={1238} alt="A town built in RELIQ, with houses, roads and a clock tower" sizes="(min-width: 1024px) 640px, 100vw" className="aspect-[16/10] w-full rounded-3xl border-4 border-white/20 object-cover shadow-2xl" />
    <span className="absolute -bottom-4 -right-2 rounded-2xl bg-[#C9F55B] px-4 py-2 font-display text-2xl font-black text-[#0B0B0E] shadow-xl">Spend XP!</span>
  </div>;
}

function Friends() {
  return <div className="grid w-full max-w-xl gap-3">
    <div className="flex items-center justify-center gap-4">
      <Image src="/intro/art/hero-starpath.webp" alt="" width={520} height={633} className="h-48 w-auto drop-shadow-xl sm:h-56" />
      <Swords className="h-14 w-14 shrink-0 text-amber-300" aria-hidden="true" />
      <Image src="/intro/art/hero-measurelands.webp" alt="" width={520} height={633} className="h-48 w-auto -scale-x-100 drop-shadow-xl sm:h-56" />
    </div>
    <div className="flex items-center gap-3 rounded-2xl border-2 border-white/15 bg-white/10 p-3 font-bold"><MessageSquareOff className="h-8 w-8 shrink-0 text-[#E9A8FF]" aria-hidden="true" />No chatting, just maths battles!</div>
  </div>;
}

function Ready() {
  return <div className="flex items-end gap-4">
    <div className="grid h-28 w-28 place-items-center rounded-full bg-[#C94DF2] shadow-[0_0_40px_rgba(201,77,242,0.7)] sm:h-36 sm:w-36"><Volume2 className="h-14 w-14 sm:h-20 sm:w-20" aria-hidden="true" /></div>
    <Glow><Image src="/intro/art/chronorok.png" alt="Chronorok" width={560} height={373} className="relative w-[min(24rem,60vw)] drop-shadow-[0_20px_40px_rgba(0,0,0,0.6)]" /></Glow>
  </div>;
}
