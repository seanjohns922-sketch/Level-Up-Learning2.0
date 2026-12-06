"use client";

import FinishStage from "@/components/finish/FinishStage";
import { FinishActions, FinishKicker, FinishLine, FinishStats, FinishTitle, FinishXp } from "@/components/finish/FinishParts";
import { useBankedXp } from "./useBankedXp";

/** The lesson's last step when it has no bespoke card: what was done, the XP, and the way back. */
export function LessonCompleteCard({
  lessonTitle,
  questionsAnswered,
  correctAnswers,
  accuracy,
  onExit,
  realmId,
  eyebrow,
  completionTitle,
  completionMessage,
  exitLabel,
}: {
  lessonTitle: string;
  questionsAnswered: number;
  correctAnswers: number;
  xpCorrectAnswers?: number;
  accuracy: number;
  onExit: () => void;
  realmId?: string;
  eyebrow?: string;
  completionTitle?: string;
  completionMessage?: string;
  exitLabel?: string;
}) {
  const xp = useBankedXp("lesson");
  const resolvedTitle = completionTitle ?? lessonTitle;
  const resolvedMessage = completionMessage ?? "Nice work. Your progress has been updated.";
  const resolvedExitLabel = (exitLabel ?? "Return to Week").replace(/\s*→\s*$/, "");
  const roundedAccuracy = Math.round(accuracy);
  const speech = [
    "Lesson complete.",
    `${resolvedTitle}.`,
    resolvedMessage,
    xp.spoken,
    `You answered ${questionsAnswered} questions and got ${correctAnswers} correct.`,
    `Your accuracy was ${roundedAccuracy} percent.`,
    `Next button: ${resolvedExitLabel}.`,
  ].join(" ");

  return (
    <FinishStage realmId={realmId ?? "number"} tone={roundedAccuracy >= 60 ? "win" : "notyet"} speech={speech}>
      <div className="flex w-full max-w-[720px] flex-col items-center gap-5 text-center">
        <FinishKicker>{(eyebrow ?? "Lesson complete").toUpperCase()}</FinishKicker>
        <FinishTitle size="md">{resolvedTitle}</FinishTitle>
        <FinishXp xp={xp} />
        <FinishLine>{resolvedMessage}</FinishLine>
        <div className="w-full">
          <FinishStats
            stats={[
              { label: "Questions", value: String(questionsAnswered) },
              { label: "Correct", value: String(correctAnswers) },
              { label: "Accuracy", value: `${roundedAccuracy}%`, accent: roundedAccuracy >= 85 },
            ]}
          />
        </div>
        <div className="w-full max-w-[520px]">
          <FinishActions primary={{ label: resolvedExitLabel, onClick: onExit }} />
        </div>
      </div>
    </FinishStage>
  );
}
