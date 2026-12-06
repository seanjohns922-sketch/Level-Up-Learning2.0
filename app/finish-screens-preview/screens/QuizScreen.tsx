"use client";

import { useEffect } from "react";
import StarpathVoyageQuiz from "@/components/starpath/StarpathVoyageQuiz";
import { xpAwardDone } from "@/lib/xp-award-store";
import { realmFixture, realmQuizTasks } from "./realmFixtures";
import type { PreviewOptions } from "./types";

const PASS = [true, true, true, true, true, true, true, false, true, true, true, true, true, true, true];
const NOT_YET = [true, true, true, false, true, true, false, false, true, false, true, true, false, true, true];

/**
 * Weekly quiz end, in the chosen realm: the real realm quiz opened straight on its results (the shared
 * QuizFinish screen that every realm's weekly quiz, Number Nexus and Measurelands included, ends on).
 */
export default function QuizScreen({ band, result, realm: realmOption }: PreviewOptions & { replay: () => void }) {
  const fx = realmFixture(realmOption, band);
  const realm = fx.realm;
  const titles = fx.quiz.lessonTitles;
  useEffect(() => { xpAwardDone("quiz", 60); }, []);
  return (
    <StarpathVoyageQuiz
      realm={realm}
      previewResults={result === "pass" ? PASS : NOT_YET}
      tasks={realmQuizTasks(realm, band, titles)}
      quiz={{
        level: fx.year as "Year 4", levelLabel: fx.levelLabel, week: 2, title: `${fx.quiz.topic} ${realm === "space" ? "Voyage Quiz" : "Quiz"}`, coverage: "15 independent questions: five from each lesson",
        lessonTitles: titles, lessonCurriculumCodes: [[], [], []], lessonSkillIds: [[], [], []],
        weekHref: "/finish-screens-preview", nextWeekHref: "/finish-screens-preview",
      }}
    />
  );
}
