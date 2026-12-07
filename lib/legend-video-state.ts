"use client";

import { deviceSeenList } from "@/lib/device-seen-list";

const seenLegendVideos = deviceSeenList("lul_legend_unlock_video_seen_v1");

export function hasSeenLegendUnlockVideo(legendId: string) {
  return seenLegendVideos.has(legendId);
}

export function markLegendUnlockVideoSeen(legendId: string) {
  seenLegendVideos.mark(legendId);
}

export function resetLegendUnlockVideosForCurrentScope() {
  seenLegendVideos.reset();
}
