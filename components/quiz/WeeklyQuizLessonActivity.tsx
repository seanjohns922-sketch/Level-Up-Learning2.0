"use client";

import { LessonRenderer } from "@/components/lesson/LessonRenderer";
import QuizAnswerLock from "@/components/quiz/QuizAnswerLock";
import type { Year2QuestionData } from "@/data/activities/year2/lessonEngine";
import type { LessonActivity } from "@/data/programs/types";
import { NewLookScope } from "@/lib/level1-look";
import type { QuizActivityResult } from "@/lib/quiz-first-answer";

/**
 * One lesson-activity question in the session weekly quiz: a typed answer, fraction boxes, an order,
 * a number line and the other lesson cards. The first checked answer is the one scored and reviewed:
 * after it is recorded the card locks, and any later check is ignored. Lessons keep their retries.
 */
export default function WeeklyQuizLessonActivity({
  activity,
  questionData,
  prompt,
  realmId,
  level,
  result,
  onRecord,
}: {
  activity: LessonActivity;
  questionData: Year2QuestionData;
  prompt: string;
  realmId: string;
  level: number;
  result: QuizActivityResult | undefined;
  onRecord: (answer: { correct: boolean; response?: string }) => void;
}) {
  const locked = result?.answered === true;
  const record = (answer: { correct: boolean; response?: string }) => {
    if (!locked) onRecord(answer);
  };
  return (
    <NewLookScope level={level} realm={realmId}>
      <QuizAnswerLock locked={locked}>
        <LessonRenderer
          initialResponse={result?.response}
          answerLocked={locked}
          activity={activity}
          realmId={realmId}
          prompt={prompt}
          questionData={questionData}
          renderMode="quiz"
          outlineFractionBoxes={level === 6}
          onCorrect={(response) => record({ correct: true, response })}
          // An empty answer (a Level 7 box being edited before its first check) is not an answer.
          onWrong={(response) => {
            if (response !== "") record({ correct: false, response });
          }}
        />
      </QuizAnswerLock>
    </NewLookScope>
  );
}
