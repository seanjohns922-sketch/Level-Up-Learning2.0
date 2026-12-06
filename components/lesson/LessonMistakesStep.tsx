"use client";

import { RotateCcw } from "lucide-react";
import FinishStage from "@/components/finish/FinishStage";
import { FinishActions, FinishKicker, FinishLine, FinishTitle } from "@/components/finish/FinishParts";
import { formatStudentLevelLabel } from "@/lib/studentLevelLabel";

/**
 * After Coach Review, when some answers were wrong: the child can look back over them (it never changes XP
 * or the score) or finish the lesson. Shared by both lesson engines.
 */
export default function LessonMistakesStep({
  count,
  realmId,
  level,
  junior,
  onReview,
  onFinish,
}: {
  count: number;
  realmId?: string;
  /** "Year 3", "Prep" and so on. */
  level?: string;
  junior: boolean;
  onReview: () => void;
  onFinish: () => void;
}) {
  const questions = `${count} question${count === 1 ? "" : "s"}`;
  return (
    <FinishStage
      realmId={realmId ?? "number"}
      levelLabel={level ? formatStudentLevelLabel(level) : undefined}
      tone="notyet"
      band={junior ? "junior" : "senior"}
      speech={`Lesson complete. You have ${questions} to look at again. Reviewing will not change your X P or score. Choose Review my mistakes, or Finish lesson.`}
    >
      <div className="flex w-full max-w-[640px] flex-col items-center gap-5 text-center">
        <FinishKicker>LESSON COMPLETE</FinishKicker>
        <FinishTitle size="md">Review my mistakes</FinishTitle>
        <FinishLine>You have {questions} to look at again. It won&apos;t change your XP or your score.</FinishLine>
        <FinishActions
          band={junior ? "junior" : "senior"}
          delay={0.6}
          primary={{ label: "Review my mistakes", detail: questions, icon: RotateCcw, onClick: onReview }}
          secondary={[{ label: "Finish lesson", onClick: onFinish }]}
        />
      </div>
    </FinishStage>
  );
}
