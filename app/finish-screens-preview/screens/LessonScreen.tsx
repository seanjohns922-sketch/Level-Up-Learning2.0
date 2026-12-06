"use client";

import { useEffect, useState } from "react";
import { Frown, Meh, Smile, Zap, Lightbulb } from "lucide-react";
import LessonReflection from "@/components/lesson/LessonReflection";
import StudentAvatar from "@/components/avatar/StudentAvatar";
import FinishStage from "@/components/finish/FinishStage";
import { FinishActions, FinishExplorer, FinishKicker, FinishLine, FinishPanel, FinishReward, FinishStars, FinishStats, FinishTitle } from "@/components/finish/FinishParts";
import { xpAwardDone } from "@/lib/xp-award-store";
import { realmFixture } from "./realmFixtures";
import { levelFor, levelLabelFor, type PreviewOptions } from "./types";

const CONFIDENCE = [
  { value: 1, Icon: Frown, label: "Really hard" },
  { value: 2, Icon: Meh, label: "A bit tricky" },
  { value: 3, Icon: Smile, label: "Got it" },
  { value: 4, Icon: Zap, label: "Too easy!" },
] as const;


/** Lesson end. Today: the Reflection card (after Coach Review). New: one finish screen on the stage. */
export default function LessonScreen({ v, band, result, realm, replay }: PreviewOptions & { replay: () => void }) {
  const lessonTitle = realmFixture(realm, band).lesson.title;
  const passed = result === "pass";
  const accuracy = passed ? 87 : 46;
  const correct = passed ? 13 : 7;
  useEffect(() => { xpAwardDone("lesson", 40); }, []);

  if (v === "today") {
    return (
      <div className="grid min-h-dvh place-items-center bg-slate-950 p-6">
        <div className="w-full max-w-xl">
          <LessonReflection
            lessonId="preview-lesson"
            lessonTitle={lessonTitle}
            level={levelFor(band)}
            levelNumber={band === "junior" ? 1 : 4}
            week={3}
            accuracy={accuracy}
            questionsAnswered={15}
            correctAnswers={correct}
            bestChain={passed ? 6 : 2}
            realmId={realm}
            onComplete={() => { replay(); return false; }}
          />
        </div>
      </div>
    );
  }
  return band === "junior"
    ? <JuniorLesson realm={realm} title={lessonTitle} passed={passed} onDone={replay} />
    : <SeniorLesson realm={realm} lessonTitle={lessonTitle} passed={passed} accuracy={accuracy} correct={correct} onDone={replay} />;
}

function JuniorLesson({ realm, title: lessonTitle, passed, onDone }: { realm: string; title: string; passed: boolean; onDone: () => void }) {
  const title = passed ? "Amazing work!" : "You did it!";
  return (
    <FinishStage realmId={realm} levelLabel="Level 1" tone={passed ? "win" : "notyet"} band="junior" speech={`${title} Lesson complete. ${lessonTitle}. You earned 40 XP. Press Continue.`}>
      <div className="flex w-full max-w-[980px] items-center justify-center gap-10">
        <FinishExplorer><StudentAvatar height={330} /></FinishExplorer>
        <div className="flex flex-col items-center gap-5 text-center">
          <FinishKicker>LESSON COMPLETE</FinishKicker>
          <FinishTitle size="xl">{title}</FinishTitle>
          <FinishStars earned={passed ? 3 : 1} size={84} />
          <FinishReward amount={40} size="lg" />
          <div className="mt-2 w-[460px] max-w-full">
            <FinishActions band="junior" primary={{ label: "Continue", detail: "Back to Week 3", onClick: onDone }} />
          </div>
        </div>
      </div>
    </FinishStage>
  );
}

function SeniorLesson({ realm, lessonTitle, passed, accuracy, correct, onDone }: { realm: string; lessonTitle: string; passed: boolean; accuracy: number; correct: number; onDone: () => void }) {
  const [confidence, setConfidence] = useState<number | null>(null);
  const title = passed ? "Nice work!" : "Lesson done!";
  return (
    <FinishStage realmId={realm} levelLabel={levelLabelFor("senior")} tone={passed ? "win" : "notyet"} speech={`Lesson complete. ${title} ${lessonTitle}. Accuracy ${accuracy} percent. You earned 40 XP. How confident do you feel now?`}>
      <div className="grid w-full max-w-[1120px] grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] items-center gap-10">
        <div className="flex flex-col items-center gap-4">
          <FinishStars earned={passed ? 3 : 1} size={66} />
          <FinishExplorer><StudentAvatar height={300} /></FinishExplorer>
        </div>
        <div className="flex flex-col gap-4">
          <div><FinishKicker>LESSON COMPLETE</FinishKicker></div>
          <div className="flex flex-wrap items-end gap-x-5 gap-y-3">
            <FinishTitle>{title}</FinishTitle>
            <FinishReward amount={40} />
          </div>
          <FinishLine>{lessonTitle} · Week 3, Lesson 1</FinishLine>
          <FinishStats stats={[{ label: "Accuracy", value: `${accuracy}%`, accent: passed }, { label: "Right", value: `${correct} of 15` }, { label: "Best chain", value: passed ? "6" : "2" }]} />
          <FinishPanel delay={0.95} className="!p-4">
            <div className="flex items-center gap-2 font-[family-name:var(--font-display)] text-sm font-black tracking-[0.14em] text-[#ffd76a]"><Lightbulb className="h-4 w-4" />HOW CONFIDENT DO YOU FEEL NOW?</div>
            <div className="mt-3 grid grid-cols-4 gap-2">
              {CONFIDENCE.map(({ value, Icon, label }) => (
                <button key={value} type="button" onClick={() => setConfidence(value)} aria-pressed={confidence === value}
                  className={`flex flex-col items-center gap-1.5 rounded-2xl border-2 px-2 py-3 font-[family-name:var(--font-display)] text-sm font-extrabold transition ${confidence === value ? "border-[#ffd76a] bg-[#ffd76a]/15 text-white" : "border-white/15 bg-white/5 text-[var(--ink)] hover:bg-white/10"}`}>
                  <Icon className="h-8 w-8" />{label}
                </button>
              ))}
            </div>
          </FinishPanel>
          <FinishActions primary={{ label: "Continue", detail: "Next: Week 3 · Lesson 2", onClick: onDone }} delay={1.15} />
        </div>
      </div>
    </FinishStage>
  );
}
