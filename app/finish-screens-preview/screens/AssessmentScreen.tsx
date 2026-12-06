"use client";

import { BookOpen, Library, Map as MapIcon } from "lucide-react";
import AssessmentFinish from "@/components/assessment/AssessmentFinish";
import { PostTestNotYet } from "@/components/assessment/PostTestNotYet";
import { realmFixture } from "./realmFixtures";
import { levelLabelFor, type PreviewOptions } from "./types";

type Props = PreviewOptions & { replay: () => void };

/** Pre-test results (the screen under the RELIQ card): passed, or the path that starts at Week 1. */
export function PretestScreen({ band, result, realm, replay }: Props) {
  const passed = result === "pass";
  const score = passed ? 27 : 11;
  const levelLabel = levelLabelFor(band);
  const next = band === "junior" ? "Level 2" : "Level 5";
  return (
    <AssessmentFinish
      realmId={realmFixture(realm, band).realm}
      levelLabel={levelLabel}
      kicker={passed ? "PRE-TEST PASSED" : `${levelLabel.toUpperCase()} PRE-TEST`}
      title={passed ? (band === "junior" ? "You know this!" : `${levelLabel} mastered!`) : "Your path is ready!"}
      line={passed ? `Strong result. You can skip ${levelLabel} and try ${next}.` : "Your learning path is ready. Work through it week by week."}
      passed={passed}
      junior={band === "junior"}
      score={score}
      total={30}
      percent={Math.round((score / 30) * 100)}
      path={passed ? null : { weeks: Array.from({ length: 12 }, (_, i) => i + 1), start: 1 }}
      primary={passed ? { label: `${next} pre-test`, detail: "Show what you know", onClick: replay } : { label: "Start Week 1", detail: "Go to the Week 1 gate", icon: MapIcon, onClick: replay }}
      secondary={passed ? [{ label: "My RELIQS", icon: Library, onClick: replay }] : [{ label: "My answers", icon: BookOpen, onClick: replay }, { label: "Back to your realm", onClick: replay }]}
      speech="Pre-test results."
      speechKey="preview-pretest"
    />
  );
}

/** Post-test results: passed (level mastered, growth, next level) or not yet (the plan to try again). */
export function PosttestScreen({ band, result, realm, replay }: Props) {
  const levelLabel = levelLabelFor(band);
  const passed = result === "pass";
  const score = passed ? 27 : 22;
  const percent = Math.round((score / 30) * 100);
  const next = band === "junior" ? "Level 2" : "Level 5";
  const fx = realmFixture(realm, band);
  if (!passed) {
    return (
      <PostTestNotYet
        realmId={fx.realm as never} levelLabel={levelLabel} levelNumber={band === "junior" ? 1 : 4}
        score={score} total={30} percent={percent}
        planWeeks={fx.posttestPlan}
        strengths={fx.strengths}
        growth={{ from: 37, to: percent, ...fx.growth }}
        speech="Post-test result." speechKey="preview-posttest"
        onStartWeek={replay} onPractise={replay} onReview={replay} onRetry={replay} onBack={replay}
      />
    );
  }
  return (
    <AssessmentFinish
      realmId={fx.realm}
      levelLabel={levelLabel}
      kicker="POST-TEST PASSED"
      title={`${levelLabel} mastered!`}
      line={`You've proven your skills. Your RELIQ card is yours and ${next} is open.`}
      passed
      junior={band === "junior"}
      score={score}
      total={30}
      percent={percent}
      growth={{ from: 37, to: percent, ...fx.growth }}
      primary={{ label: `Start ${next}`, detail: "Week 1 · Lesson 1", onClick: replay }}
      secondary={[{ label: "My RELIQS", icon: Library, onClick: replay }, { label: "Back to your realm", onClick: replay }]}
      speech="Post-test results."
      speechKey="preview-posttest-pass"
    />
  );
}
