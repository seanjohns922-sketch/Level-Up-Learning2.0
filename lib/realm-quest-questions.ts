// Banish the Fog: three quick typed questions from the lesson the child finished today. They come from that
// realm, level and week's own weekly-quiz bank (whole-number answers that can be typed with no picture needed,
// from lessons up to today's), topped up with the battle questions for that realm and level when a week has
// too few. Most Prep–Year 6 banks outside Number Nexus are pictures, charts and choices, so there the battle
// questions do most of the work; Pattern Peaks' cards are numbers and fit on one line, and the Level 7 and 8
// banks have choice questions with a whole-number answer that are just as good typed.
// Seeded per student and day, so a reload shows the same three.
import { battleQuestions, type BattleRealm } from "@/lib/battle-questions";
import { rexRandom } from "@/lib/rex";

export type FogQuestion = {
  prompt: string;
  /** The question's numbers on one line, when the bank showed them on a card ("24, 12, 6, ?"). */
  line?: string;
  answer: number;
  speech?: string;
  help?: string;
  /** "week": from that week's own bank; "level": a quick question at that level. */
  from?: "week" | "level";
};
type BankEntry = FogQuestion & { lessonTag: number };
export const FOG_QUESTIONS = 3;

/** "Prep" → 0, "Year 4" → 4 (the battle questions' level numbers). */
export function levelNumber(level: string): number {
  const match = /year\s*(\d+)/i.exec(level);
  return match ? Math.max(0, Math.min(8, Number(match[1]))) : 0;
}

/** A whole number a child can type on the pad (no minus or decimals). */
export function padAnswer(value: string | number | null | undefined): number | null {
  const text = String(value ?? "").trim().replace(/,/g, "");
  return /^\d{1,7}$/.test(text) ? Number(text) : null;
}

type BankQuestion = { lessonTag?: number; kind?: string; prompt?: string; correctValue?: string; visual?: unknown; audioText?: string };
type Year6Question = { lessonTag?: number; questionText?: string; answerType?: string; inputType?: string; correctAnswer?: string; visual?: unknown; feedbackIncorrect?: string };

/** Today's week of a Number Nexus level as typed questions. Each level's bank loads only when asked for. */
async function numberBank(level: string, week: number): Promise<BankEntry[]> {
  const fromBank = (list: BankQuestion[]) => list.flatMap((q) => {
    const answer = padAnswer(q.correctValue);
    if (q.kind !== "typed" || q.visual || answer === null || !q.prompt) return [];
    return [{ prompt: q.prompt, answer, speech: q.audioText, lessonTag: Number(q.lessonTag) || 1 }];
  });
  switch (level) {
    case "Prep": return fromBank((await import("@/data/quizzes/prepNumberNexus")).buildPrepNumberNexusWeeklyQuiz(week));
    case "Year 1": return fromBank((await import("@/data/quizzes/year1NumberNexus")).buildYear1NumberNexusWeeklyQuiz(week));
    case "Year 2": return fromBank((await import("@/data/quizzes/year2NumberNexus")).buildYear2NumberNexusWeeklyQuiz(week));
    case "Year 3": return fromBank((await import("@/data/quizzes/year3NumberNexus")).buildYear3NumberNexusWeeklyQuiz(week));
    case "Year 4": return fromBank((await import("@/data/quizzes/year4NumberNexus")).buildYear4NumberNexusWeeklyQuiz(week));
    case "Year 5": return fromBank((await import("@/data/quizzes/year5NumberNexus")).buildYear5NumberNexusWeeklyQuiz(week));
    case "Year 6": {
      const quiz = (await import("@/data/quizzes/year6")).getYear6WeeklyQuiz(week);
      return ((quiz?.questions ?? []) as Year6Question[]).flatMap((q) => {
        const answer = padAnswer(q.correctAnswer);
        if (q.answerType !== "numeric" || (q.inputType && q.inputType !== "integer") || q.visual || answer === null || !q.questionText) return [];
        return [{ prompt: q.questionText, answer, help: q.feedbackIncorrect, lessonTag: Number(q.lessonTag) || 1 }];
      });
    }
    default: return [];
  }
}

/** A Pattern Peaks card as one typed line, for the cards that are only numbers. Null: it needs the picture. */
type PatternVisual = {
  type?: string; terms?: string[]; input?: string; rule?: string; equation?: string; left?: string; right?: string;
  cards?: Array<{ label?: string; tokens?: string[]; result?: string }>; pairs?: Array<{ input?: string; output?: string; left?: string; right?: string }>;
  stages?: Array<{ label?: string; count?: number }>;
};
export function patternLine(visual: PatternVisual | undefined): string | null {
  if (!visual) return null;
  switch (visual.type) {
    case "pattern_sequence_strip": return visual.terms?.length ? visual.terms.join(", ") : null;
    case "function_machine_card": return visual.input && visual.rule ? `${visual.input} → ${visual.rule} → ?` : null;
    case "inverse_step_card": return visual.equation ?? null;
    case "unknown_tile_equation":
    case "balance_equation_card":
    case "bracket_equation_card": return visual.left && visual.right ? `${visual.left} = ${visual.right}` : null;
    case "expression_flow": {
      // Each card as written: "Input: 8", "Step 1: add 2", "6 + 9 = 15", "60 + 90 = ?".
      const cards = (visual.cards ?? []).flatMap((card) => {
        const tokens = (card.tokens ?? []).join(" ");
        return tokens ? [`${card.label ? `${card.label}: ` : ""}${tokens}${card.result ? ` = ${card.result}` : ""}`] : [];
      });
      return cards.length && cards.join(" ").includes("?") ? cards.join(",  ") : null;
    }
    case "input_output_table": {
      const pairs = (visual.pairs ?? []).filter((pair) => pair.input && pair.output);
      return pairs.length ? pairs.map((pair) => `${pair.input} → ${pair.output}`).join(",  ") : null;
    }
    case "growing_pattern": {
      const stages = (visual.stages ?? []).filter((stage) => stage.label && Number.isFinite(stage.count));
      return stages.length ? stages.map((stage) => `${stage.label}: ${stage.count}`).join(",  ") : null;
    }
    case "factor_pair_tree": return null; // the prompt says it all
    default: return null;
  }
}

type PatternTask = { kind?: string; prompt?: string; speakText?: string; feedback?: { wrong?: string }; question?: { kind?: string; prompt?: string; answer?: string; visual?: PatternVisual } };
/** Pattern Peaks Years 3–6: typed answers whose card is numbers on a line (sequences, machines, number sentences). */
async function patternBank(level: string, week: number): Promise<BankEntry[]> {
  const tasks = ((await import("@/data/activities/patternPeaks/weeklyQuizBank")).getPatternPeaksWeeklyQuizTasks(levelNumber(level), week) ?? []) as PatternTask[];
  // Five questions per lesson, in lesson order.
  return tasks.flatMap((task, index) => {
    const question = task.question, answer = padAnswer(question?.answer);
    if (task.kind !== "patternPeaksQuestion" || question?.kind !== "typed_response" || answer === null || !question.prompt) return [];
    const visual = question.visual, line = visual?.type === "factor_pair_tree" ? undefined : patternLine(visual) ?? null;
    if (line === null) return [];
    return [{ prompt: question.prompt, line, answer, lessonTag: Math.floor(index / 5) + 1 }];
  });
}

type ChoiceQuestion = { kind?: string; prompt?: string; answer?: string; explanation?: string; lessonTag?: number } & Record<string, unknown>;
/** Wording that only makes sense with the picture or the choices on screen. */
const NEEDS_THE_SCREEN = /\b(shown|pictured|below|above|this (diagram|graph|table|arrangement|net|shape|plot|chart|grid|spinner|tree|display)|the (diagram|graph|table|plot|chart|options?|choices?|grid|picture)|which (option|choice|of these|one))\b/i;
/** Levels 7 and 8: choice questions with a whole-number answer and no picture, asked as typed questions. */
function choiceBank(list: ChoiceQuestion[]): BankEntry[] {
  return list.flatMap((q) => {
    const answer = padAnswer(q.answer);
    const pictured = Object.entries(q).some(([key, value]) => value && (/visual$/i.test(key) || key === "build" || key === "place" || key === "sorter"));
    if (q.kind !== "multiple_choice" || answer === null || pictured || !q.prompt || NEEDS_THE_SCREEN.test(q.prompt)) return [];
    return [{ prompt: q.prompt, answer, help: q.explanation, lessonTag: Number(q.lessonTag) || 1 }];
  });
}

async function upperBank(realm: Exclude<BattleRealm, "number">, level: string, week: number): Promise<BankEntry[]> {
  if (level === "Year 7") {
    if (realm === "measurement") return choiceBank((await import("@/data/activities/year7Measurement/questions")).measurement7Quiz(week) as ChoiceQuestion[]);
    if (realm === "space") return choiceBank((await import("@/data/activities/year7Space/questions")).space7Quiz(week) as ChoiceQuestion[]);
    return choiceBank((await import("@/data/activities/cave7/questions")).cave7Quiz(realm, week) as ChoiceQuestion[]);
  }
  if (level === "Year 8") return choiceBank((await import("@/data/activities/level8/questions")).level8Quiz(realm, week) as ChoiceQuestion[]);
  return [];
}

/** Today's week of a realm's level as typed questions (empty where the bank has none that work typed). */
async function weekBank(realm: BattleRealm, level: string, week: number): Promise<BankEntry[]> {
  if (realm === "number") return numberBank(level, week);
  if (level === "Year 7" || level === "Year 8") return upperBank(realm, level, week);
  if (realm === "pattern") return patternBank(level, week);
  // Measurelands, Statistica, Chance Hollow and Starpath Prep–Year 6: pictures, charts and choices only.
  return [];
}

function shuffled<T>(list: readonly T[], seed: number): T[] {
  const rnd = rexRandom(seed), out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

/**
 * The Fog's three questions for a realm's lesson today. Week-bank questions from lessons up to the one just
 * finished come first; battle questions at the same level fill any gap. Never fewer than three.
 */
export async function fogQuestions(realm: BattleRealm, level: string, week: number, lesson: number, seed: number): Promise<FogQuestion[]> {
  let bank: FogQuestion[] = [];
  try {
    const all = await weekBank(realm, level, week);
    const upToToday = all.filter((q) => q.lessonTag <= lesson);
    bank = shuffled(upToToday.length >= FOG_QUESTIONS ? upToToday : all, seed).map((q): FogQuestion => {
      const { prompt, line, answer, speech, help } = q;
      return { prompt, ...(line ? { line } : {}), answer, speech, help, from: "week" };
    });
  } catch {
    bank = [];
  }
  // A bank can ask the same thing twice in a week: each question once.
  const asked = (q: FogQuestion) => `${q.prompt} ${q.line ?? ""}`;
  const picked = bank.filter((q, k) => bank.findIndex((other) => asked(other) === asked(q)) === k).slice(0, FOG_QUESTIONS);
  if (picked.length < FOG_QUESTIONS) {
    const seen = new Set(picked.map(asked));
    // Some levels have only a few battle questions to choose from: draw plenty to find three different ones.
    for (const q of battleQuestions(realm, levelNumber(level), seed, 60)) {
      if (picked.length >= FOG_QUESTIONS) break;
      if (seen.has(asked(q)) || padAnswer(q.answer) === null) continue;
      seen.add(asked(q));
      picked.push({ prompt: q.prompt, answer: q.answer, from: "level" });
    }
  }
  return picked;
}

/** Help after a wrong answer: a nudge first, then the worked answer to type (the Fog never gets stuck). */
export function fogHelp(question: FogQuestion, wrongTries: number): string {
  if (wrongTries <= 1) return "Not yet! Read the question again and have another go.";
  return `${question.help ? `${question.help} ` : ""}The answer is ${question.answer}. Type ${question.answer} to blast the fog.`;
}
