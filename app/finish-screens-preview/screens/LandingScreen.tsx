"use client";

import { realmWeekGateHref } from "@/lib/world3d/return-context";
import type { CanonicalRealmId } from "@/lib/realms/realm-registry";
import { levelFor, type PreviewOptions } from "./types";

/**
 * Where Continue lands. Today: back on the results page (the card just closes). New: the realm's
 * 3D world, standing at the Week 1 gate and facing it. Teacher preview, so nothing is saved.
 */
export default function LandingScreen({ v, band, realm }: PreviewOptions) {
  const level = levelFor(band);
  const realmQuery = realm === "number" ? "" : `&realm_id=${realm}`;
  const src = v === "today"
    ? `/results?year=${encodeURIComponent(level)}&score=11&total=30${realmQuery}&teacher_preview=1`
    : realmWeekGateHref(realm as CanonicalRealmId, level, 1, true);
  return <iframe title="Where Continue lands" src={src} className="fixed inset-0 h-dvh w-screen border-0" />;
}
