"use client";

import type { PracticeRunnerProps } from "@/components/PracticeRunner";
import { PracticeRunnerCore } from "@/components/PracticeRunnerCore";
import { StatisticaTaskRenderer } from "@/components/statistica/StatisticaTaskRenderer";

/** Loaded with its renderer before the timed engine can mount. */
export function PracticeRunner(props: PracticeRunnerProps) {
  return <PracticeRunnerCore {...props} taskRenderer={StatisticaTaskRenderer} />;
}
