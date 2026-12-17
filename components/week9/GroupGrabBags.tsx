"use client";

import { MakeGroupsCard } from "@/components/level1/hands-on/ShareCards";

export default function GroupGrabBags({ total, size, onCorrect, onWrong }: { total: number; size: number; onCorrect?: () => void; onWrong?: (studentAnswer?: string) => void }) {
  return <MakeGroupsCard prompt={`Make equal groups of ${size} from ${total} counters.`} total={total} size={size} typed={false} onCorrect={onCorrect} onWrong={onWrong} />;
}
