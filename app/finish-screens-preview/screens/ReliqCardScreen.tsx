"use client";

import LegendUnlockReveal from "@/components/LegendUnlockReveal";
import { getLegendForYear, normalizeLegendRealmId } from "@/data/legends";
import { levelFor, type PreviewOptions } from "./types";

/**
 * The RELIQ card after a first pre-test. Not yet: the card for the level below and Continue into Week 1.
 * Pass: this level's card and Continue to the next level's pre-test.
 */
export default function ReliqCardScreen({ band, result, realm, replay }: PreviewOptions & { replay: () => void }) {
  const level = levelFor(band);
  const passed = result === "pass";
  const legend = getLegendForYear(passed ? level : band === "junior" ? "Prep" : "Year 3", normalizeLegendRealmId(realm));
  const nextLevel = band === "junior" ? "Level 2" : "Level 5";
  return (
    <LegendUnlockReveal
      legend={legend}
      scorePercent={passed ? 90 : undefined}
      headerTitle={passed ? "LEVEL COMPLETE!" : "GREAT EFFORT!"}
      scoreLabel={passed ? "Well done" : undefined}
      onContinue={replay}
      onViewLegends={replay}
      continueDetail={passed ? `${nextLevel} pre-test` : "Week 1 · Lesson 1"}
    />
  );
}
