import { notFound, redirect } from "next/navigation";
import { finalWeekQuizRedirect } from "@/lib/assessment-routes";
import { formatStudentLevelLabel } from "@/lib/studentLevelLabel";
import StarpathVoyageQuiz from "@/components/starpath/StarpathVoyageQuiz";
import AttemptQuiz from "@/components/quiz/AttemptQuiz";
import { CanonicalRealmActivityGate } from "@/components/realms/CanonicalRealmActivityGate";
import { getPatternPeaksWeeklyQuizTasks } from "@/data/activities/patternPeaks/weeklyQuizBank";
import { PATTERN_PEAKS_PROGRAMS, type PatternPeaksYearLabel } from "@/data/programs/patternPeaks";
import { buildRealmProgramHref } from "@/lib/realms/realm-journey";

export const dynamic = "force-dynamic";

function parseLevel(value: string) {
  const match = /^(?:Year\s*)?([3-6])$/i.exec(decodeURIComponent(value));
  return match ? (Number(match[1]) as 3 | 4 | 5 | 6) : null;
}

function parseWeek(value: string) {
  const week = Number(value);
  return Number.isInteger(week) && week >= 1 && week <= 7 ? week : null;
}

export default async function PatternPeaksQuizPage({ params, searchParams }: {
  params: Promise<{ level: string; week: string }>;
  searchParams: Promise<{ teacher_preview?: string }>;
}) {
  const route = await params;
  const query = await searchParams;
  const level = parseLevel(route.level);
  const postTest = level && finalWeekQuizRedirect({ year: `Year ${level}`, realmId: "pattern", week: route.week, teacherPreview: query.teacher_preview === "1" });
  if (postTest) redirect(postTest);
  const week = parseWeek(route.week);
  if (!level || !week) notFound();

  const year = `Year ${level}` as PatternPeaksYearLabel;
  const weekPlan = PATTERN_PEAKS_PROGRAMS[year][week - 1];
  const tasks = getPatternPeaksWeeklyQuizTasks(level, week);
  if (!weekPlan || !tasks || tasks.length !== 15) notFound();

  const teacherPreview = query.teacher_preview === "1";
  const quiz = {
    level: year,
    levelLabel: formatStudentLevelLabel(year),
    week,
    title: `${weekPlan.topic} Quiz`,
    coverage: `15 independent questions: five from each lesson`,
    lessonTitles: weekPlan.lessons.map((lesson) => lesson.title) as [string, string, string],
    lessonCurriculumCodes: weekPlan.lessons.map((lesson) => [...lesson.curriculum]) as [string[], string[], string[]],
    lessonSkillIds: weekPlan.lessons.map((lesson) => [lesson.id]) as [string[], string[], string[]],
    weekHref: buildRealmProgramHref({ realmId: "pattern", year, week, preview: teacherPreview }),
    nextWeekHref: week < PATTERN_PEAKS_PROGRAMS[year].length ? buildRealmProgramHref({ realmId: "pattern", year, week: week + 1, preview: teacherPreview }) : undefined,
  };
  return (
    <CanonicalRealmActivityGate realmId="pattern" year={year} week={week} activity="quiz">
      {/* Level 4 draws its own numbers for each attempt (L4-ALL-J01); other levels keep their fixed quiz. */}
      {level === 4 ? <AttemptQuiz realm="pattern" level={4} quiz={quiz} /> : <StarpathVoyageQuiz realm="pattern" quiz={quiz} tasks={tasks} />}
    </CanonicalRealmActivityGate>
  );
}
