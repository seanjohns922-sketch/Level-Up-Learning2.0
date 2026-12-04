// The pictures in the parent guide, drawn in the parent style. The children and their work are made up.
import Image from "next/image";
import type { ReactNode } from "react";
import GemIcon from "@/components/gems/GemIcon";
import { ChronoCrystal } from "@/components/chronorok/ChronoCrystalReveal";
import { ArrowDown, ArrowRight, Check, ChevronDown, Clock, Flag, Flame, KeyRound, Lock, MessageSquareOff, School, Send, Shield, Trophy, UserCheck, Volume2, X } from "lucide-react";
import { GETTING_THERE_PERCENT, GOING_WELL_PERCENT, SCORE_BAND_LABEL } from "@/lib/parent-realm-status";
import { getLiveRealmDefinitions } from "@/lib/realms/realm-registry";
import { REX_QUESTIONS } from "@/lib/rex";
import { formatStudentLevelLabel } from "@/lib/studentLevelLabel";
import { LESSON_XP, QUIZ_PASS_XP } from "@/lib/xp-rules";
import { GUIDE_PASS as PASS, type AnswerVisual } from "@/lib/parent-guide";

const LIME = "bg-[var(--reliq-lime)] text-[#121314]";

/* ---------- The 5 steps ---------- */

const EXAMPLE_LEVELS: Record<string, string> = { number: "Level 2", measurement: "Level 2", space: "Level 2", statistics: "Level 1" };

/** Like the level choice in Add a child. */
function LevelsPicture() {
  return <div className="grid gap-2 sm:grid-cols-2">{getLiveRealmDefinitions().map(({ realmId, name }) => {
    const level = EXAMPLE_LEVELS[realmId];
    return <div key={realmId} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3">
      <span className="font-bold text-slate-950">{name}</span>
      <span className={`flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-black ${level ? LIME : "border-2 border-slate-300 bg-white text-slate-600"}`}>{level ?? "Not yet"}<ChevronDown className="h-4 w-4" aria-hidden="true" /></span>
    </div>;
  })}</div>;
}

/** The real Level 2 Number Nexus RELIQ card. */
export function ReliqCardPicture({ small = false }: { small?: boolean }) {
  return <Image src="/cards/approved-2026-11-04-v1/number-nexus/numbot-builder-y2-front.webp" alt="Numbot Builder, a RELIQ card" width={1008} height={1408}
    sizes={small ? "80px" : "200px"} className={`shrink-0 rounded-xl shadow-xl ${small ? "h-32 w-auto" : "mx-auto h-auto w-full max-w-[180px]"}`} />;
}

function CheckPicture() {
  return <div className="mx-auto w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-lg">
    <div className="flex items-center justify-between text-sm font-bold text-slate-600"><span>Question 8 of 20</span><span className="grid h-9 w-9 place-items-center rounded-full bg-white"><Volume2 className="h-5 w-5" aria-hidden="true" /></span></div>
    <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200"><div className="h-full w-[40%] bg-[var(--reliq-lime)]" /></div>
    <p className="mt-7 text-center font-display text-4xl font-black">34 + 25 =</p>
    <div className="mx-auto mt-5 grid h-16 w-32 place-items-center rounded-xl border-2 border-[#121314] font-display text-3xl font-black">59</div>
    <div className={`mt-6 rounded-lg py-3 text-center font-black ${LIME}`}>Next</div>
  </div>;
}

const NEEDED_WEEKS = new Set([3, 4, 7, 9, 10]);

function PathPicture() {
  return <div>
    <ol className="grid grid-cols-4 gap-2 sm:gap-3">{Array.from({ length: 12 }, (_, index) => index + 1).map((week) => {
      const needed = NEEDED_WEEKS.has(week);
      return <li key={week} className={`grid place-items-center rounded-xl py-3 ${needed ? LIME : "border border-slate-200 bg-white text-slate-500"}`}>
        <span className="text-xs font-bold">Week</span><span className="font-display text-2xl font-black leading-tight">{week}</span>
        <span className="text-xs font-bold">{needed ? "To do" : "Not needed"}</span>
      </li>;
    })}</ol>
  </div>;
}

function Tile({ children, label, dark = false }: { children: ReactNode; label: string; dark?: boolean }) {
  return <div className="min-w-0 text-center">
    <div className={`grid aspect-square place-items-center rounded-xl font-display text-2xl font-black sm:text-3xl ${dark ? "bg-[#121314] text-[var(--reliq-lime)]" : "border border-slate-200 bg-white"}`}>{children}</div>
    <p className="mt-1.5 text-xs font-bold sm:text-sm">{label}</p>
  </div>;
}

/** Three lessons, then the quiz. */
function WeekPicture() {
  return <div className="mx-auto max-w-lg">
    <div className="grid grid-cols-4 gap-2 sm:gap-3">
      {[1, 2, 3].map((lesson) => <Tile key={lesson} label={`Lesson ${lesson}`}>{lesson}</Tile>)}
      <Tile label="Quiz" dark><Trophy className="h-8 w-8" aria-hidden="true" /></Tile>
    </div>
    <p className="mt-5 rounded-lg bg-lime-100 px-3 py-2.5 text-center font-bold text-lime-950">Quiz pass: {PASS.quiz} out of {PASS.quizTotal} ({PASS.quizPercent}%)</p>
  </div>;
}

function MoveUpPicture() {
  const radius = 52;
  const around = 2 * Math.PI * radius;
  return <div className="grid grid-cols-2 items-center gap-4 sm:gap-6">
    <div className="text-center">
      <ReliqCardPicture />
      <p className="mt-3 font-display text-sm font-black sm:text-base">RELIQ unlocked</p>
    </div>
    <div className="flex min-w-0 flex-col items-center gap-5">
    <div className="relative h-32 w-32 sm:h-36 sm:w-36">
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="60" cy="60" r={radius} fill="none" stroke="#E2E8F0" strokeWidth="12" />
        <circle cx="60" cy="60" r={radius} fill="none" stroke="var(--reliq-lime)" strokeWidth="12" strokeDasharray={`${(around * PASS.posttest) / 100} ${around}`} />
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center"><b className="font-display text-4xl font-black leading-none">{PASS.posttest}%</b><span className="mt-1 text-sm font-bold text-slate-600">to pass</span></div>
    </div>
    <div className="flex flex-col items-center gap-2 font-display font-black sm:flex-row sm:gap-3">
      <span className="whitespace-nowrap rounded-xl border border-slate-200 bg-white px-4 py-3">Level 2</span>
      <ArrowRight className="h-6 w-6 shrink-0 rotate-90 sm:rotate-0" aria-hidden="true" />
      <span className={`whitespace-nowrap rounded-xl px-4 py-3 ${LIME}`}>Level 3</span>
    </div>
    </div>
  </div>;
}

export const STEP_PICTURES: readonly (() => ReactNode)[] = [LevelsPicture, CheckPicture, PathPicture, WeekPicture, MoveUpPicture];

/* ---------- Pictures inside answers ---------- */

function SignIn() {
  const steps = ["Choose Student", "Choose Home", "Enter username and 4-digit password"];
  return <ol className="grid gap-2 sm:grid-cols-3">{steps.map((step, index) => <li key={step} className="flex items-center gap-3 rounded-xl bg-white p-3 font-bold text-slate-950">
    <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full font-black ${LIME}`}>{index + 1}</span><span className="leading-snug">{step}</span>
  </li>)}</ol>;
}

function Rows({ rows }: { rows: readonly { score: string; text: string; tone: string }[] }) {
  return <ul className="space-y-2">{rows.map(({ score, text, tone }) => <li key={score} className={`grid items-center gap-x-4 rounded-xl px-4 py-3 font-bold sm:grid-cols-[8.5rem_1fr] ${tone}`}>
    <span className="font-display font-black">{score}</span><span>{text}</span>
  </li>)}</ul>;
}

const GREEN = "bg-lime-100 text-lime-950";
const AMBER = "bg-amber-100 text-amber-950";
const ORANGE = "bg-orange-100 text-orange-950";

function PretestScores() {
  return <Rows rows={[
    { score: `${PASS.pretest}% or more`, text: "Moves up to the next level's pre-test", tone: GREEN },
    { score: `${PASS.gaps}–${PASS.pretest - 1}%`, text: "Works on the content they need", tone: AMBER },
    { score: `Under ${PASS.gaps}%`, text: "Does the whole level", tone: ORANGE },
  ]} />;
}

function Bands() {
  return <Rows rows={[
    { score: `${GOING_WELL_PERCENT}% or more`, text: SCORE_BAND_LABEL["going-well"], tone: GREEN },
    { score: `${GETTING_THERE_PERCENT}–${GOING_WELL_PERCENT - 1}%`, text: SCORE_BAND_LABEL["getting-there"], tone: AMBER },
    { score: `Under ${GETTING_THERE_PERCENT}%`, text: SCORE_BAND_LABEL["needs-practice"], tone: ORANGE },
  ]} />;
}

function Streak() {
  return <div className="flex flex-wrap items-center gap-2">
    {["Mon", "Tue", "Wed", "Thu", "Fri"].map((day) => <div key={day} className="grid w-12 place-items-center rounded-xl bg-orange-100 py-2 text-xs font-bold text-orange-950"><Flame className="mb-1 h-6 w-6 text-orange-600" aria-hidden="true" />{day}</div>)}
    <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
    <div className="flex items-center gap-2 rounded-xl bg-[#121314] px-3 py-3.5 font-bold text-white"><Shield className="h-6 w-6 text-[var(--reliq-lime)]" aria-hidden="true" />1 shield</div>
  </div>;
}

function Rewards() {
  const rewards: readonly [string, string, ReactNode][] = [
    ["Gems", "For milestones, like finishing lessons or keeping a streak.", <GemIcon key="gem" rarity="epic" cut="pear" size={96} />],
    ["RELIQS", "Characters to collect. They earn one for passing a post-test, from Ground to Level 6.", <Image key="card" src="/cards/approved-2026-11-04-v1/number-nexus/numbot-builder-y2-front.webp" alt="" width={1008} height={1408} sizes="110px" className="h-32 w-auto rounded-lg shadow-xl" />],
    ["Chrono Crystals", "One for each day they finish a lesson or do a weekly quiz, up to 100 a year.", <ChronoCrystal key="crystal" size={76} className="" />],
  ];
  return <ul className="grid gap-3 sm:grid-cols-3">{rewards.map(([name, text, picture]) => <li key={name} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
    <div className="grid h-40 place-items-center bg-[#121314]">{picture}</div>
    <div className="p-4"><h4 className="font-display font-black text-slate-950">{name}</h4><p className="mt-1 text-sm">{text}</p></div>
  </li>)}</ul>;
}

function World() {
  return <Image src="/images/guides/town.jpg" width={2200} height={1238} alt="A town built in a child's RELIQ world, with houses, roads, trees and a clock tower" sizes="(min-width: 1024px) 800px, 100vw" className="aspect-[2/1] w-full rounded-xl object-cover sm:aspect-[5/2]" />;
}

function Visible() {
  const lists = [
    { title: "Friends can see", Icon: Check, tone: "bg-white", items: ["First name and outfit", "Whether they're online", "How many things are in their world", "Results of their battles together", "Their world, if your child lets them visit", "Maybe their best Chronorok game scores"] },
    { title: "We don't show friends", Icon: X, tone: "bg-[#121314] text-white", items: ["Surname", "Username", "Level", "Learning results"] },
  ];
  return <div className="grid gap-3 sm:grid-cols-2">{lists.map(({ title, Icon, tone, items }) => <div key={title} className={`rounded-xl p-4 ${tone}`}>
    <h4 className="font-display font-black">{title}</h4>
    <ul className="mt-3 space-y-2">{items.map((item) => <li key={item} className="flex gap-2"><Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />{item}</li>)}</ul>
  </div>)}</div>;
}

/* ---------- More answer pictures ---------- */

/** Numbered steps across, or down on a phone. */
function Flow({ steps }: { steps: readonly { Icon: typeof Check; title: string; text?: string; dark?: boolean }[] }) {
  return <ol className="grid gap-2 sm:auto-cols-fr sm:grid-flow-col">{steps.map(({ Icon, title, text, dark }) => <li key={title} className={`flex items-start gap-3 rounded-xl p-3 sm:flex-col sm:p-4 ${dark ? "bg-[#121314] text-white" : "bg-white text-slate-950 shadow-sm"}`}>
    <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${dark ? "bg-white/10 text-[var(--reliq-lime)]" : LIME}`}><Icon className="h-5 w-5" aria-hidden="true" /></span>
    <span><b className="block font-display font-black leading-snug">{title}</b>{text ? <span className={`mt-0.5 block text-sm ${dark ? "text-white/75" : "text-slate-600"}`}>{text}</span> : null}</span>
  </li>)}</ol>;
}

/** A pretend piece of the parent screen. */
function Panel({ title, children }: { title: string; children: ReactNode }) {
  return <div className="mx-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-4 shadow-lg">
    <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-500">{title}</p>{children}
  </div>;
}

function Switch({ label, on }: { label: string; on: boolean }) {
  return <div className="flex min-h-12 items-center justify-between gap-3 border-t border-slate-100 first:border-0">
    <span className="font-bold text-slate-950">{label}</span>
    <span className={`flex h-7 w-12 items-center rounded-full p-1 ${on ? "justify-end bg-[var(--reliq-lime)]" : "bg-slate-300"}`}><span className="h-5 w-5 rounded-full bg-white shadow" /></span>
  </div>;
}

function Password() {
  return <Panel title="Login & placement">
    <p className="mt-3 text-sm text-slate-600">Username</p><p className="font-display text-xl font-black text-slate-950">mia.explorer</p>
    <div className="mt-3 flex gap-2" aria-hidden="true">{[1, 2, 3, 4].map((dot) => <span key={dot} className="grid h-12 w-12 place-items-center rounded-lg border-2 border-slate-300 text-2xl text-slate-950">•</span>)}</div>
    <div className={`mt-4 flex min-h-11 items-center justify-center gap-2 rounded-lg font-black ${LIME}`}><KeyRound className="h-5 w-5" aria-hidden="true" /> Change 4-digit password</div>
  </Panel>;
}

function Paused() {
  return <Flow steps={[
    { Icon: X, title: "10 wrong tries", text: "within 15 minutes" },
    { Icon: Clock, title: "Sign-in pauses", text: "for 15 minutes", dark: true },
    { Icon: Check, title: "Then try again", text: "with the right password" },
  ]} />;
}

function ReadAloud() {
  return <div className="grid gap-3 sm:grid-cols-2">
    <div className="rounded-xl bg-white p-4">
      <div className="flex items-center justify-between gap-3"><b className="font-display text-xl font-black text-slate-950">How many tens in 47?</b><span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ring-4 ring-lime-200 ${LIME}`}><Volume2 className="h-5 w-5" aria-hidden="true" /></span></div>
      <p className="mt-2 text-sm">Tap the speaker to hear a question.</p>
    </div>
    <div className="rounded-xl bg-white p-4"><Switch label="Auto Read" on /><p className="mt-1 text-sm">In their Profile, to hear every question.</p></div>
  </div>;
}

function ChooseLevel() {
  return <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
    <div className="flex-1 rounded-xl bg-white p-4 text-center"><p className="text-sm font-bold text-slate-600">School year</p><p className="font-display text-2xl font-black text-slate-950">Year 4</p></div>
    <ArrowRight className="mx-auto h-6 w-6 shrink-0 rotate-90 sm:rotate-0" aria-hidden="true" />
    <div className={`flex-1 rounded-xl p-4 text-center ${LIME}`}><p className="text-sm font-bold">Working at</p><p className="font-display text-2xl font-black">Level 3</p></div>
    <p className="rounded-xl bg-[#121314] p-4 text-center font-bold text-white sm:max-w-[13rem]">Unsure? Choose the lower level.</p>
  </div>;
}

function Alone() {
  const lists = [
    { title: "Please do", Icon: Check, tone: "bg-lime-100 text-lime-950", items: ["Find a quiet spot", "Let them use read-aloud", "Say well done at the end"] },
    { title: "Please don't", Icon: X, tone: "bg-[#121314] text-white", items: ["Give hints or answers", "Point at the right choice", "Rush them"] },
  ];
  return <div className="grid gap-3 sm:grid-cols-2">{lists.map(({ title, Icon, tone, items }) => <div key={title} className={`rounded-xl p-4 ${tone}`}>
    <h4 className="font-display font-black">{title}</h4>
    <ul className="mt-3 space-y-2">{items.map((item) => <li key={item} className="flex gap-2 font-bold"><Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />{item}</li>)}</ul>
  </div>)}</div>;
}

function EasyHard() {
  return <div className="grid gap-3 sm:grid-cols-2">
    <div className="rounded-xl bg-lime-100 p-4 text-lime-950"><b className="font-display text-lg font-black">Too easy</b><p className="mt-1">The pre-test moves them up a level.</p><p className="mt-3 flex items-center gap-2 font-display font-black">Level 3 <ArrowRight className="h-5 w-5" aria-hidden="true" /> Level 4</p></div>
    <div className="rounded-xl bg-[#121314] p-4 text-white"><b className="font-display text-lg font-black">Too hard</b><p className="mt-1 text-white/85">Choose a lower level in Login &amp; placement.</p><p className="mt-3 flex items-center gap-2 text-sm font-bold text-white/75"><Lock className="h-4 w-4 text-[var(--reliq-lime)]" aria-hidden="true" /> Locked after their first lesson, quiz or post-test</p></div>
  </div>;
}

const LEVEL_STEPS = ["Ground", "1", "2", "3", "4", "5", "6", "7", "8"];
const FIRST_LEVEL: Record<string, number> = { statistics: 1, pattern: 3, chance: 3 };

function RealmStarts() {
  return <div className="overflow-x-auto"><table className="w-full min-w-[19rem] border-separate border-spacing-1 text-center text-xs sm:text-sm">
    <thead><tr><th className="text-left font-bold text-slate-600">Realm</th>{LEVEL_STEPS.map((level) => <th key={level} className="font-bold text-slate-600">{level === "Ground" ? "G" : level}</th>)}</tr></thead>
    <tbody>{getLiveRealmDefinitions().map(({ realmId, name }) => {
      const first = FIRST_LEVEL[realmId] ?? 0;
      return <tr key={realmId}><th className="pr-1 text-left font-bold leading-tight text-slate-950">{name}</th>
        {LEVEL_STEPS.map((level, index) => <td key={level} className={`h-8 min-w-5 rounded-md ${index === first ? "bg-[#121314] text-[var(--reliq-lime)]" : index > first ? "bg-[var(--reliq-lime)]" : "bg-white"}`}>{index === first ? <Flag className="mx-auto h-4 w-4" aria-label="Starts here" /> : null}</td>)}
      </tr>;
    })}</tbody>
  </table>
  <p className="mt-2 flex items-center gap-2 text-sm font-bold text-slate-600"><Flag className="h-4 w-4" aria-hidden="true" /> Where each realm starts. G is Ground.</p></div>;
}

function QuizRetry() {
  return <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
    <div className="flex-1 rounded-xl bg-orange-100 p-4 text-center text-orange-950"><p className="font-display text-3xl font-black">{PASS.quiz - 2}/{PASS.quizTotal}</p><p className="font-bold">Not yet</p></div>
    <ArrowRight className="mx-auto h-6 w-6 shrink-0 rotate-90 sm:rotate-0" aria-hidden="true" />
    <div className="flex-1 rounded-xl bg-white p-4 text-center"><p className="font-display text-lg font-black text-slate-950">Go over the lessons</p><p className="text-sm">if they&apos;d like to</p></div>
    <ArrowRight className="mx-auto h-6 w-6 shrink-0 rotate-90 sm:rotate-0" aria-hidden="true" />
    <div className={`flex-1 rounded-xl p-4 text-center ${LIME}`}><p className="font-display text-3xl font-black">{PASS.quiz}/{PASS.quizTotal}</p><p className="font-bold">Passed</p></div>
  </div>;
}

function PosttestOpens() {
  return <div className="flex flex-wrap items-center gap-2">
    {[3, 4, 7, 9, 10].map((week) => <span key={week} className={`grid h-14 w-14 place-items-center rounded-xl font-display font-black ${LIME}`}><Check className="h-4 w-4" aria-hidden="true" />{week}</span>)}
    <ArrowRight className="h-6 w-6 shrink-0" aria-hidden="true" />
    <span className="flex min-h-14 items-center gap-2 rounded-xl bg-[#121314] px-4 font-display font-black text-white"><Trophy className="h-5 w-5 text-[var(--reliq-lime)]" aria-hidden="true" /> Post-test · 20 questions</span>
  </div>;
}

function AfterPosttest() {
  return <div className="grid gap-3 sm:grid-cols-2">
    <div className="flex gap-4 rounded-xl bg-lime-100 p-4 text-lime-950">
      <ReliqCardPicture small />
      <div><b className="font-display text-2xl font-black">{PASS.posttest}% or more</b><ul className="mt-2 space-y-1 font-bold"><li>RELIQ unlocked</li><li>Next level, Week 1</li><li>No new pre-test</li></ul></div>
    </div>
    <div className="rounded-xl bg-[#121314] p-4 text-white">
      <b className="font-display text-2xl font-black">Under {PASS.posttest}%</b>
      <div className="mt-3 grid grid-cols-6 gap-1" aria-hidden="true">{Array.from({ length: 12 }, (_, index) => <span key={index} className="h-6 rounded bg-[var(--reliq-lime)]" />)}</div>
      <p className="mt-3 font-bold">Every week opens. Practise anything, then try again any time.</p>
    </div>
  </div>;
}

function Skip() {
  const weeks = [{ week: 3, label: "Skipped", tone: "bg-[#121314] text-[var(--reliq-lime)]" }, { week: 7, label: "Up next", tone: `${LIME} ring-4 ring-lime-200` }, { week: 10, label: "To do", tone: "border border-slate-200 bg-white text-slate-950" }];
  return <div><div className="flex flex-wrap items-center gap-2">{weeks.map(({ week, label, tone }, index) => <div key={week} className="flex items-center gap-2">
    {index ? <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" /> : null}
    <span className={`grid w-24 place-items-center rounded-xl py-3 ${tone}`}><span className="text-xs font-bold">Week</span><span className="font-display text-2xl font-black leading-tight">{week}</span><span className="text-xs font-bold">{label}</span></span>
  </div>)}</div>
  <p className="mt-3 text-sm font-bold text-slate-600">Example: a child who needs Weeks 3, 7 and 10.</p></div>;
}

function ThisWeek() {
  const days = [["Mon", 3], ["Tue", 0], ["Wed", 2], ["Thu", 4], ["Fri", 1], ["Sat", 0], ["Sun", 0]] as const;
  return <div className="rounded-2xl bg-[#121314] p-4 text-white sm:p-5">
    <p className="font-display text-lg font-black">Mia this week</p>
    <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">{[["Minutes", "84"], ["Avg score", "82%"], ["Streak", "4 days"], ["Gems", "3"]].map(([label, value]) => <div key={label} className="border-l-2 border-[var(--reliq-lime)] pl-3"><dt className="text-xs text-white/70">{label}</dt><dd className="font-display text-2xl font-black">{value}</dd></div>)}</dl>
    <div className="mt-4 grid grid-cols-7 gap-1.5" aria-hidden="true">{days.map(([day, done]) => <div key={day} className="text-center"><div className="flex h-16 items-end rounded-md bg-white/10"><span className="w-full rounded-md bg-[var(--reliq-lime)]" style={{ height: `${done * 25}%` }} /></div><span className="text-xs text-white/70">{day}</span></div>)}</div>
  </div>;
}

function RealmLevels() {
  const levels: Record<string, string> = { number: "Prep", measurement: "Year 1", space: "Year 2", statistics: "Year 1" };
  return <ul className="grid gap-2 sm:grid-cols-2">{getLiveRealmDefinitions().filter(({ realmId }) => levels[realmId]).map(({ realmId, name }) => <li key={realmId} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 pr-4">
    <span className="flex-1 font-bold text-slate-950">{name}</span><span className={`rounded px-2 py-0.5 font-black ${LIME}`}>{formatStudentLevelLabel(levels[realmId]!)}</span>
  </li>)}</ul>;
}

function Xp() {
  return <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
    {[["Lesson finished", LESSON_XP], ["Weekly quiz passed", QUIZ_PASS_XP]].map(([label, xp]) => <div key={label} className="rounded-xl bg-[#121314] p-4 text-white"><p className="font-display text-3xl font-black text-[var(--reliq-lime)]">+{xp} XP</p><p className="mt-1 font-bold">{label}</p><p className="text-sm text-white/70">The first time</p></div>)}
    <div className="col-span-2 rounded-xl bg-white p-4 sm:col-span-1"><p className="font-display text-lg font-black text-slate-950">Spend it</p><p className="mt-1">on things for their world</p></div>
  </div>;
}

function Rex() {
  return <Flow steps={[
    { Icon: Send, title: "You send Rex", text: "or their school does" },
    { Icon: Trophy, title: `${REX_QUESTIONS} correct answers`, text: "tame him" },
    { Icon: Check, title: "He goes home", text: "once tamed, or you call him back", dark: true },
  ]} />;
}

function Requests() {
  return <Flow steps={[
    { Icon: KeyRound, title: "Share their friend code", text: "only with people you both know" },
    { Icon: Send, title: "A request arrives", text: "from someone with the code" },
    { Icon: UserCheck, title: "Your child decides", text: "accept or decline", dark: true },
  ]} />;
}

function NoChat() {
  return <div className="flex flex-wrap items-center gap-4 rounded-xl bg-[#121314] p-5 text-white">
    <MessageSquareOff className="h-12 w-12 shrink-0 text-[var(--reliq-lime)]" aria-hidden="true" />
    <div><b className="font-display text-2xl font-black">No chat anywhere</b><p className="mt-1 text-white/80">Not with friends, in battles or on world visits.</p></div>
  </div>;
}

function FriendSwitches() {
  return <Panel title="Friends"><div className="mt-2"><Switch label="Friends and visits" on={false} /><Switch label="Friend battles" on={false} /></div></Panel>;
}

function LinkChild() {
  return <Panel title="Link a child">
    <p className="mt-3 text-sm text-slate-600">Explorer Code</p><p className="rounded-lg border-2 border-slate-300 px-3 py-2 font-display text-xl font-black text-slate-950">RLQ-7K4P</p>
    <p className="mt-3 text-sm text-slate-600">4-digit password</p><p className="rounded-lg border-2 border-slate-300 px-3 py-2 text-xl tracking-[0.4em] text-slate-950">••••</p>
    <div className={`mt-4 flex min-h-11 items-center justify-center rounded-lg font-black ${LIME}`}>Link child</div>
  </Panel>;
}

function SchoolManages() {
  const lists = [
    { title: "The school manages", Icon: School, tone: "bg-[#121314] text-white", items: ["Password", "Levels and pre-tests", "Skipped weeks"] },
    { title: "You can still", Icon: Check, tone: "bg-lime-100 text-lime-950", items: ["See their progress", "Send Rex", "Change friend and battle settings"] },
  ];
  return <div className="grid gap-3 sm:grid-cols-2">{lists.map(({ title, Icon, tone, items }) => <div key={title} className={`rounded-xl p-4 ${tone}`}>
    <h4 className="font-display font-black">{title}</h4>
    <ul className="mt-3 space-y-2">{items.map((item) => <li key={item} className="flex gap-2 font-bold"><Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />{item}</li>)}</ul>
  </div>)}</div>;
}

function JoinSchool() {
  return <div className="flex flex-col items-center gap-2 sm:flex-row">
    <div className="w-full flex-1 rounded-xl bg-white p-4 text-center"><p className="text-sm font-bold text-slate-600">Give the school</p><p className="font-display text-xl font-black text-slate-950">RLQ-7K4P</p></div>
    <ArrowDown className="h-6 w-6 shrink-0 sm:-rotate-90" aria-hidden="true" />
    <div className={`w-full flex-1 rounded-xl p-4 text-center ${LIME}`}><p className="font-display text-xl font-black">Same account</p><p className="text-sm font-bold">Progress and rewards stay</p></div>
  </div>;
}

export const ANSWER_PICTURES: Record<AnswerVisual, () => ReactNode> = {
  "sign-in": SignIn, "pretest-scores": PretestScores, week: WeekPicture, bands: Bands, streak: Streak, rewards: Rewards, world: World, visible: Visible,
  password: Password, paused: Paused, "read-aloud": ReadAloud, "choose-level": ChooseLevel, alone: Alone, "easy-hard": EasyHard,
  "realm-starts": RealmStarts, "quiz-retry": QuizRetry, "posttest-opens": PosttestOpens, "after-posttest": AfterPosttest, skip: Skip,
  "this-week": ThisWeek, "realm-levels": RealmLevels, xp: Xp, rex: Rex, requests: Requests, "no-chat": NoChat,
  "friend-switches": FriendSwitches, "link-child": LinkChild, "school-manages": SchoolManages, "join-school": JoinSchool,
};
