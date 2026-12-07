"use client";

import { deviceSeenList } from "@/lib/device-seen-list";
import { realmOpenSeenId } from "@/lib/realm-open";

const seenRealmOpens = deviceSeenList("lul_realm_open_seen_v1");

export function hasSeenRealmOpen(realmId: string, yearLabel: string) {
  return seenRealmOpens.has(realmOpenSeenId(realmId, yearLabel));
}

export function markRealmOpenSeen(realmId: string, yearLabel: string) {
  seenRealmOpens.mark(realmOpenSeenId(realmId, yearLabel));
}

export function resetRealmOpensForCurrentScope() {
  seenRealmOpens.reset();
}
