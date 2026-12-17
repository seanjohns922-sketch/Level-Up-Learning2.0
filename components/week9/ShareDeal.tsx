"use client";

import { ShareFairCard } from "@/components/level1/hands-on/ShareCards";

export default function ShareDeal({ total, groups, onCorrect, onWrong }: { total: number; groups: number; onCorrect?: () => void; onWrong?: (studentAnswer?: string) => void }) {
  return <ShareFairCard prompt={`Deal ${total} counters out to ${groups} children, one at a time.`} total={total} groups={groups} judgeWhenDone onCorrect={onCorrect} onWrong={onWrong} />;
}
