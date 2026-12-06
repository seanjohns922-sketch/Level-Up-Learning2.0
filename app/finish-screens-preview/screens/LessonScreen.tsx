"use client";

import { useEffect } from "react";
import SpeedRound from "@/components/activities/SpeedRound";
import GroundLessonFinish from "@/components/lesson/GroundLessonFinish";
import LessonCoachReview from "@/components/lesson/LessonCoachReview";
import { LessonCompleteCard } from "@/components/lesson/LessonCompleteCard";
import LessonMistakesStep from "@/components/lesson/LessonMistakesStep";
import LessonReflection from "@/components/lesson/LessonReflection";
import { xpAwardDone } from "@/lib/xp-award-store";
import { realmFixture } from "./realmFixtures";
import { levelFor, type PreviewOptions } from "./types";

type Props = PreviewOptions & { replay: () => void };

/** Fixture numbers for a lesson that went well (pass) or was a struggle (not yet). */
function lessonFixture({ band, result, realm }: Props) {
  const passed = result === "pass";
  const fx = realmFixture(realm, band);
  return { fx, passed, accuracy: passed ? 87 : 46, correct: passed ? 13 : 7, level: levelFor(band), levelNumber: band === "junior" ? 1 : 4 };
}

/** Lesson end, the real screen: stars, XP, how it went, confidence and Continue. */
export default function LessonScreen(props: Props) {
  const { fx, passed, accuracy, correct, level, levelNumber } = lessonFixture(props);
  useEffect(() => { xpAwardDone("lesson", 40); }, []);
  return (
    <LessonReflection
      lessonId="preview-lesson"
      lessonTitle={fx.lesson.title}
      level={level}
      levelNumber={levelNumber}
      week={fx.lesson.week}
      accuracy={accuracy}
      questionsAnswered={15}
      correctAnswers={correct}
      bestChain={passed ? 6 : 2}
      nextUpLabel={`Week ${fx.lesson.week} · Lesson ${fx.lesson.lesson + 1}`}
      realmId={fx.realm}
      onComplete={() => { props.replay(); return false; }}
    />
  );
}

/** Coach Review, the first step after a lesson. */
export function LessonCoachScreen(props: Props) {
  const { fx, passed, levelNumber } = lessonFixture(props);
  return (
    <LessonCoachReview
      levelNumber={levelNumber}
      realmId={fx.realm}
      onContinue={props.replay}
      review={{
        practised: [fx.lesson.title, fx.quiz.topic],
        didWell: passed ? [`You worked through ${fx.lesson.title} with care.`] : [],
        keepPractising: passed ? [] : [`Have another go at ${fx.lesson.title}.`],
        coachTip: "Check each answer once before you move on.",
        nextUpLabel: `Week ${fx.lesson.week} · Lesson ${fx.lesson.lesson + 1}`,
      }}
    />
  );
}

/** The "Review my mistakes" step, when some answers were wrong. */
export function LessonMistakesScreen(props: Props) {
  const { fx, passed, level } = lessonFixture(props);
  return <LessonMistakesStep count={passed ? 2 : 8} realmId={fx.realm} level={level} junior={props.band === "junior"} onReview={props.replay} onFinish={props.replay} />;
}

/** The last step for a lesson with no bespoke card, and Ground's own lesson finish. */
export function LessonCompleteScreen(props: Props) {
  const { fx, accuracy, correct } = lessonFixture(props);
  useEffect(() => { xpAwardDone("lesson", 40); }, []);
  if (props.band === "junior") {
    return <GroundLessonFinish realmId={fx.realm} title="You counted collections to 5!" unlockText="Lesson 2 unlocked." accuracy={accuracy} week={1} onContinue={props.replay} />;
  }
  return <LessonCompleteCard lessonTitle={fx.lesson.title} questionsAnswered={15} correctAnswers={correct} accuracy={accuracy} realmId={fx.realm} onExit={props.replay} />;
}

/** The end of an in-lesson Speed Round (it runs for one second here). */
export function SpeedRoundScreen({ replay }: Props) {
  return (
    <div className="grid min-h-dvh place-items-center bg-[#0b0d12] p-6">
      <div className="w-full max-w-xl">
        <SpeedRound questionData={{ kind: "speed_round", prompt: "Speed round", durationSeconds: 1 }} onCorrect={replay} />
      </div>
    </div>
  );
}
