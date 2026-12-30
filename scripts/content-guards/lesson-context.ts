// What a lesson teaches, for judging teaching intent: the week topic, the lesson title and focus, and
// its Australian Curriculum codes. Read from the same programs the app plans from (getCurriculumPlan),
// with Pattern Peaks and Chance Hollow (Levels 3–6) from their own programs, as sources.ts draws them.
import { getCurriculumPlan } from "@/data/programs/genres";
import { CHANCE_HOLLOW_PROGRAMS } from "@/data/programs/chanceHollow";
import { PATTERN_PEAKS_PROGRAMS, type PatternPeaksYearLabel } from "@/data/programs/patternPeaks";
import type { WeekPlan } from "@/data/programs/year1";
import { REALMS, type Realm } from "@/scripts/content-guards/types";

export type LessonContext = { topic: string; title: string; focus: string; codes: string[] };

const yearLabel = (level: number) => (level === 0 ? "Prep" : `Year ${level}`);

function weeksOf(level: number, realm: Realm): WeekPlan[] {
  if (level >= 3 && level <= 6 && realm === "pattern") return PATTERN_PEAKS_PROGRAMS[yearLabel(level) as PatternPeaksYearLabel] ?? [];
  if (level >= 3 && level <= 6 && realm === "chance") return (CHANCE_HOLLOW_PROGRAMS[level as 3 | 4 | 5 | 6] ?? []) as WeekPlan[];
  return getCurriculumPlan(yearLabel(level), realm);
}

/** Every lesson's context for one level, keyed `realm|week|lesson`. */
export function lessonContexts(level: number): Map<string, LessonContext> {
  const contexts = new Map<string, LessonContext>();
  for (const realm of REALMS) {
    for (const week of weeksOf(level, realm)) {
      for (const lesson of week.lessons ?? []) {
        contexts.set(`${realm}|${week.week}|${lesson.lesson}`, {
          topic: week.topic ?? "",
          title: lesson.title ?? "",
          focus: lesson.focus ?? "",
          codes: [...new Set([...(lesson.curriculum ?? []), ...(week.curriculum ?? [])].map(String))],
        });
      }
    }
  }
  return contexts;
}

export const contextText = (context: LessonContext | undefined) => (context ? `${context.topic} · ${context.title} · ${context.focus}` : "");
