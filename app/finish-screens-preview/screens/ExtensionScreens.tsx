"use client";

import DiagnosticFinish from "@/components/assessment/DiagnosticFinish";
import ExtensionTestFinish from "@/components/assessment/ExtensionTestFinish";
import { realmFixture } from "./realmFixtures";
import type { PreviewOptions } from "./types";

type Props = PreviewOptions & { replay: () => void };

/** Levels 7–8 assessment end. pass = Level 7 post-test passed; not yet = Level 7 pre-test done. */
export function ExtensionScreen({ band, result, realm }: Props) {
  const post = result === "pass";
  return <ExtensionTestFinish realm={realmFixture(realm, band).realm} level={7} form={post ? "posttest" : "pretest"} result={post ? { score: 27, total: 30, percentage: 90 } : null} />;
}

/** The school maths check: all six strands finished (pass), or the session-closed pause (not yet). */
export function DiagnosticScreen({ result, replay }: Props) {
  return <DiagnosticFinish closed={result !== "pass"} onContinue={replay} />;
}
