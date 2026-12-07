// Banish the Fog: three quick typed questions from the lesson the child finished today. They come from that
// level and week's own weekly-quiz bank (typed, whole-number answers, no picture needed, from lessons up to
// today's), topped up with the battle questions for that realm and level when a week has too few.
// Seeded per student and day, so a reload shows the same three.
import { battleQuestions, type BattleRealm } from "@/lib/battle-questions";
import { rexRandom } from "@/lib/rex";

export type FogQuestion = { prompt: string; answer: number; speech?: string; help?: string; /** "week": from that week's own bank; "level": a quick question at that level. */ from?: "week" | "level" };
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
async function numberBank(level: string, week: number): Promise<Array<FogQuestion & { lessonTag: number }>> {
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
    if (realm === "number") {
      const all = await numberBank(level, week);
      const upToToday = all.filter((q) => q.lessonTag <= lesson);
      bank = shuffled(upToToday.length >= FOG_QUESTIONS ? upToToday : all, seed).map(({ prompt, answer, speech, help }) => ({ prompt, answer, speech, help, from: "week" as const }));
    }
  } catch {
    bank = [];
  }
  const picked = bank.slice(0, FOG_QUESTIONS);
  if (picked.length < FOG_QUESTIONS) {
    const seen = new Set(picked.map((q) => q.prompt));
    for (const q of battleQuestions(realm, levelNumber(level), seed, 12)) {
      if (picked.length >= FOG_QUESTIONS) break;
      if (seen.has(q.prompt) || padAnswer(q.answer) === null) continue;
      seen.add(q.prompt);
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
