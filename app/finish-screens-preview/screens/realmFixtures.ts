import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { getChanceHollowWeeklyQuizTasks } from "@/data/activities/chanceHollow/weeklyQuizBank";
import { getPatternPeaksWeeklyQuizTasks } from "@/data/activities/patternPeaks/weeklyQuizBank";
import { getStarpathQuizTasks } from "@/data/activities/starpath/ground/week1Quiz";
import { getStatisticaWeeklyQuizTasks } from "@/data/activities/statistica/weeklyQuizBank";
import { getLegendForYear, normalizeLegendRealmId } from "@/data/legends";
import { genreIdForRealm, getCurriculumPlan } from "@/data/programs/genres";
import { tryNormalizeStarpathLevel } from "@/lib/starpath-levels";
import type { PreviewOptions } from "./types";

/** The six learning realms the preview can show, with their display names. */
export const REALMS = [
  { id: "number", name: "Number Nexus" },
  { id: "measurement", name: "Measurelands" },
  { id: "space", name: "Starpath" },
  { id: "pattern", name: "Pattern Peaks" },
  { id: "statistics", name: "Statistica" },
  { id: "chance", name: "Chance Hollow" },
] as const;
export type PreviewRealm = (typeof REALMS)[number]["id"];

export const realmName = (realm: string) => REALMS.find((r) => r.id === realm)?.name ?? "Number Nexus";
export const asRealm = (realm: string): PreviewRealm => (REALMS.some((r) => r.id === realm) ? (realm as PreviewRealm) : "number");

/** Pattern Peaks and Chance Hollow start at Level 3, so they have no junior (Ground–Level 2) screens. */
export const hasJunior = (realm: string) => realm !== "pattern" && realm !== "chance";

/** Ground–Level 2 fixtures use Level 1, Levels 3–6 use Level 4. */
export const fixtureYear = (band: PreviewOptions["band"]) => (band === "junior" ? "Year 1" : "Year 4");
export const fixtureLevelLabel = (band: PreviewOptions["band"]) => (band === "junior" ? "Level 1" : "Level 4");

function plan(realm: PreviewRealm, year: string) {
  return getCurriculumPlan(year, genreIdForRealm(realm));
}

const titleOf = (week: { topic: string } | undefined, fallback: string) => week?.topic ?? fallback;

/** A short title for a week or lesson (long curriculum titles are trimmed at a dash or colon). */
const short = (text: string) => text.split(/\s[–—-]\s|:\s/)[0]!.trim();

/** Realm-true fixture text for every finish screen: titles come from that realm's own program. */
export function realmFixture(realmOption: string, band: PreviewOptions["band"]) {
  const realm = asRealm(realmOption);
  const year = fixtureYear(band);
  const weeks = plan(realm, year);
  const week = (n: number) => weeks[n - 1];
  const lessonTitle = (w: number, l: number) => short(week(w)?.lessons[l - 1]?.title ?? `Week ${w} lesson ${l}`);
  const topic = (w: number) => short(titleOf(week(w), `Week ${w}`));
  const creature = getLegendForYear(year, normalizeLegendRealmId(realm)).name.split(" ")[0]!;
  return {
    realm,
    name: realmName(realm),
    year,
    levelLabel: fixtureLevelLabel(band),
    creature,
    lesson: { week: 3, lesson: 1, title: lessonTitle(3, 1) },
    quiz: { week: 2, topic: topic(2), lessonTitles: [lessonTitle(2, 1), lessonTitle(2, 2), lessonTitle(2, 3)] as [string, string, string] },
    posttestPlan: [{ week: 5, skill: topic(5) }, { week: 8, skill: topic(Math.min(8, weeks.length || 8)) }],
    strengths: [topic(1), topic(2)],
    growth: { strongest: topic(1), keepPractising: topic(5) },
    battleTopic: topic(3),
    /** Missions and voyages are Starpath's words; other realms have lessons and quizzes. */
    unit: realm === "space" ? "Mission" : "Lesson",
  };
}

/** The realm's own 15 weekly-quiz questions where a bank exists (Number and Measurelands quizzes live in /session). */
export function realmQuizTasks(realmOption: string, band: PreviewOptions["band"], lessonTitles: [string, string, string]): PracticeTask[] {
  const realm = asRealm(realmOption);
  const level = band === "junior" ? 1 : 4;
  const bank =
    realm === "pattern" ? getPatternPeaksWeeklyQuizTasks(level, 2)
    : realm === "statistics" ? getStatisticaWeeklyQuizTasks(level, 2)
    : realm === "chance" ? getChanceHollowWeeklyQuizTasks(level, 2)
    : realm === "space" ? getStarpathQuizTasks(tryNormalizeStarpathLevel(fixtureYear(band)) ?? "ground", 2)
    : null;
  if (bank?.length === 15) return bank;
  // Stand-in questions labelled with this realm's own lessons, so the review never shows another realm.
  return lessonTitles.flatMap((title, lesson) => Array.from({ length: 5 }, (_, i): PracticeTask => ({
    kind: "patternPeaksQuestion",
    prompt: `${title}: question ${i + 1}`,
    speakText: `${title}: question ${i + 1}`,
    target: 1,
    question: { kind: "typed_response", prompt: `${title}: question ${i + 1}`, answer: String(lesson * 5 + i + 1), placeholder: "Type your answer" },
    feedback: { correct: "Correct.", wrong: "Check this one again." },
  })));
}
