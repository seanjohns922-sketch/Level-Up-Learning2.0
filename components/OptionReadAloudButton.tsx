"use client";

import type { SyntheticEvent } from "react";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import { useLessonLevel } from "@/lib/level1-look";

/** How much of the speaker, from its middle, still reads aloud at Level 2: the inner two thirds. */
const LEVEL_TWO_SPEAKER_REACH = 0.32;

export default function OptionReadAloudButton({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  // Level 2 (7-year-olds on old iPads): the speaker sits inside an answer card's corner, so only a tap
  // on its middle reads aloud. A tap on its edge is a near miss on the card, and answers it instead.
  const nearMissAnswers = useLessonLevel() === 2;
  const onSpeaker = (box: DOMRect, x: number, y: number) =>
    !nearMissAnswers || Math.hypot(x - (box.left + box.width / 2), y - (box.top + box.height / 2)) <= Math.min(box.width, box.height) * LEVEL_TWO_SPEAKER_REACH;
  const keepToSpeaker = (event: SyntheticEvent<HTMLElement>, x: number, y: number) => {
    if (onSpeaker(event.currentTarget.getBoundingClientRect(), x, y)) event.stopPropagation();
  };
  return (
    <span
      className={className}
      onClickCapture={(event) => {
        // A keyboard press has no position (detail 0): it always reads aloud.
        if (event.detail === 0 || onSpeaker(event.currentTarget.getBoundingClientRect(), event.clientX, event.clientY)) return;
        event.stopPropagation();
        event.preventDefault();
        (event.currentTarget.parentElement?.closest('button, [role="button"]') as HTMLElement | null)?.click();
      }}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => keepToSpeaker(e, e.clientX, e.clientY)}
      onMouseDown={(e) => keepToSpeaker(e, e.clientX, e.clientY)}
      onTouchStart={(e) => keepToSpeaker(e, e.touches[0]?.clientX ?? 0, e.touches[0]?.clientY ?? 0)}
    >
      <ReadAloudBtn text={text} kind="option" />
    </span>
  );
}
