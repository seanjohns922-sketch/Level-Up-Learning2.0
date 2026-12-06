"use client";

import type { ComponentProps } from "react";
import type { Lesson } from "@/data/programs/year1";
import type { SupportedMathLevel } from "@/data/activities/year2/lessonEngine";
import { buildRotatingLessonActivityPool } from "@/data/activities/year2/lesson-runtime";
import { LessonEngineCore } from "@/components/lesson/LessonEngineCore";

const buildActivityPool = (_level: SupportedMathLevel, lesson: Lesson) => buildRotatingLessonActivityPool(lesson);

/** Pattern owns its generator; it needs the rotation contract, not Number policies. */
export function PatternLessonEngine(props: Omit<ComponentProps<typeof LessonEngineCore>, "buildActivityPool">) {
  return <LessonEngineCore {...props} buildActivityPool={buildActivityPool} />;
}
