"use client";

import type { PracticeRunnerProps } from "@/components/PracticeRunner";
import { PracticeRunnerCore } from "@/components/PracticeRunnerCore";
import { ChanceTaskRenderer } from "@/components/chance-hollow/ChanceTaskRenderer";

/** The renderer is ready before this timed engine mounts. */
export function PracticeRunner(props: PracticeRunnerProps) {
  return <PracticeRunnerCore {...props} taskRenderer={ChanceTaskRenderer} />;
}
