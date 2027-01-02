"use client";

import type { PracticeTask } from "@/data/activities/year1/practice-task";
import MultipleChoiceActivity from "@/components/activities/MultipleChoiceActivity";
import TypedResponseActivity from "@/components/activities/TypedResponseActivity";
import { enterPressesCheck } from "@/lib/enter-checks";

type PatternTask = Extract<PracticeTask, { kind: "patternPeaksQuestion" }>;

export function PatternPeaksQuestionCard({
  task,
  onCorrect,
  onWrong,
  assessmentMode = false,
}: {
  task: PatternTask;
  onCorrect: (response?: string) => void;
  onWrong: (response?: string) => void;
  assessmentMode?: boolean;
}) {
  const question = task.question;
  if (question.kind === "typed_response") {
    return (
      // Enter in the box presses Check, as it does on lesson cards.
      <div className="contents" onKeyDown={enterPressesCheck}>
        <TypedResponseActivity
          questionData={question}
          renderMode="quiz"
          realmId="pattern"
          assessmentMode={assessmentMode}
          onCorrect={onCorrect}
          onWrong={onWrong}
        />
      </div>
    );
  }

  return (
    <MultipleChoiceActivity
      questionData={question}
      renderMode="quiz"
      realmId="pattern"
      assessmentMode={assessmentMode}
      onCorrect={onCorrect}
      onWrong={onWrong}
    />
  );
}
