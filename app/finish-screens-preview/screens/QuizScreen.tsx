"use client";

import { useEffect } from "react";
import { BookOpen, RotateCcw, Target } from "lucide-react";
import StarpathVoyageQuiz from "@/components/starpath/StarpathVoyageQuiz";
import FinishStage from "@/components/finish/FinishStage";
import { FinishActions, FinishKicker, FinishLine, FinishMedal, FinishPanel, FinishReward, FinishStars, FinishTitle } from "@/components/finish/FinishParts";
import { xpAwardDone } from "@/lib/xp-award-store";
import { realmFixture, realmQuizTasks } from "./realmFixtures";
import type { PreviewOptions } from "./types";

const PASS = [true, true, true, true, true, true, true, false, true, true, true, true, true, true, true];
const NOT_YET = [true, true, true, false, true, true, false, false, true, false, true, true, false, true, true];

/**
 * Weekly quiz end, in the chosen realm. Today: the realm quiz results (the shared quiz that Statistica,
 * Pattern Peaks, Chance Hollow, Starpath and Levels 7–8 use; Number and Measurelands show it as a stand-in
 * for their /session results). New: the stage.
 */
export default function QuizScreen({ v, band, result, realm: realmOption, replay }: PreviewOptions & { replay: () => void }) {
  const passed = result === "pass";
  const answers = passed ? PASS : NOT_YET;
  const fx = realmFixture(realmOption, band);
  const realm = fx.realm;
  const titles = fx.quiz.lessonTitles;
  useEffect(() => { xpAwardDone("quiz", 60); }, []);

  if (v === "today") {
    return (
      <StarpathVoyageQuiz
        realm={realm}
        previewResults={answers}
        tasks={realmQuizTasks(realm, band, titles)}
        quiz={{
          level: fx.year as "Year 4", levelLabel: fx.levelLabel, week: 2, title: `${fx.quiz.topic} ${realm === "space" ? "Voyage Quiz" : "Quiz"}`, coverage: "15 independent questions: five from each lesson",
          lessonTitles: titles, lessonCurriculumCodes: [[], [], []], lessonSkillIds: [[], [], []],
          weekHref: "/finish-screens-preview", nextWeekHref: "/finish-screens-preview",
        }}
      />
    );
  }

  const score = answers.filter(Boolean).length;
  const percent = Math.round((score / 15) * 100);
  const lessons = [0, 1, 2].map((i) => ({ title: titles[i], score: answers.slice(i * 5, i * 5 + 5).filter(Boolean).length }));
  const weakest = Math.min(...lessons.map((lesson) => lesson.score));

  if (band === "junior") {
    return (
      <FinishStage realmId={realm} levelLabel="Level 1" band="junior" tone={passed ? "win" : "notyet"} speech={passed ? `Quiz complete. Week 3 is open. You got ${score} out of 15. You earned 60 XP.` : `Quiz done. You got ${score} out of 15. You need 12 to open Week 3. Let's look at the ones to fix.`}>
        <div className="flex flex-col items-center gap-5 text-center">
          <FinishKicker>WEEK 2 QUIZ</FinishKicker>
          <FinishTitle size="xl">{passed ? "Week 3 is open!" : "Nearly there!"}</FinishTitle>
          <FinishStars earned={passed ? 3 : 1} size={80} />
          <p className="font-[family-name:var(--font-display)] text-3xl font-black text-white">{score} of 15 right</p>
          {passed ? <FinishReward amount={60} size="lg" /> : <p className="max-w-md text-xl font-bold text-[#ffe2bd]">Get 12 right to open Week 3.</p>}
          <div className="mt-1 w-[520px] max-w-full">
            <FinishActions band="junior"
              primary={passed ? { label: "Go to Week 3", detail: `${fx.unit} 1 is ready`, onClick: replay } : { label: "Fix my answers", detail: "See the right ones", onClick: replay, icon: BookOpen }}
              secondary={passed ? [] : [{ label: "Try again", onClick: replay, icon: RotateCcw }]} />
          </div>
        </div>
      </FinishStage>
    );
  }

  return (
    <FinishStage realmId={realm} levelLabel={`${fx.levelLabel} · Week 2`} tone={passed ? "win" : "notyet"} speech={passed ? `Quiz complete. You scored ${score} out of 15, ${percent} percent. Week 3 is unlocked. You earned 60 XP.` : `Quiz done. You scored ${score} out of 15. You need 12 out of 15 to unlock Week 3. Review your answers, then try again.`}>
      <div className="grid w-full max-w-[1120px] grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)] items-center gap-10">
        <div className="flex flex-col items-center gap-5">
          <FinishMedal percent={percent} score={score} total={15} tone={passed ? "win" : "notyet"} size={250} />
          {passed ? <FinishReward amount={60} /> : <span className="rounded-full border-2 border-[#ffc46b]/50 bg-[#ffc46b]/10 px-4 py-2 font-[family-name:var(--font-display)] font-black text-[#ffe2bd]">12 of 15 opens Week 3</span>}
        </div>
        <div className="flex flex-col gap-4">
          <div><FinishKicker>WEEK 2 QUIZ</FinishKicker></div>
          <FinishTitle>{passed ? "Week 3 unlocked!" : "Nearly there!"}</FinishTitle>
          <FinishLine>{fx.quiz.topic}</FinishLine>
          <div className="grid grid-cols-3 gap-2.5">
            {lessons.map((lesson, i) => {
              const focus = !passed && lesson.score === weakest;
              return (
                <FinishPanel key={lesson.title} delay={0.75 + i * 0.08} className={`!p-3.5 ${focus ? "!border-[#ffc46b]" : ""}`}>
                  <div className="flex items-center justify-between font-[family-name:var(--font-display)] text-[11px] font-black tracking-[0.14em] text-[var(--ink-dim)]">
                    {fx.unit.toUpperCase()} {i + 1}{focus ? <span className="rounded-full bg-[#ffc46b] px-2 py-0.5 text-[10px] tracking-[0.08em] text-[#2a1600]">PRACTISE</span> : null}
                  </div>
                  <div className="mt-1 font-[family-name:var(--font-display)] text-2xl font-black">{lesson.score}<span className="text-base text-white/60"> / 5</span></div>
                  <div className="mt-1.5 flex gap-1">{[0, 1, 2, 3, 4].map((n) => <span key={n} className={`h-2 flex-1 rounded-full ${n < lesson.score ? (focus ? "bg-[#ffc46b]" : "bg-[#ffd76a]") : "bg-white/12"}`} />)}</div>
                  <div className="mt-2 line-clamp-2 text-[13px] font-bold leading-snug text-[var(--ink)]">{lesson.title}</div>
                </FinishPanel>
              );
            })}
          </div>
          <FinishPanel delay={1} className="!p-4">
            <div className="flex items-center gap-2 font-[family-name:var(--font-display)] text-sm font-black tracking-[0.14em] text-[#ffd76a]"><Target className="h-4 w-4" />COACH TIP</div>
            <p className="mt-1.5 text-[15px] font-bold leading-snug text-[var(--ink)]">
              {passed ? `Strong work across all three ${fx.unit.toLowerCase()}s. Week 3 builds on ${lessons[1]!.title}, so keep it in mind.` : `${fx.unit} ${lessons.findIndex((lesson) => lesson.score === weakest) + 1} needs another look. Check the answers you missed, then try the quiz again.`}
            </p>
          </FinishPanel>
          <FinishActions
            delay={1.15}
            primary={passed ? { label: "Go to Week 3", detail: `Week 3 · ${fx.unit} 1`, onClick: replay } : { label: "Review my answers", detail: "See each one you missed", onClick: replay, icon: BookOpen }}
            secondary={passed ? [{ label: "Review answers", onClick: replay, icon: BookOpen }] : [{ label: "Try again", onClick: replay, icon: RotateCcw }]}
          />
        </div>
      </div>
    </FinishStage>
  );
}
