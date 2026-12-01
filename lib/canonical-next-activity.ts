import type { StudentProgress } from "@/data/progress";
import { buildLessonRoute } from "@/lib/lesson-routing";
import {
  getFirstIncompleteRequiredWeek,
  getRecommendedAssignedWeek,
  getWeekProgress,
  isOpenPracticePlan,
  isPosttestOpen,
  normalizeWeekList,
  type ProgramProgressStore,
} from "@/lib/program-progress";
import { getLastProgramWeek } from "@/lib/program-weeks";
import { liveExpeditionHref } from "@/lib/expedition-release";
import type { LiveRealmId } from "@/lib/realms/realm-registry";

export type CanonicalNextActivity = {
  type: "lesson" | "quiz" | "posttest" | "realm-complete";
  label: string;
  route: string;
  week?: number;
  lessonNumber?: number;
};

function realmQuery(realmId: LiveRealmId) {
  return realmId === "number" ? "" : `&realm_id=${encodeURIComponent(realmId)}`;
}

export function resolveCanonicalNextActivity(input: {
  realmId: LiveRealmId;
  progress: StudentProgress;
  store: ProgramProgressStore;
}): CanonicalNextActivity {
  const { realmId, progress, store } = input;
  const year = progress.year;
  if (progress.status === "PASSED") {
    return { type: "realm-complete", label: `${year} complete`, route: `/${realmId === "number" ? "number-nexus" : realmId === "measurement" ? "measurelands" : realmId === "space" ? "starpath" : "statistica"}` };
  }

  const requiredWeeks = progress.requiredWeeks ?? [];
  const lastWeek = getLastProgramWeek(realmId, year);
  const finalLessonsDone = getWeekProgress(store, year, lastWeek, realmId).lessonsCompleted.filter(Boolean).length === 3;
  const lessonActivity = (week: number, lessonNumber: number): CanonicalNextActivity => ({
    type: "lesson",
    label: `Week ${week} Lesson ${lessonNumber}`,
    route: buildLessonRoute({ yearLabel: year, week, lessonNumber, realmId }),
    week,
    lessonNumber,
  });
  const nextLesson = (week: number) => {
    const { lessonsCompleted } = getWeekProgress(store, year, week, realmId);
    return [1, 2, 3].find((lesson) => !lessonsCompleted[lesson - 1]);
  };

  if (isPosttestOpen(store, progress, realmId)) {
    // After a failed post-test, suggest lessons they haven't done from the weeks it recommended.
    // These are only suggestions: the retry is already open.
    if (isOpenPracticePlan(requiredWeeks, progress.optionalWeeks, realmId, year)) {
      for (const week of normalizeWeekList(progress.lastPostTestProfile?.recommendedWeeks, realmId, year)) {
        const lessonNumber = nextLesson(week);
        if (lessonNumber != null) return lessonActivity(week, lessonNumber);
      }
    }
    return {
      type: "posttest",
      label: `${year} Post-Test`,
      route: `/posttest?year=${encodeURIComponent(year)}${realmQuery(realmId)}`,
    };
  }

  const assignedWeek = getRecommendedAssignedWeek(
    store,
    year,
    progress.assignedWeek,
    requiredWeeks,
    realmId,
    progress.teacherAdvancedWeeks,
  );
  // The final week has no quiz. Once its lessons are done, go back to whatever still holds up the post-test.
  const week = assignedWeek === lastWeek && finalLessonsDone
    ? getFirstIncompleteRequiredWeek(store, year, requiredWeeks, realmId, progress.teacherAdvancedWeeks) ?? assignedWeek
    : assignedWeek;
  const lessonNumber = nextLesson(week);
  if (lessonNumber != null) return lessonActivity(week, lessonNumber);

  return {
    type: "quiz",
    label: `Week ${week} Quiz`,
    route: liveExpeditionHref(year, realmId, week, "quiz") ?? `/session?year=${encodeURIComponent(year)}&week=${week}&type=quiz&n=1${realmQuery(realmId)}`,
    week,
  };
}
