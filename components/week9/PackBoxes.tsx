"use client";

import { MakeGroupsCard } from "@/components/level1/hands-on/ShareCards";

export default function PackBoxes({ total, perBox, onCorrect, onWrong }: { total: number; perBox: number; onCorrect?: () => void; onWrong?: (studentAnswer?: string) => void }) {
  return <MakeGroupsCard prompt={`${total} apples. Pack into boxes of ${perBox}.`} total={total} size={perBox} typed={false} onCorrect={onCorrect} onWrong={onWrong} />;
}
