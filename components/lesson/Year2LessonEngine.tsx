"use client";

import type { ComponentProps } from "react";
import { buildLessonActivityPool, generateQuestion } from "@/data/activities/year2/lessonEngine";
import { LessonEngineCore, type LessonQuestionGenerator } from "./LessonEngineCore";

export type { LessonQuestionGenerator, LessonPerformanceSummary, LessonPerformanceTopicSummary } from "./LessonEngineCore";

type Props = Omit<ComponentProps<typeof LessonEngineCore>, "buildActivityPool" | "questionGenerator"> & {
  questionGenerator?: LessonQuestionGenerator;
};

/** Existing Number/default entry point, including callers with custom questions. */
export function Year2LessonEngine({ questionGenerator = generateQuestion, ...props }: Props) {
  return <LessonEngineCore {...props} questionGenerator={questionGenerator} buildActivityPool={buildLessonActivityPool} />;
}
