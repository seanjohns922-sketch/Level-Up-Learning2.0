import type { RealmLessonTaskSet } from "@/data/activities/realm-lesson-blueprint";
import type { StarpathLessonContent } from "@/data/activities/starpath/lesson-blueprint";
import type { PracticeTask } from "@/data/activities/year1/practice-task";

export const LEVEL_SIX_ARTWORK = "/images/starpath-home-bg-y6.png";

// Choices turn one slot each round and flip after every full turn, so a correct choice listed first
// visits every slot. (Reversing on odd rounds kept a three-choice answer first or last, never in the
// middle, and made answers alternate.)
export function balancedOrder<T>(items: T[], round: number): T[] {
  const n = items.length;
  if (n < 2) return items;
  const r = ((round % n) + n) % n;
  const turned = [...items.slice(r), ...items.slice(0, r)];
  return Math.floor(round / n) % 2 ? turned.reverse() : turned;
}

type TaskGenerator = (round: number, target: number) => PracticeTask;

type L6Variant = "l6Cross" | "l6Coord" | "l6Trans" | "l6Integrate";

export function teaching(heading: string, prompt: string, speakText: string, variant: L6Variant = "l6Cross") {
  let target = 0;
  return () => ({ kind: "starpathShapeIntro", scene: "intro", variant, heading, prompt, speakText, target: ++target }) satisfies PracticeTask;
}

// Most lessons use one generator in two or three slots. Each generator keeps one round counter
// shared by its slots, so it steps through all its questions before any repeat (the old per-slot
// "+1" offsets made the fourth question replay the second).
export function taskSet(generators: [TaskGenerator, TaskGenerator, TaskGenerator], teach: () => PracticeTask, start = 10): RealmLessonTaskSet {
  let target = start;
  const rounds = new Map<TaskGenerator, number>();
  generators.forEach((generator, slot) => { if (!rounds.has(generator)) rounds.set(generator, slot); });
  const next = (generator: TaskGenerator) => () => {
    const round = rounds.get(generator)!;
    rounds.set(generator, round + 1);
    return generator(round, ++target);
  };
  return { teaching: teach, activities: [next(generators[0]), next(generators[1]), next(generators[2])] };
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
    artworkSrc: LEVEL_SIX_ARTWORK,
    teaching: { title: params.title, durationMinutes: 1, taskKind: "starpathShapeIntro" },
    activities: [
      { key: "a1", title: params.activities[0], description: params.activities[0], taskKinds: [params.kinds?.[0] ?? "starpathCrossSection"] },
      { key: "a2", title: params.activities[1], description: params.activities[1], taskKinds: [params.kinds?.[1] ?? "starpathCrossSection"] },
      { key: "a3", title: params.activities[2], description: params.activities[2], taskKinds: [params.kinds?.[2] ?? "starpathCrossSection"] },
    ],
    reflection: { prompt: params.reflection, options: params.reflectionOptions },
    practisedSkills: params.skills,
    nextUpLabel: params.next,
    createTaskSet: params.createTaskSet,
  };
}
