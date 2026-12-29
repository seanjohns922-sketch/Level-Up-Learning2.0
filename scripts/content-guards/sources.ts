// Every lesson generator and weekly quiz builder for one level, drawn headlessly through the same
// entry points the app uses. Adapted from the December 2026 answer-integrity sweep (dump.ts):
//   - lessons: the Number lesson engine and legacy week files, the Measurelands registries, the
//     Starpath / Statistica / Chance Hollow task sets, the Pattern Peaks generator, and the Level 7
//     and Level 8 question functions;
//   - quizzes: the session quiz builder extracted from app/session/page.tsx (Number and
//     Measurelands, Ground to Level 7) and each realm's own weekly quiz bank.
// Math.random is a seeded PRNG, seeded once per lesson slot or quiz build, so every run is the same.
import { pathToFileURL } from "node:url";
import { programs } from "@/data/programs/index";
import { getProgramForYear } from "@/data/programs/index";
import { getCurriculumPlan } from "@/data/programs/genres";
import type { Lesson, WeekPlan } from "@/data/programs/year1";
import { buildLessonActivityPool, generateQuestion, getLevelForLesson } from "@/data/activities/year2/lessonEngine";
import { STATISTICA_PROGRAMS } from "@/data/programs/statistica";
import { CHANCE_HOLLOW_PROGRAMS } from "@/data/programs/chanceHollow";
import { PATTERN_PEAKS_PROGRAMS, type PatternPeaksYearLabel } from "@/data/programs/patternPeaks";
import { generatePatternPeaksQuestion } from "@/data/activities/patternPeaks/generator";
import { getStarpathQuizTasks } from "@/data/activities/starpath/ground/week1Quiz";
import { getStatisticaWeeklyQuizTasks } from "@/data/activities/statistica/weeklyQuizBank";
import { getChanceHollowWeeklyQuizTasks } from "@/data/activities/chanceHollow/weeklyQuizBank";
import { getPatternPeaksWeeklyQuizTasks } from "@/data/activities/patternPeaks/weeklyQuizBank";
import { CAVE7_WEEK_COUNTS } from "@/lib/cave7-config";
import { LEVEL8_WEEK_COUNTS, type Level8Realm } from "@/lib/level8-config";
import { REALMS, type Realm } from "@/scripts/content-guards/types";
import type { Draw, Item } from "@/scripts/content-guards/types";

export type SourceOptions = {
  /** Draws per lesson activity slot. */
  lessonSeeds: number;
  /** Builds per weekly quiz. */
  quizBuilds: number;
  /** The module extracted from app/session/page.tsx (see session-quiz-module.ts). */
  sessionModule: string;
};

export type SourceError = { realm: Realm | "harness"; src: Draw["src"]; week: number; where: string; error: string };

type Fn = (...args: unknown[]) => unknown;
type Mod = Record<string, unknown>;
type TaskSet = { teaching?: Fn; activities?: Fn[] };

const DIFFICULTIES = ["easy", "medium", "hard"] as const;
const LEVEL7_ROLES = ["fast_thinking", "reasoning", "apply_create"] as const;
const LEVEL_NAMES = ["GROUND", "LEVEL_ONE", "LEVEL_TWO", "LEVEL_THREE", "LEVEL_FOUR", "LEVEL_FIVE", "LEVEL_SIX"];

function fn(mod: Mod, name: string): Fn {
  const value = mod[name];
  if (typeof value !== "function") throw new Error(`missing export ${name}`);
  return value as Fn;
}

// ---------- Seeded random (mulberry32), seeded once per lesson slot or quiz build ----------
let state = 1;
export function reseed(key: string) {
  let hash = 2166136261;
  for (const char of key) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  state = hash >>> 0 || 1;
}
export function installSeededRandom() {
  Math.random = () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const lessonNumberOf = (id: string, fallback: number) => Number(/-l(\d+)$/.exec(id)?.[1] ?? fallback);
const plainItem = (value: unknown): Item | null => (value && typeof value === "object" && !Array.isArray(value) ? (value as Item) : null);

/** Where a weekly quiz question came from: its own tag, else its slot (5 per lesson, in order). */
export function quizQuestionLesson(question: Item, index: number): number {
  for (const key of ["lessonTag", "lessonNumber"] as const) {
    const value = Number(question[key]);
    if (Number.isInteger(value) && value >= 1 && value <= 3) return value;
  }
  for (const key of ["sourceLessonId", "lessonId"] as const) {
    const match = typeof question[key] === "string" ? /-l(\d+)$/.exec(question[key] as string) : null;
    if (match) return Number(match[1]);
  }
  return Math.floor(index / 5) + 1;
}

export class LevelSources {
  readonly errors: SourceError[] = [];
  readonly level: number;
  private readonly yearLabel: string;
  private readonly options: SourceOptions;
  private readonly sink: (draw: Draw) => void;

  constructor(level: number, options: SourceOptions, sink: (draw: Draw) => void) {
    this.level = level;
    this.options = options;
    this.sink = sink;
    this.yearLabel = level === 0 ? "Prep" : `Year ${level}`;
  }

  async run() {
    const steps: Array<[string, () => Promise<void> | void]> = [
      ["number lessons", () => this.numberLessons()],
      ["measurement lessons", () => this.measurementLessons()],
      ["space lessons", () => this.spaceLessons()],
      ["statistics lessons", () => this.statisticsLessons()],
      ["chance lessons", () => this.chanceLessons()],
      ["pattern lessons", () => this.patternLessons()],
      ["level 7 lessons", () => this.level7Lessons()],
      ["level 8 lessons", () => this.level8Lessons()],
      ["session quizzes", () => this.sessionQuizzes()],
      ["realm quizzes", () => this.realmQuizzes()],
    ];
    for (const [where, step] of steps) {
      try {
        await step();
      } catch (error) {
        this.errors.push({ realm: "harness", src: "lesson", week: 0, where, error: describeError(error) });
      }
    }
  }

  // ---------- Drawing ----------
  // One seed per lesson slot, then a continuous random stream across its draws, as in a real session
  // (reseeding every draw correlates the first draws).
  private lesson(realm: Realm, week: number, lesson: number, lessonId: string, slot: string, seeds: number, make: (draw: number) => unknown) {
    reseed(`lesson|${realm}|L${this.level}|${lessonId}|${slot}`);
    for (let draw = 0; draw < seeds; draw += 1) {
      try {
        const item = plainItem(make(draw));
        if (item) this.sink({ src: "lesson", realm, level: this.level, week, lesson, lessonId, slot, draw, item });
      } catch (error) {
        this.errors.push({ realm, src: "lesson", week, where: `${lessonId} ${slot}`, error: describeError(error) });
        return;
      }
    }
  }

  private quiz(realm: Realm, week: number, build: (attempt: number) => unknown) {
    for (let attempt = 0; attempt < this.options.quizBuilds; attempt += 1) {
      reseed(`quiz|${realm}|L${this.level}|w${week}|${attempt}`);
      let questions: unknown;
      try {
        questions = build(attempt);
      } catch (error) {
        this.errors.push({ realm, src: "quiz", week, where: `week ${week} quiz`, error: describeError(error) });
        return;
      }
      if (questions == null) return; // no weekly quiz this week (the final week uses the post-test)
      if (!Array.isArray(questions)) throw new Error(`${realm} week ${week} quiz is not a list`);
      questions.forEach((question, index) => {
        const item = plainItem(question);
        if (!item) return;
        const lesson = quizQuestionLesson(item, index);
        this.sink({ src: "quiz", realm, level: this.level, week, lesson, lessonId: `w${week}-l${lesson}`, slot: `q${index + 1}`, draw: attempt, item });
      });
    }
  }

  private taskSets(realm: Realm, sets: Array<{ id: string; week: number; lesson: number; set: TaskSet | null | undefined }>) {
    const seeds = this.options.lessonSeeds;
    for (const { id, week, lesson, set } of sets) {
      if (!set) {
        this.errors.push({ realm, src: "lesson", week, where: id, error: "no task set" });
        continue;
      }
      const generators: Array<[string, Fn | undefined]> = [["teach", set.teaching], ...(set.activities ?? []).map((g, i): [string, Fn] => [`a${i}`, g])];
      for (const [slot, generate] of generators) {
        if (!generate) continue;
        this.lesson(realm, week, lesson, id, slot, seeds, (draw) =>
          generate({ difficulty: DIFFICULTIES[draw % 3], secondsLeft: 300, totalSeconds: 540, elapsedSeconds: 240 }));
      }
    }
  }

  // ---------- Lessons ----------
  private async numberLessons() {
    if (this.level >= 7) return;
    const weeks = programs[this.level as 0 | 1 | 2 | 3 | 4 | 5 | 6] as WeekPlan[];
    for (const week of weeks) {
      if (this.level >= 2) {
        for (const lesson of week.lessons) {
          const engineLevel = getLevelForLesson(lesson);
          const pool = buildLessonActivityPool(engineLevel, lesson);
          pool.activities.forEach((activity, slot) => {
            const config = (activity.config ?? {}) as Mod;
            this.lesson("number", week.week, lesson.lesson, lesson.id, `${slot}:${activity.activityType}:${String(config.mode ?? "")}`, this.options.lessonSeeds,
              () => generateQuestion(engineLevel, lesson, activity));
          });
        }
        continue;
      }
      // Ground and Level 1 lessons come from their legacy week files.
      const folder = this.level === 0 ? "prep" : "year1";
      const legacy = (await import(`@/data/activities/${folder}/week${week.week}.ts`)) as Mod;
      const prefix = this.level === 0 ? "Prep" : "";
      const reset = legacy[`reset${prefix}Week${week.week}TaskSessionState`];
      if (typeof reset === "function") reset();
      const takesTaskState = this.level === 1 && [4, 5, 6, 7].includes(week.week);
      const generate = fn(legacy, takesTaskState ? `generateWeek${week.week}Task` : `generate${prefix}Week${week.week}Task`);
      for (const lesson of week.lessons) {
        // The week file rotates task kinds with session state, so one long run per lesson.
        this.lesson("number", week.week, lesson.lesson, lesson.id, "legacy", this.options.lessonSeeds * 3,
          (draw) => (takesTaskState ? generate(lesson.id, undefined, DIFFICULTIES[draw % 3]) : generate(lesson.id, DIFFICULTIES[draw % 3])));
      }
    }
  }

  private async measurementLessons() {
    if (this.level > 6) return;
    const folder = this.level === 0 ? "prepMeasurelands" : `year${this.level}Measurelands`;
    const prefix = this.level === 0 ? "Prep" : `Y${this.level}`;
    const registry = (await import(`@/data/activities/${folder}/registry.ts`)) as Mod;
    const program = (await import(`@/data/programs/${folder}.ts`)) as Mod;
    const weeks = program[`${this.level === 0 ? "PREP" : `YEAR${this.level}`}_MEASURELANDS_PROGRAM`] as WeekPlan[];
    const resolve = fn(registry, `resolve${prefix}MeasurelandsLessonTask`);
    const reset = registry[`reset${prefix}MeasurelandsLessonSessionState`];
    for (const week of weeks) {
      for (const lesson of week.lessons) {
        if (typeof reset === "function") reset();
        // The registry rotates modes with session state, so one long run per lesson.
        this.lesson("measurement", week.week, lesson.lesson, lesson.id, "registry", this.options.lessonSeeds * 3,
          (draw) => resolve(lesson.id, DIFFICULTIES[draw % 3]));
      }
    }
  }

  private async spaceLessons() {
    if (this.level > 6) return;
    const space = (await import(`@/data/activities/starpath/${this.level === 0 ? "ground" : `level${this.level}`}/index.ts`)) as Mod;
    const content = space[`${LEVEL_NAMES[this.level]}_LESSON_CONTENT`] as Record<string, { createTaskSet: () => TaskSet }>;
    this.taskSets("space", Object.entries(content).map(([id, lesson]) => ({
      id, week: Number(/-w(\d+)-/.exec(id)?.[1] ?? 0), lesson: lessonNumberOf(id, 1), set: lesson.createTaskSet(),
    })));
  }

  private async statisticsLessons() {
    if (this.level < 1 || this.level > 6) return;
    const level = this.level as 1 | 2 | 3 | 4 | 5 | 6;
    const mod = (await import(`@/data/activities/statistica/level${level}.ts`)) as Mod;
    const getSet = fn(mod, `getStatisticaLevel${level}TaskSet`);
    this.taskSets("statistics", STATISTICA_PROGRAMS[level].flatMap((week) => week.lessons.map((lesson: Lesson) => ({
      id: lesson.id, week: week.week, lesson: lesson.lesson, set: getSet(lesson.id) as TaskSet | null,
    }))));
  }

  private async chanceLessons() {
    if (this.level < 3 || this.level > 6) return;
    const level = this.level as 3 | 4 | 5 | 6;
    const mod = (await import(`@/data/activities/chanceHollow/level${level}.ts`)) as Mod;
    const getSet = fn(mod, `getChanceHollowLevel${level}TaskSet`);
    this.taskSets("chance", CHANCE_HOLLOW_PROGRAMS[level].flatMap((week) => week.lessons.map((lesson: Lesson) => ({
      id: lesson.id, week: week.week, lesson: lesson.lesson, set: getSet(lesson.id) as TaskSet | null,
    }))));
  }

  private patternLessons() {
    if (this.level < 3 || this.level > 6) return;
    for (const week of PATTERN_PEAKS_PROGRAMS[this.yearLabel as PatternPeaksYearLabel]) {
      for (const lesson of week.lessons) {
        (lesson.activities ?? []).forEach((activity, slot) => {
          const config = (activity.config ?? {}) as Mod;
          this.lesson("pattern", week.week, lesson.lesson, lesson.id, `${slot}:${activity.activityType}:${String(config.role ?? config.mode ?? "")}`, this.options.lessonSeeds,
            () => generatePatternPeaksQuestion(getLevelForLesson(lesson), lesson, activity));
        });
      }
    }
  }

  private async level7Lessons() {
    if (this.level !== 7) return;
    const { number7Question } = await import("@/data/activities/year7Number/questions");
    const { measurement7Question } = await import("@/data/activities/year7Measurement/questions");
    const { space7Question } = await import("@/data/activities/year7Space/questions");
    const { CAVE7_GENERATORS } = await import("@/data/activities/cave7/questions");
    const generators = { number: number7Question, measurement: measurement7Question, space: space7Question, ...CAVE7_GENERATORS } as Record<Realm, Fn>;
    const perRole = Math.ceil(this.options.lessonSeeds / LEVEL7_ROLES.length);
    for (const realm of REALMS) {
      for (let week = 1; week <= CAVE7_WEEK_COUNTS[realm]; week += 1) {
        for (let lesson = 1; lesson <= 3; lesson += 1) {
          for (const role of LEVEL7_ROLES) {
            this.lesson(realm, week, lesson, `y7-${realm}-w${week}-l${lesson}`, role, perRole,
              () => generators[realm](week, lesson, Math.floor(Math.random() * 0x7fffffff), role));
          }
        }
      }
    }
  }

  private async level8Lessons() {
    if (this.level !== 8) return;
    const { level8Question } = await import("@/data/activities/level8/questions");
    for (const realm of Object.keys(LEVEL8_WEEK_COUNTS) as Level8Realm[]) {
      for (let week = 1; week <= LEVEL8_WEEK_COUNTS[realm]; week += 1) {
        for (let lesson = 1; lesson <= 3; lesson += 1) {
          this.lesson(realm, week, lesson, `y8-${realm}-w${week}-l${lesson}`, "q", this.options.lessonSeeds,
            () => level8Question(realm, week, lesson, Math.floor(Math.random() * 0x7fffffff)));
        }
      }
    }
  }

  // ---------- Weekly quizzes ----------
  private async sessionQuizzes() {
    if (this.level > 7) return;
    const session = (await import(pathToFileURL(this.options.sessionModule).href)) as Mod;
    const buildQuiz = fn(session, "buildQuizQuestionsFor");
    const buildSafeQuiz = fn(session, "buildSafeQuizQuestionsFor");
    for (const realm of ["number", "measurement"] as const) {
      const isMeasurementRealm = realm === "measurement";
      const plan = isMeasurementRealm ? getCurriculumPlan(this.yearLabel, "measurement") : getProgramForYear(this.yearLabel);
      const lastWeek = Math.max(...plan.map((week) => week.week));
      for (const quizWeekPlan of plan) {
        // Level 7's final week uses the post-test, not a weekly quiz.
        if (this.level === 7 && quizWeekPlan.week === lastWeek) continue;
        this.quiz(realm, quizWeekPlan.week, (attempt) => {
          const args = { year: this.yearLabel, week: String(quizWeekPlan.week), isMeasurementRealm, quizWeekPlan, year7QuizAttempt: attempt % 6 };
          const plain = buildQuiz(args);
          if (Array.isArray(plain) && plain.length === 0) return null;
          return buildSafeQuiz(args);
        });
      }
    }
  }

  private async realmQuizzes() {
    const level = this.level;
    if (level <= 6) {
      const prefix = level === 0 ? "ground" : `level-${level}`;
      for (let week = 1; week <= 8; week += 1) this.quiz("space", week, () => getStarpathQuizTasks(prefix, week));
    }
    if (level >= 1 && level <= 6) {
      for (let week = 1; week <= 6; week += 1) this.quiz("statistics", week, () => getStatisticaWeeklyQuizTasks(level, week));
    }
    if (level >= 3 && level <= 6) {
      for (let week = 1; week <= 6; week += 1) this.quiz("chance", week, () => getChanceHollowWeeklyQuizTasks(level, week));
      for (let week = 1; week <= 8; week += 1) this.quiz("pattern", week, () => getPatternPeaksWeeklyQuizTasks(level, week));
    }
    if (level === 7) {
      const { space7Quiz } = await import("@/data/activities/year7Space/questions");
      const { cave7Quiz } = await import("@/data/activities/cave7/questions");
      for (let week = 1; week < CAVE7_WEEK_COUNTS.space; week += 1) this.quiz("space", week, (attempt) => space7Quiz(week, attempt % 6));
      for (const realm of ["pattern", "statistics", "chance"] as const) {
        for (let week = 1; week < CAVE7_WEEK_COUNTS[realm]; week += 1) this.quiz(realm, week, (attempt) => cave7Quiz(realm, week, attempt % 6));
      }
    }
    if (level === 8) {
      const { level8Quiz } = await import("@/data/activities/level8/questions");
      for (const realm of Object.keys(LEVEL8_WEEK_COUNTS) as Level8Realm[]) {
        for (let week = 1; week < LEVEL8_WEEK_COUNTS[realm]; week += 1) this.quiz(realm, week, (attempt) => level8Quiz(realm, week, attempt % 6));
      }
    }
  }
}

export function describeError(error: unknown) {
  const text = error instanceof Error ? error.stack ?? error.message : String(error);
  return text.split("\n").slice(0, 3).join(" | ").slice(0, 400);
}
