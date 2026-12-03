"use client";

import { useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { ArrowLeft, ArrowRight, BookOpen, ChartColumn, Gem, KeyRound, LifeBuoy, RotateCcw, School, Search, ShieldCheck, SlidersHorizontal, Trophy, X, type LucideIcon } from "lucide-react";
import { supportMailto } from "@/lib/contact";
import { GUIDE_SECTIONS, GUIDE_STEPS, type GuideQuestion, type GuideSectionId } from "@/lib/parent-guide";
import { ANSWER_PICTURES, ReliqCardPicture, STEP_PICTURES } from "@/components/parent/guide/GuidePictures";

const FOCUS = "focus-visible:!outline-2 focus-visible:!outline-offset-2 focus-visible:!outline-[#121314]";

/**
 * The parent "How it works" guide: 5 steps, then every question by topic or
 * search. Opening a topic hides the steps and shows all its answers in full.
 */
export default function ParentGuide() {
  const [sectionId, setSectionId] = useState<GuideSectionId | null>(null);
  return <div className="mx-auto max-w-5xl space-y-10">
    {sectionId ? null : <div className="space-y-5">
      <div><h1 className="font-display text-3xl font-black sm:text-4xl">How RELIQ works</h1><p className="mt-2 text-lg text-slate-600">See how your child learns, in 5 quick steps.</p></div>
      <Steps />
    </div>}
    <Answers sectionId={sectionId} onSection={setSectionId} />
  </div>;
}

function Steps() {
  const [index, setIndex] = useState(0);
  const step = GUIDE_STEPS[index]!;
  const Picture = STEP_PICTURES[index]!;
  const last = index === GUIDE_STEPS.length - 1;
  return <section aria-label="RELIQ in 5 steps" className="overflow-hidden rounded-3xl bg-[#121314] text-white">
    <ol className="grid grid-cols-5 px-2 pt-5 sm:px-6 sm:pt-7">{GUIDE_STEPS.map(({ short }, number) => {
      const reached = number <= index;
      return <li key={short} className="relative">
        {number ? <span aria-hidden="true" className={`absolute right-1/2 top-[21px] h-1 w-full ${reached ? "bg-[var(--reliq-lime)]" : "bg-[#3A3D3A]"}`} /> : null}
        <button type="button" aria-current={number === index ? "step" : undefined} onClick={() => setIndex(number)} className="relative z-10 flex w-full flex-col items-center gap-2 rounded-lg pb-2 focus-visible:!outline-2 focus-visible:!outline-white">
          <span className={`grid h-11 w-11 place-items-center rounded-full font-display text-lg font-black ${reached ? "bg-[var(--reliq-lime)] text-[#121314]" : "bg-[#3A3D3A] text-white"} ${number === index ? "ring-4 ring-white/30" : ""}`}>{number + 1}</span>
          <span className={`text-center text-xs font-bold leading-tight sm:text-sm ${number === index ? "text-white" : "text-white/70"}`}>{short}</span>
        </button>
      </li>;
    })}</ol>
    <div className="grid lg:grid-cols-[2fr_3fr]">
      <div className="flex flex-col p-5 sm:p-8">
        <div aria-live="polite" className="lg:my-auto">
          <h2 className="font-display text-3xl font-black text-balance sm:text-4xl">{step.title}</h2>
          <p className="mt-4 text-lg leading-relaxed text-white/85 sm:text-xl sm:leading-relaxed">{step.text}</p>
        </div>
        <div className="mt-6 flex gap-3">
          {index ? <button type="button" aria-label="Previous step" onClick={() => setIndex(index - 1)} className="grid h-12 w-12 place-items-center rounded-lg border-2 border-white/40 hover:border-white focus-visible:!outline-2 focus-visible:!outline-white"><ArrowLeft className="h-5 w-5" aria-hidden="true" /></button> : null}
          <button type="button" onClick={() => setIndex(last ? 0 : index + 1)} className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-[var(--reliq-lime)] px-5 font-black text-[#121314] focus-visible:!outline-2 focus-visible:!outline-offset-2 focus-visible:!outline-white">{last ? <><RotateCcw className="h-5 w-5" aria-hidden="true" /> Start again</> : <>Next step <ArrowRight className="h-5 w-5" aria-hidden="true" /></>}</button>
        </div>
      </div>
      <div className="m-2 flex flex-col rounded-2xl bg-[#F4F4F1] p-4 text-slate-950 sm:m-3 sm:p-6 lg:min-h-[23rem]">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-600">Example</p>
        <div className="my-auto pt-3"><Picture /></div>
      </div>
    </div>
  </section>;
}

const TOPIC_ICONS: Record<GuideSectionId, LucideIcon> = { start: KeyRound, levels: SlidersHorizontal, learning: BookOpen, progress: ChartColumn, rewards: Gem, friends: ShieldCheck, school: School };
const PREVIEW_DOT = "h-3 w-3 rounded-full bg-[var(--reliq-lime)]";

/** A small piece of parent-style UI on each topic tile, so parents see what the topic is about. */
function TopicPreview({ id }: { id: GuideSectionId }) {
  const chip = "rounded-md px-2 py-1 text-xs font-black";
  const previews: Record<GuideSectionId, ReactNode> = {
    start: <span className="flex gap-1.5">{[1, 2, 3, 4].map((dot) => <span key={dot} className="grid h-9 w-8 place-items-center rounded-md border-2 border-white/25"><span className={PREVIEW_DOT} /></span>)}</span>,
    levels: <span className="grid gap-1.5">{[["Number Nexus", "Level 2"], ["Pattern Peaks", "Not yet"]].map(([realm, level]) => <span key={realm} className="flex items-center justify-between gap-3 rounded-md bg-white/10 px-2 py-1 text-xs font-bold text-white">{realm}<span className={`${chip} ${level === "Not yet" ? "bg-white text-slate-700" : "bg-[var(--reliq-lime)] text-[#121314]"}`}>{level}</span></span>)}</span>,
    learning: <span className="flex gap-1.5">{["1", "2", "3"].map((lesson) => <span key={lesson} className="grid h-10 w-10 place-items-center rounded-md bg-white font-display font-black text-[#121314]">{lesson}</span>)}<span className="grid h-10 w-10 place-items-center rounded-md bg-[var(--reliq-lime)] text-[#121314]"><Trophy className="h-5 w-5" aria-hidden="true" /></span></span>,
    progress: <span className="flex h-12 items-end gap-1.5">{[40, 70, 55, 90, 75].map((height, index) => <span key={index} className="w-4 rounded-sm bg-[var(--reliq-lime)]" style={{ height: `${height}%` }} />)}<span className="ml-2 self-center font-display text-2xl font-black text-white">82%</span></span>,
    rewards: <span className="flex items-center gap-3"><span className="rounded-lg bg-[var(--reliq-lime)] px-3 py-2 font-display text-lg font-black text-[#121314]">+40 XP</span><ReliqCardPicture small /></span>,
    friends: <span className="flex items-center gap-3 rounded-md bg-white/10 px-3 py-2 text-xs font-bold text-white">Friend battles<span className="flex h-6 w-10 items-center rounded-full bg-[var(--reliq-lime)] p-0.5 justify-end"><span className="h-5 w-5 rounded-full bg-white" /></span></span>,
    school: <span className="rounded-md border-2 border-white/25 px-3 py-2 font-display text-lg font-black tracking-wide text-white">RLQ-7K4P</span>,
  };
  return previews[id];
}

/** Words that say nothing about the topic, so "how do I change the password" finds "password". */
const FILLER = new Set("a an and are at can child childs children do does for get how i if in is it kid kids me my of on or should the their they this to what when why with you your".split(" "));
const clean = (text: string) => text.toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9%]+/g, " ").trim();
const searchable = (title: string, { q, a, after = [], find = "" }: GuideQuestion) => ` ${clean([title, q, find, ...a, ...after].join(" "))}`;

const searchWords = (search: string) => clean(search).split(" ").filter((word) => word && !FILLER.has(word)).map((word) => (word.length > 3 ? word.replace(/s$/, "") : word));

function searchQuestions(words: readonly string[]) {
  return GUIDE_SECTIONS.flatMap(({ title, questions }) => questions.filter((question) => {
    const text = searchable(title, question);
    return words.every((word) => text.includes(` ${word}`));
  }));
}

function Answers({ sectionId, onSection }: { sectionId: GuideSectionId | null; onSection: (id: GuideSectionId | null) => void }) {
  const [search, setSearch] = useState("");
  const headingRef = useRef<HTMLHeadingElement>(null);
  const words = searchWords(search);
  const searching = words.length > 0;
  const section = GUIDE_SECTIONS.find(({ id }) => id === sectionId);
  const results = searching ? searchQuestions(words) : [];

  function openTopic(id: GuideSectionId | null) {
    flushSync(() => onSection(id));
    headingRef.current?.focus({ preventScroll: true });
    headingRef.current?.scrollIntoView({ block: "start" });
  }

  return <section className="space-y-5">
    {!section ? <>
      <h2 ref={headingRef} tabIndex={-1} className="scroll-mt-6 font-display text-2xl font-black !outline-none sm:text-3xl">Got a question?</h2>
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-6 w-6 -translate-y-1/2 text-slate-500" aria-hidden="true" />
        <input type="text" enterKeyHint="search" aria-label="Search questions" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Try “password” or “quiz”" className={`h-14 w-full rounded-xl border-2 border-slate-300 bg-white pl-13 pr-14 text-lg placeholder:text-slate-500 ${FOCUS}`} />
        {search ? <button type="button" aria-label="Clear search" onClick={() => setSearch("")} className={`absolute right-1.5 top-1.5 grid h-11 w-11 place-items-center rounded-lg ${FOCUS}`}><X className="h-5 w-5" aria-hidden="true" /></button> : null}
      </div>
    </> : null}

    {section ? <>
      <button type="button" onClick={() => openTopic(null)} className={`flex min-h-11 items-center gap-2 rounded-md font-bold ${FOCUS}`}><ArrowLeft className="h-5 w-5" aria-hidden="true" /> All topics</button>
      <div className="!mt-2 grid gap-6 overflow-hidden rounded-3xl bg-[#121314] p-6 text-white sm:p-8 lg:grid-cols-[1fr_auto] lg:items-center">
        <div className="space-y-3">
          <TopicIcon id={section.id} />
          <h2 ref={headingRef} tabIndex={-1} className="scroll-mt-20 font-display text-3xl font-black !outline-none sm:text-4xl">{section.title}</h2>
          <p className="text-lg text-white/80">{section.hint}</p>
        </div>
        <nav aria-label="On this page" className="lg:max-w-sm">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-white/60">On this page</p>
          <ul className="mt-2 space-y-1">{section.questions.map(({ q }) => <li key={q}><a href={`#${anchor(q)}`} className={`flex min-h-10 items-center gap-2 rounded-md font-bold text-white/90 hover:text-[var(--reliq-lime)] ${FOCUS}`}><ArrowRight className="h-4 w-4 shrink-0 text-[var(--reliq-lime)]" aria-hidden="true" />{q}</a></li>)}</ul>
        </nav>
      </div>
      <QuestionList questions={section.questions} />
      <HelpRow />
    </> : searching ? <>
      <p role="status" className="font-bold">{results.length ? `${results.length} ${results.length === 1 ? "answer" : "answers"}` : "No answers found. Try another word, or ask us."}</p>
      {results.length ? <QuestionList questions={results} /> : null}
      <HelpRow />
    </> : <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {GUIDE_SECTIONS.map(({ id, title, hint, questions }) => <button key={id} type="button" onClick={() => openTopic(id)} className={`group flex flex-col overflow-hidden rounded-2xl border-2 border-slate-200 bg-white text-left transition hover:-translate-y-0.5 hover:border-[#121314] hover:shadow-xl ${FOCUS}`}>
        <span className="relative flex h-32 w-full items-center justify-center bg-[#121314]">
          <span className="absolute left-3 top-3 grid h-9 w-9 place-items-center rounded-lg bg-white/10 text-[var(--reliq-lime)]">{(() => { const Icon = TOPIC_ICONS[id]; return <Icon className="h-5 w-5" aria-hidden="true" />; })()}</span>
          <TopicPreview id={id} />
        </span>
        <span className="flex flex-1 flex-col p-4">
          <span className="font-display text-lg font-black leading-tight">{title}</span><span className="mt-1 text-sm text-slate-600">{hint}</span>
          <span className="mt-auto flex items-center gap-1.5 pt-3 text-sm font-black">{questions.length} answers <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" aria-hidden="true" /></span>
        </span>
      </button>)}
      <a href={supportMailto("RELIQ question")} className={`flex flex-col justify-end rounded-2xl bg-[var(--reliq-lime)] p-4 text-[#121314] transition hover:-translate-y-0.5 hover:shadow-xl sm:p-5 ${FOCUS}`}>
        <span className="grid h-12 w-12 place-items-center rounded-xl bg-[#121314] text-[var(--reliq-lime)]"><LifeBuoy className="h-6 w-6" aria-hidden="true" /></span>
        <span className="mt-4 font-display text-lg font-black leading-tight">Get help</span><span className="mt-1.5 text-sm font-bold">Can&apos;t find it? Email us a question.</span>
      </a>
    </div>}
  </section>;
}

function TopicIcon({ id }: { id: GuideSectionId }) {
  const Icon = TOPIC_ICONS[id];
  return <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[var(--reliq-lime)] text-[#121314]"><Icon className="h-6 w-6" aria-hidden="true" /></span>;
}

function HelpRow() {
  return <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-[#121314] p-5 text-white">
    <LifeBuoy className="h-6 w-6 shrink-0 text-[var(--reliq-lime)]" aria-hidden="true" /><p className="flex-1 font-bold">Still need help?</p>
    <a href={supportMailto("RELIQ question")} className="inline-flex min-h-11 items-center rounded-lg bg-[var(--reliq-lime)] px-5 font-black text-[#121314] focus-visible:!outline-2 focus-visible:!outline-offset-2 focus-visible:!outline-white">Email us</a>
  </div>;
}

const anchor = (question: string) => `q-${clean(question).replace(/ /g, "-")}`;

/** Every answer is shown in full, with its picture: nothing to open. */
function QuestionList({ questions }: { questions: readonly GuideQuestion[] }) {
  return <div className="space-y-4">{questions.map((question) => <Answer key={question.q} question={question} />)}</div>;
}

function Answer({ question }: { question: GuideQuestion }) {
  const Picture = question.visual ? ANSWER_PICTURES[question.visual] : null;
  return <article id={anchor(question.q)} className="scroll-mt-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
    <h3 className="font-display text-xl font-black leading-snug">{question.q}</h3>
    <div className="mt-3 space-y-4 text-slate-700">
      {question.a.map((line) => <p key={line} className="max-w-[65ch]">{line}</p>)}
      {Picture ? <div className="rounded-2xl bg-[#F4F4F1] p-3 sm:p-4"><Picture /></div> : null}
      {question.after?.map((line) => <p key={line} className="max-w-[65ch]">{line}</p>)}
    </div>
  </article>;
}
