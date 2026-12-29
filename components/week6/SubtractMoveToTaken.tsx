"use client";

import { TakeAwayCard } from "@/components/level1/hands-on/ActOutCards";

/** Move the counters being taken away onto the Taken away mat. */
export default function SubtractMoveToTaken({ total, remove, onCorrect, onWrong }: {
  total: number;
  remove: number;
  onCorrect?: () => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  return <TakeAwayCard prompt={`${total} - ${remove}. Move ${remove} into the Taken away box.`} total={total} remove={remove} onCorrect={onCorrect} onWrong={onWrong} />;
}
