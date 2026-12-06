"use client";

import CanonicalStudentAvatar from "@/components/avatar/CanonicalStudentAvatar";
import FinishStage from "@/components/finish/FinishStage";
import { FinishActions, FinishExplorer, FinishKicker, FinishLine, FinishStars, FinishTitle, FinishXp } from "@/components/finish/FinishParts";
import { useBankedXp } from "./useBankedXp";

/** The finish screen for Ground's own lessons: one column, big stars and XP, and one giant button. */
export default function GroundLessonFinish({
  realmId,
  title,
  unlockText,
  accuracy,
  week,
  onContinue,
}: {
  realmId: string;
  title: string;
  /** "Lesson 2 unlocked." */
  unlockText: string;
  accuracy: number;
  week: number;
  onContinue: () => void;
}) {
  const xp = useBankedXp("lesson");
  const stars = accuracy >= 85 ? 3 : accuracy >= 60 ? 2 : 1;
  return (
    <FinishStage
      realmId={realmId}
      levelLabel="Ground Level"
      band="junior"
      speech={`Lesson complete. ${title} ${unlockText} You got ${stars} star${stars === 1 ? "" : "s"}. ${xp.spoken} Press Continue to go back to Week ${week}.`}
    >
      <div className="flex w-full max-w-[980px] items-center justify-center gap-10">
        <div className="hidden md:block">
          <FinishExplorer><CanonicalStudentAvatar height={330} /></FinishExplorer>
        </div>
        <div className="flex flex-col items-center gap-5 text-center">
          <FinishKicker>LESSON COMPLETE</FinishKicker>
          <FinishTitle size="lg">{title}</FinishTitle>
          <FinishStars earned={stars} size={84} />
          <FinishXp xp={xp} size="lg" />
          <FinishLine delay={1.2}>{unlockText}</FinishLine>
          <div className="mt-2 w-[460px] max-w-full">
            <FinishActions band="junior" primary={{ label: "Continue", detail: `Back to Week ${week}`, onClick: onContinue }} />
          </div>
        </div>
      </div>
    </FinishStage>
  );
}
