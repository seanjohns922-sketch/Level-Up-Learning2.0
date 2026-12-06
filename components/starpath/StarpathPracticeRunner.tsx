"use client";

import type { PracticeRunnerProps } from "@/components/PracticeRunner";
import { PracticeRunnerCore } from "@/components/PracticeRunnerCore";
import { StarpathTaskRenderer } from "@/components/starpath/StarpathTaskRenderer";

/** Load every Space card before mounting the timed lesson. */
export function PracticeRunner(props: PracticeRunnerProps) {
  return <PracticeRunnerCore {...props} taskRenderer={StarpathTaskRenderer} />;
}
