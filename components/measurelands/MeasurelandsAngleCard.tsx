"use client";

import { useState } from "react";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { orderSoFarWords } from "@/lib/practice-task-answer";
import DragPiece from "@/components/drag/DragPiece";
import { useLessonLevel } from "@/lib/level1-look";
import { useQuizPicks } from "@/lib/quiz-picks";
import { angleFigureWords, angleTurnWords, RIGHT_ANGLE_COMPARE_WORDS, rightAngleSide } from "@/lib/measurelands-level3-hands-on";
import { MEASURELANDS_L4_HANDS_ON_LEVEL, RIGHT_ANGLE_TESTER_LEVELS } from "@/lib/measurelands-level4-6-hands-on";
import { MeasurelandsAngle } from "@/components/measurelands/MeasurelandsAngle";
import { OrderUndo } from "@/components/drag/OrderUndo";

type AngleTask = Extract<PracticeTask, { kind: "angleQuest" }>;

function Shell({ badge, prompt, speakText, children }: { badge: string; prompt: string; speakText?: string; children: React.ReactNode }) {
  return (
    <div className="measurelands-shell space-y-4">
      <div className="measurelands-prompt-card rounded-[30px] border px-5 py-5 shadow-[0_14px_42px_rgba(76,29,149,0.1)]" style={{ borderColor: "rgba(214,184,108,0.38)", background: "linear-gradient(145deg, rgba(255,248,232,0.98) 0%, rgba(250,243,228,0.98) 52%, rgba(244,232,205,0.96) 100%)" }}>
        <div className="mb-3 inline-flex items-center gap-2 rounded-full px-3 py-1 text-[11px] font-black uppercase tracking-[0.18em]" style={{ background: "rgba(91,33,182,0.08)", border: "1px solid rgba(167,139,250,0.34)", color: "#5b21b6" }}>{badge}</div>
        <div className="flex items-start gap-3">
          <div className="measurelands-prompt-text flex-1 text-2xl font-black leading-tight text-[#2c1c07] sm:text-3xl">{prompt}</div>
          <ReadAloudBtn text={speakText ?? prompt} size="md" className="shrink-0" />
        </div>
      </div>
      {children}
    </div>
  );
}

/**
 * A figure to pick or order (Level 4 only). No square corner marker: telling a right angle apart from the
 * others is the question. [arc] off when only one figure would have one.
 */
function AngleTile({ fig, arc = true, size = 170 }: { fig: NonNullable<AngleTask["figures"]>[number]; arc?: boolean; size?: number }) {
  return (
    <MeasurelandsAngle
      kind={fig.kind ?? "angle"}
      turn={fig.turn ?? 45}
      rot={fig.rot ?? 0}
      arm1={fig.arm1 ?? 95}
      arm2={fig.arm2 ?? 95}
      arc={arc}
      size={size}
    />
  );
}

/** Level 4 questions draw no right-angle square on the angle itself: spotting the right angle is the skill. */
function useSquareMarkerOnQuestion(): boolean {
  return useLessonLevel() !== MEASURELANDS_L4_HANDS_ON_LEVEL;
}

/* ── Intro ── */
const ANGLE_GALLERY: Array<{ turn: number; name: string; desc: string; rightMark?: boolean }> = [
  { turn: 45, name: "Acute", desc: "smaller than a right angle" },
  { turn: 90, name: "Right", desc: "a square corner — a quarter turn", rightMark: true },
  { turn: 130, name: "Obtuse", desc: "bigger than a right angle" },
  { turn: 180, name: "Straight", desc: "a half turn — a flat line" },
  { turn: 250, name: "Reflex", desc: "bigger than a straight angle" },
  { turn: 359, name: "Revolution", desc: "a full turn, right around" },
];

/**
 * Level 3 (AC9M3M05) names no angle types: angles are turns, compared with a right angle. Its intro shows
 * the turns and how each compares with a square corner.
 */
const TURN_GALLERY: typeof ANGLE_GALLERY = [
  { turn: 45, name: "Smaller", desc: "smaller than a right angle" },
  { turn: 90, name: "Right angle", desc: "a square corner: a quarter turn", rightMark: true },
  { turn: 130, name: "Larger", desc: "larger than a right angle" },
  { turn: 180, name: "Half turn", desc: "two right angles: a straight line" },
  { turn: 270, name: "Three-quarter turn", desc: "three right angles" },
  { turn: 359, name: "Full turn", desc: "all the way around" },
];

/* ── Hold-to-reveal angle-types hint ── */
function AngleTypesHint() {
  const [show, setShow] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setShow(true)}
        className="inline-flex select-none items-center gap-1.5 rounded-full border-2 border-[#b45309] bg-[#fff7df] px-4 py-1.5 text-sm font-black text-[#b45309] shadow-sm transition hover:-translate-y-0.5"
      >
        💡 Show a hint
      </button>
      {show ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(44,28,7,0.55)] p-4"
          onClick={() => setShow(false)}
        >
          <div className="w-full max-w-2xl rounded-[26px] border-2 border-[rgba(214,184,108,0.6)] bg-[rgba(255,252,245,0.99)] p-4 shadow-[0_24px_64px_rgba(44,28,7,0.4)]" onClick={(e) => e.stopPropagation()}>
            <div className="mb-2 text-center text-[13px] font-black uppercase tracking-[0.16em] text-[#a98b52]">The types of angles</div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {ANGLE_GALLERY.map((t) => (
                <div key={t.name} className="flex flex-col items-center rounded-[18px] border border-[rgba(214,184,108,0.5)] bg-white p-1.5">
                  <MeasurelandsAngle turn={t.turn} arm1={82} arm2={82} rightMark={t.rightMark} size={116} />
                  <div className="text-[15px] font-black text-[#5b21b6]">{t.name}</div>
                  <div className="text-center text-[11px] font-semibold leading-tight text-[#5a4423]">{t.desc}</div>
                </div>
              ))}
            </div>
            <button type="button" onClick={() => setShow(false)} className="mx-auto mt-3 flex items-center justify-center rounded-full border-2 border-[#b45309] bg-[#fff7df] px-6 py-1.5 text-sm font-black text-[#b45309] shadow-sm transition hover:-translate-y-0.5">Got it — close</button>
          </div>
        </div>
      ) : null}
    </>
  );
}

function IntroScene({ task, onCorrect }: { task: AngleTask; onCorrect: () => void }) {
  const levelThree = useLessonLevel() === 3;
  const gallery = levelThree ? TURN_GALLERY : ANGLE_GALLERY;
  // The six turns (Level 3) or angle types sit in one row on a wide screen, with longer arms, so "Let's explore!"
  // stays on a 1180 x 820 screen (Level 4 Week 7 ended at 827 in two rows).
  const tile = 150;
  const arm = 100;
  return (
    <Shell badge={task.badgeLabel ?? "Meazurex Mission"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="rounded-[24px] border border-[rgba(214,184,108,0.45)] bg-[rgba(255,250,240,0.96)] p-4">
        <div className="mb-1 flex items-center gap-2">
          <span className="text-[12px] font-black uppercase tracking-[0.16em] text-[#a98b52]">What is an angle?</span>
          <span className="rounded-full bg-[rgba(91,33,182,0.1)] px-2 py-0.5 text-[11px] font-black text-[#5b21b6]">a measure of turn</span>
        </div>
        <p className="text-[16px] font-bold leading-snug text-[#2c1c07]">
          An angle is the amount of <span className="font-black text-[#5b21b6]">turn</span> between two lines that meet at a point — the <span className="font-black">opening</span>, not the length of the lines.
        </p>
      </div>
      <div className="rounded-[24px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-3">
        <div className="mb-1 text-center text-[12px] font-black uppercase tracking-[0.16em] text-[#a98b52]">{levelThree ? "Turns and right angles" : "The types of angles"}</div>
        <div className="grid grid-cols-3 gap-2 lg:grid-cols-6">
          {gallery.map((t) => (
            <div key={t.name} className="flex flex-col items-center rounded-[18px] border border-[rgba(214,184,108,0.5)] bg-white p-1.5">
              <MeasurelandsAngle turn={t.turn} arm1={arm} arm2={arm} rightMark={t.rightMark} size={tile} />
              <div className="text-[16px] font-black text-[#5b21b6]">{t.name}</div>
              <div className="text-center text-[13px] font-semibold leading-tight text-[#5a4423]">{t.desc}</div>
            </div>
          ))}
        </div>
      </div>
      <button type="button" onClick={onCorrect} className="mx-auto flex min-h-[60px] items-center justify-center rounded-[24px] border-2 border-[rgba(180,120,20,0.55)] bg-[#fffaf0] px-8 text-xl font-black text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5 active:scale-[0.98]">Let&apos;s explore! →</button>
    </Shell>
  );
}

/* ── Pick the correct figure ── */
function PickAngleScene({ task, onCorrect, onWrong }: { task: AngleTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const [wrong, setWrong] = useState<string | null>(null);
  const figs = task.figures ?? [];
  return (
    <Shell badge={task.badgeLabel ?? "Find the Angle"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      {task.context ? (
        <div className="flex items-center justify-center gap-3 rounded-[22px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] px-4 py-2">
          <span className="text-6xl leading-none" aria-hidden="true">{task.context.emoji}</span>
          <span className="text-xl font-black text-[#2c1c07]">{task.context.label}</span>
        </div>
      ) : null}
      <div className="grid grid-cols-3 gap-3">
        {figs.map((f) => (
          <button key={f.id} type="button" onClick={() => (f.id === task.correctId ? onCorrect() : (setWrong(f.id), onWrong(angleFigureWords(f, figs.every((g) => (g.kind ?? "angle") === "angle"))), window.setTimeout(() => setWrong(null), 600)))} className={`flex flex-col items-center rounded-[22px] border-2 p-2 transition hover:-translate-y-0.5 active:scale-[0.98] ${wrong === f.id ? "border-[#C0564E] bg-[#FCE0E0]" : "border-[rgba(214,184,108,0.55)] bg-[rgba(255,252,245,0.96)]"}`}>
            {f.emoji ? <span className="text-2xl">{f.emoji}</span> : null}
            <AngleTile fig={f} arc={figs.every((g) => (g.kind ?? "angle") === "angle")} size={150} />
            {f.label ? <span className="text-sm font-black text-[#2c1c07]">{f.label}</span> : null}
          </button>
        ))}
      </div>
    </Shell>
  );
}

/* ── Compare to a right angle (benchmark overlay) ── */
function CompareRightScene({ task, onCorrect, onWrong, assessmentMode }: { task: AngleTask; onCorrect: () => void; onWrong: (answer?: string) => void; assessmentMode: boolean }) {
  const [bench, setBench] = useState(false);
  const [wrong, setWrong] = useState<string | null>(null);
  const level = useLessonLevel();
  const tester = level !== null && RIGHT_ANGLE_TESTER_LEVELS.includes(level);
  const [cornerOn, setCornerOn] = useState(false);
  const a = task.angle ?? { turn: 45 };
  const asleep = tester && !cornerOn;
  // A Level 4 test or quiz, and a Level 3 weekly quiz: the paper corner is the tool, but nothing says what it shows
  // (no "the green arm sits inside the corner", no "Inside = smaller turn" key; LATER-023). Week 7 teaches the
  // method with them in its lessons; its quiz checks the child can read the tester alone.
  const quiz = useQuizPicks();
  const quiet = assessmentMode && (level === MEASURELANDS_L4_HANDS_ON_LEVEL || quiz);
  const pick = (choice: "smaller" | "equal" | "larger") => {
    if (choice === task.correctCompare) onCorrect();
    else { setWrong(choice); onWrong(RIGHT_ANGLE_COMPARE_WORDS[choice]); window.setTimeout(() => setWrong(null), 600); }
  };
  const btn = (id: "smaller" | "equal" | "larger", label: string) => (
    <button type="button" disabled={asleep} onClick={() => pick(id)} className={`min-h-[64px] rounded-[22px] border-2 px-3 text-lg font-black text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5 disabled:translate-y-0 disabled:opacity-45 ${wrong === id ? "border-[#C0564E] bg-[#FCE0E0]" : "border-[rgba(214,184,108,0.55)] bg-[#fffaf0]"}`}>{label}</button>
  );
  return (
    <Shell badge={task.badgeLabel ?? "Compare to a Right Angle"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="flex flex-col items-center rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-3">
        {task.context ? <div className="text-lg font-black text-[#2c1c07]">{task.context.emoji} {task.context.label}</div> : null}
        {tester ? <RightAngleTester angle={a} placed={cornerOn} quiet={quiet} onPlace={() => setCornerOn(true)} /> : <>
          <MeasurelandsAngle turn={a.turn} rot={a.rot ?? 0} arm1={a.arm1 ?? 95} arm2={a.arm2 ?? 95} benchmark={bench} size={230} />
          <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
            <button type="button" onClick={() => setBench((b) => !b)} className="rounded-full border-2 border-[#b45309] bg-[#fff7df] px-4 py-1.5 text-sm font-black text-[#b45309] shadow-sm transition hover:-translate-y-0.5">{bench ? "Hide" : "Show"} the right-angle marker</button>
            <AngleTypesHint />
          </div>
        </>}
      </div>
      <div className="grid grid-cols-3 gap-3">
        {btn("smaller", "Smaller")}
        {btn("equal", "Right angle")}
        {btn("larger", "Larger")}
      </div>
      {asleep ? <p className="text-center text-[15px] font-bold text-[#7a5d33]">The answers wake up once the paper corner is on the point.</p> : null}
    </Shell>
  );
}

/** A torn-off paper corner: the square corner every child can carry to test an angle. */
function PaperCorner() {
  return (
    <svg viewBox="0 0 80 80" width="76" height="76" aria-hidden>
      <path d="M 8 72 L 8 10 Q 30 16 44 8 Q 56 24 72 22 Q 66 46 72 72 Z" fill="#fffbeb" stroke="#c9a24f" strokeWidth={2.5} />
      <path d="M 8 56 L 24 56 L 24 72" fill="none" stroke="#b45309" strokeWidth={3} />
    </svg>
  );
}

/**
 * Level 3 and 4 right-angle tester: drag the paper corner onto the angle's point (or tap it to put it there).
 * It lies along the first arm; the other arm then sits inside the corner (smaller), on its edge (a right
 * angle) or outside it (larger), and the answers wake.
 */
function RightAngleTester({ angle, placed, quiet, onPlace }: { angle: NonNullable<AngleTask["angle"]>; placed: boolean; quiet: boolean; onPlace: () => void }) {
  return (
    <div className="flex w-full flex-col items-center gap-2" data-right-angle-tester={placed ? "placed" : "waiting"}>
      <div className="flex flex-wrap items-center justify-center gap-4">
        <div className="w-[260px] max-w-full">
          <MeasurelandsAngle turn={angle.turn} rot={angle.rot ?? 0} arm1={angle.arm1 ?? 95} arm2={angle.arm2 ?? 95} paper={placed ? "placed" : "target"} size={260} />
        </div>
        {!placed ? (
          <div className="flex flex-col items-center gap-1">
            <DragPiece label="Paper corner. Drag it onto the point of the angle, or tap to put it there" accepts={(target) => target === "angle-vertex"} onPlace={onPlace}
              className="rounded-xl border-2 border-dashed border-[#c9a24f] bg-white p-1 shadow-sm">
              <PaperCorner />
            </DragPiece>
            <span className="text-xs font-black uppercase tracking-[0.12em] text-[#a98b52]">Paper corner</span>
          </div>
        ) : null}
      </div>
      {quiet && placed ? null : (
        <p className="m-0 rounded-full bg-[rgba(91,33,182,0.08)] px-4 py-1.5 text-center text-base font-black text-[#5b21b6]" aria-live="polite">
          {placed ? `The green arm sits ${rightAngleSide(angle.turn)} the corner.` : "Drag the paper corner onto the point."}
        </p>
      )}
      {quiet ? null : <p className="m-0 text-center text-sm font-bold text-[#7a5d33]">Inside = smaller turn. On the edge = right angle. Outside = larger.</p>}
    </div>
  );
}

/* ── Order angles smallest → largest ── */
function OrderScene({ task, onCorrect, onWrong }: { task: AngleTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const figs = task.figures ?? [];
  const target = [...figs].sort((a, b) => (a.turn ?? 0) - (b.turn ?? 0)).map((f) => f.id);
  const [picked, setPicked] = useState<string[]>([]);
  const [bad, setBad] = useState(false);
  // A Level 4 weekly quiz takes the whole order as one answer (as the length order does): no tap is
  // marked, and the last tap records it.
  const quiz = useQuizPicks();
  const level = useLessonLevel();
  const quizOrder = quiz && level === MEASURELANDS_L4_HANDS_ON_LEVEL;
  // A lettered angle (Level 3) is named by its letter, so two angles of one kind still read apart.
  const angleName = (id: string) => {
    const fig = figs.find((f) => f.id === id);
    return fig?.label ? `angle ${fig.label}` : angleTurnWords(fig?.turn ?? 0);
  };
  const tap = (id: string) => {
    if (picked.includes(id)) return;
    const next = [...picked, id];
    if (quizOrder) {
      setPicked(next);
      if (next.length === figs.length) {
        if (next.every((value, index) => value === target[index])) onCorrect();
        else onWrong(next.map((figureId) => angleTurnWords(figs.find((f) => f.id === figureId)?.turn ?? 0)).join(", "));
      }
      return;
    }
    if (target[next.length - 1] !== id) { setBad(true); onWrong(orderSoFarWords(next.map(angleName))); window.setTimeout(() => { setPicked([]); setBad(false); }, 700); return; }
    setPicked(next);
    if (next.length === figs.length) onCorrect();
  };
  return (
    <Shell badge={task.badgeLabel ?? "Order the Angles"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="flex items-center justify-between px-1 text-[12px] font-black uppercase tracking-[0.14em] text-[#a98b52]"><span>◄ Smallest turn</span><span>Largest turn ►</span></div>
      <div className={`grid gap-3 ${figs.length === 4 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3"}`}>
        {figs.map((f) => {
          const order = picked.indexOf(f.id); const done = order >= 0;
          return (
            <button key={f.id} type="button" onClick={() => tap(f.id)} className={`relative flex flex-col items-center rounded-[22px] border-2 p-2 transition ${done ? "border-[#5b21b6] bg-[rgba(91,33,182,0.08)]" : bad ? "border-[#C0564E] bg-[rgba(252,224,224,0.4)]" : "border-[rgba(214,184,108,0.55)] bg-[rgba(255,252,245,0.96)] hover:-translate-y-0.5"}`}>
              <AngleTile fig={f} size={figs.length === 4 ? 210 : 150} />
              {f.label ? <span className="absolute left-2 top-1.5 flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#a98b52] bg-white text-sm font-black text-[#2c1c07]">{f.label}</span> : null}
              {done ? <span className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-[#5b21b6] text-xs font-black text-white">{order + 1}</span> : null}
            </button>
          );
        })}
      </div>
      {quizOrder ? <OrderUndo count={picked.length} locked={picked.length >= figs.length} onUndo={() => setPicked(picked.slice(0, -1))} /> : null}
    </Shell>
  );
}

/* ── Classify (name the angle) ── */
function ClassifyScene({ task, onCorrect, onWrong, assessmentMode }: { task: AngleTask; onCorrect: () => void; onWrong: (answer?: string) => void; assessmentMode: boolean }) {
  const [wrong, setWrong] = useState<string | null>(null);
  const [bench, setBench] = useState(false);
  const a = task.angle ?? { turn: 45 };
  const squareMarker = useSquareMarkerOnQuestion();
  // A Level 4 quiz names the angle with no marker button and no hint gallery.
  const supports = !(assessmentMode && !squareMarker);
  return (
    <Shell badge={task.badgeLabel ?? "Name the Angle"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="flex flex-col items-center rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-3">
        {task.context ? <div className="text-lg font-black text-[#2c1c07]">{task.context.emoji} {task.context.label}</div> : null}
        <MeasurelandsAngle turn={a.turn} rot={a.rot ?? 0} arm1={a.arm1 ?? 95} arm2={a.arm2 ?? 95} benchmark={bench} rightMark={squareMarker && !bench && Math.abs(a.turn - 90) < 0.5} size={220} />
        {supports ? (
          <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
            <button type="button" onClick={() => setBench((b) => !b)} className="rounded-full border-2 border-[#b45309] bg-[#fff7df] px-4 py-1.5 text-sm font-black text-[#b45309] shadow-sm transition hover:-translate-y-0.5">{bench ? "Hide" : "Show"} the right-angle marker</button>
            <AngleTypesHint />
          </div>
        ) : null}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {(task.options ?? []).map((o) => (
          <button key={o} type="button" onClick={() => (o === task.correctOption ? onCorrect() : (setWrong(o), onWrong(o.charAt(0).toUpperCase() + o.slice(1)), window.setTimeout(() => setWrong(null), 600)))} className={`relative flex min-h-[62px] items-center justify-center rounded-[22px] border-2 px-3 text-lg font-black capitalize text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5 ${wrong === o ? "border-[#C0564E] bg-[#FCE0E0]" : "border-[rgba(214,184,108,0.55)] bg-[#fffaf0]"}`}>
            <span className="absolute right-2 top-2 z-10"><OptionReadAloudButton text={`${o} angle`} /></span>{o}
          </button>
        ))}
      </div>
    </Shell>
  );
}

export function MeasurelandsAngleCard({ task, onCorrect, onWrong, assessmentMode = false }: { task: AngleTask; onCorrect: () => void; onWrong: (answer?: string) => void; assessmentMode?: boolean }) {
  switch (task.scene) {
    case "intro": return <IntroScene task={task} onCorrect={onCorrect} />;
    case "pickAngle": return <PickAngleScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
    case "compareRight": return <CompareRightScene task={task} onCorrect={onCorrect} onWrong={onWrong} assessmentMode={assessmentMode} />;
    case "order": return <OrderScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
    default: return <ClassifyScene task={task} onCorrect={onCorrect} onWrong={onWrong} assessmentMode={assessmentMode} />;
  }
}
