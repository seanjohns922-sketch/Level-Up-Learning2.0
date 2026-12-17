"use client";

import { MakeGroupsCard } from "@/components/level1/hands-on/ShareCards";

export default function HowManyGroups({ total, size, onCorrect, onWrong }: { total: number; size: number; onCorrect?: () => void; onWrong?: (studentAnswer?: string) => void }) {
  return <MakeGroupsCard prompt={`${total} counters. Group size = ${size}. How many groups?`} total={total} size={size} typed onCorrect={onCorrect} onWrong={onWrong} />;
}
