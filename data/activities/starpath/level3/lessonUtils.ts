import type { RealmLessonTaskSet } from "@/data/activities/realm-lesson-blueprint";
import type { StarpathLessonContent } from "@/data/activities/starpath/lesson-blueprint";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { lessonActivities, type TaskGenerator } from "./taskRounds";
import { LEVEL_THREE_ARTWORK } from "./week1";

export function teaching(variant: "mapLocate" | "mapPositions" | "mapRoute" | "mapMission" | "mapDebug" | "objectFeatures", heading: string, prompt: string, speakText: string) {
  let target = 0;
  return () => ({ kind: "starpathShapeIntro", scene: "intro", variant, heading, prompt, speakText, target: ++target }) satisfies PracticeTask;
}

export function taskSet(generators: [TaskGenerator, TaskGenerator, TaskGenerator], teach: () => PracticeTask, start = 10): RealmLessonTaskSet {
  return { teaching: teach, activities: lessonActivities(generators, start) };
}

export function lessonContent(params: {
  title: string;
  brief: string;
  criteria: [string, string, string];
  activities: [string, string, string];
  kinds: [PracticeTask["kind"], PracticeTask["kind"], PracticeTask["kind"]];
  reflection: string;
  reflectionOptions: [string, string, string];
  skills: [string, string, string];
  next: string;
  createTaskSet: () => RealmLessonTaskSet;
}): StarpathLessonContent {
  return {
    missionBrief: params.brief,
    successCriteria: params.criteria,
    artworkSrc: LEVEL_THREE_ARTWORK,
    teaching: { title: params.title, durationMinutes: 1, taskKind: "starpathShapeIntro" },
    activities: [
      { key: "a1", title: params.activities[0], description: params.activities[0], taskKinds: [params.kinds[0]] },
      { key: "a2", title: params.activities[1], description: params.activities[1], taskKinds: [params.kinds[1]] },
      { key: "a3", title: params.activities[2], description: params.activities[2], taskKinds: [params.kinds[2]] },
    ],
    reflection: { prompt: params.reflection, options: params.reflectionOptions },
    practisedSkills: params.skills,
    nextUpLabel: params.next,
    createTaskSet: params.createTaskSet,
  };
}

/** A well-mixed number from a round, so a task's parts (and its answer's place) do not move in step. */
export function mix(seed: number) {
  let hash = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b);
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
  return (hash ^ (hash >>> 16)) >>> 0;
}

/** The items turned round by a step taken from the round, so the answer can sit in any slot. */
export function seededRotate<T>(items: readonly T[], round: number): T[] {
  const shift = items.length ? mix(round * 5 + 3) % items.length : 0;
  return [...items.slice(shift), ...items.slice(0, shift)];
}
