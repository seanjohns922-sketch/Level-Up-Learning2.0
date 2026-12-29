"use client";

import { ShareFairCard } from "@/components/level1/hands-on/ShareCards";

export default function ShareDrag({ total, groups, onCorrect, onWrong }: { total: number; groups: number; onCorrect?: () => void; onWrong?: (studentAnswer?: string) => void }) {
  return <ShareFairCard prompt={`Share ${total} counters between ${groups} children.`} total={total} groups={groups} onCorrect={onCorrect} onWrong={onWrong} />;
}
