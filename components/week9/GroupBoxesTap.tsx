"use client";

import { ShareGroupsCard } from "@/components/level1/hands-on/ShareCards";

export default function GroupBoxesTap({ total, groups, onCorrect, onWrong }: { total: number; groups: number; onCorrect?: () => void; onWrong?: (studentAnswer?: string) => void }) {
  return <ShareGroupsCard prompt={`Share ${total} into ${groups} groups.`} total={total} groups={groups} typed={false} onCorrect={onCorrect} onWrong={onWrong} />;
}
