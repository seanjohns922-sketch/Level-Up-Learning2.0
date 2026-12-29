"use client";

import { ShareGroupsCard } from "@/components/level1/hands-on/ShareCards";

export default function GroupBoxesInput({ total, groups, onCorrect, onWrong }: { total: number; groups: number; onCorrect?: () => void; onWrong?: (studentAnswer?: string) => void }) {
  return <ShareGroupsCard prompt={`${total} shared into ${groups} groups. How many in each?`} total={total} groups={groups} typed onCorrect={onCorrect} onWrong={onWrong} />;
}
