import type { RealmLessonTaskSet } from "@/data/activities/realm-lesson-blueprint";
import type { StarpathLessonContent } from "@/data/activities/starpath/lesson-blueprint";
import type { PracticeTask } from "@/data/activities/year1/practice-task";

export const LEVEL_FIVE_ARTWORK = "/images/starpath-home-bg-y5.png";

type TaskGenerator = (round: number, target: number) => PracticeTask;

type L5Variant = "l5Nets" | "l5Coord" | "l5Trans" | "l5Integrate";

type L5Focus = NonNullable<Extract<PracticeTask, { kind: "starpathShapeIntro" }>["l5Focus"]>;

/** A lesson's warm-up: its strand's grid of cards, with the lesson's own card where it has one. */
export function teaching(heading: string, prompt: string, speakText: string, variant: L5Variant = "l5Nets", focus?: L5Focus) {
  let target = 0;
  return () => ({ kind: "starpathShapeIntro", scene: "intro", variant, heading, prompt, speakText, target: ++target, ...(focus ? { l5Focus: focus } : {}) }) satisfies PracticeTask;
}

// Many lessons use one generator in two slots. Starting the slots a round apart made the second
// slot replay the first slot's questions one call later, so each slot starts at its own offset.
const SLOT_OFFSETS = [0, 11, 23] as const;

export function taskSet(generators: [TaskGenerator, TaskGenerator, TaskGenerator], teach: () => PracticeTask, start = 10): RealmLessonTaskSet {
  let target = start;
  const rounds = [...SLOT_OFFSETS];
  return {
    teaching: teach,
    activities: [
      () => generators[0](rounds[0]++, ++target),
      () => generators[1](rounds[1]++, ++target),
      () => generators[2](rounds[2]++, ++target),
    ],
  };
}

export function lessonContent(params: {
  title: string;
  brief: string;
  criteria: [string, string, string];
  activities: [string, string, string];
  kinds?: readonly [PracticeTask["kind"], PracticeTask["kind"], PracticeTask["kind"]];
  reflection: string;
  reflectionOptions: [string, string, string];
  skills: [string, string, string];
  next: string;
  createTaskSet: () => RealmLessonTaskSet;
}): StarpathLessonContent {
  return {
    missionBrief: params.brief,
    successCriteria: params.criteria,
    artworkSrc: LEVEL_FIVE_ARTWORK,
    teaching: { title: params.title, durationMinutes: 1, taskKind: "starpathShapeIntro" },
    activities: [
      { key: "a1", title: params.activities[0], description: params.activities[0], taskKinds: [params.kinds?.[0] ?? "starpathNet"] },
      { key: "a2", title: params.activities[1], description: params.activities[1], taskKinds: [params.kinds?.[1] ?? "starpathNet"] },
      { key: "a3", title: params.activities[2], description: params.activities[2], taskKinds: [params.kinds?.[2] ?? "starpathNet"] },
    ],
    reflection: { prompt: params.reflection, options: params.reflectionOptions },
    practisedSkills: params.skills,
    nextUpLabel: params.next,
    createTaskSet: params.createTaskSet,
  };
}
