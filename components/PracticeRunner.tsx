"use client";

import type { ComponentProps } from "react";
import { TaskRenderer } from "@/components/TaskRenderer";
import { PracticeRunnerCore } from "@/components/PracticeRunnerCore";

export type { PracticeTaskTransition, LessonExperienceCopy } from "@/components/PracticeRunnerCore";
export type PracticeRunnerProps = Omit<ComponentProps<typeof PracticeRunnerCore>, "taskRenderer">;

/** Compatible full renderer for existing lesson and assessment callers. */
export function PracticeRunner(props: PracticeRunnerProps) {
  return <PracticeRunnerCore {...props} taskRenderer={TaskRenderer} />;
}
