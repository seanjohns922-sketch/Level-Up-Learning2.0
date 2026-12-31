import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { pickTime, clockOptions, claimedTime, digital, normHour, randInt, shuffle } from "@/data/activities/year3Measurelands/clockTimes";

type ClockTask = Extract<PracticeTask, { kind: "clockMinute" }>;

export function buildIntro(prompt: string, speakText: string): ClockTask {
  const { hour, minute } = pickTime(5);
  return { kind: "clockMinute", scene: "intro", prompt, speakText, badgeLabel: "Meazurex Mission", targetHour: hour, targetMinute: minute === 0 ? 10 : minute, feedback: { correct: "Let's read!", wrong: "Let's read!" } };
}

/** The time is typed (Level 3), so with `step` 1 the exact minute matters. */
export function buildRead(step: number): ClockTask {
  const { hour, minute } = pickTime(step);
  return {
    kind: "clockMinute", scene: "read",
    prompt: "What time is it?",
    speakText: step === 1 ? "Read the clock to the exact minute. Look at the minute hand first, count the minute marks, then read the hour hand." : "Read the clock. Look at the minute hand first, then the hour hand.",
    badgeLabel: "Read the Clock",
    targetHour: hour, targetMinute: minute, minuteStep: step,
    correctOption: digital(hour, minute),
    feedback: { correct: `Yes — it's ${digital(hour, minute)}.`, wrong: `Read the minute hand first — it's ${digital(hour, minute)}.` },
  };
}

export function buildMatchClock(step: number): ClockTask {
  const { hour, minute } = pickTime(step);
  const { options, correctId } = clockOptions(hour, minute, step);
  return {
    kind: "clockMinute", scene: "matchClock",
    prompt: `Which clock shows ${digital(hour, minute)}?`,
    speakText: `Which clock shows ${digital(hour, minute)}? Check both hands.`,
    badgeLabel: "Find the Clock",
    targetHour: hour, targetMinute: minute, minuteStep: step,
    askDigital: digital(hour, minute), clockOptions: options, correctClockId: correctId,
    feedback: { correct: `Yes — that clock shows ${digital(hour, minute)}.`, wrong: `Check both hands — find ${digital(hour, minute)}.` },
  };
}

export function buildSpotTime(step: number): ClockTask {
  const { hour, minute } = pickTime(step);
  const { claim, correct } = claimedTime(hour, minute);
  const real = digital(hour, minute);
  return {
    kind: "clockMinute", scene: "spotTime",
    prompt: "Is Professor Gauge right?",
    speakText: `Professor Gauge says the clock shows ${claim}. Is that right?`,
    badgeLabel: "Is That Right?",
    targetHour: hour, targetMinute: minute, minuteStep: step,
    claimedTime: claim,
    options: ["Yes, that's correct", "No, that's wrong"],
    correctOption: correct ? "Yes, that's correct" : "No, that's wrong",
    feedback: {
      correct: correct ? `Right — it really is ${real}.` : `Correct — it's actually ${real}, not ${claim}.`,
      wrong: correct ? `Read the minute hand, then the hour hand — it is ${real}.` : `Read the minute hand, then the hour hand — it's ${real}, not ${claim}.`,
    },
  };
}

export function buildBuild(step: number): ClockTask {
  const { hour, minute } = pickTime(step);
  return {
    kind: "clockMinute", scene: "build",
    prompt: "Build this time on the clock.",
    speakText: `Build ${digital(hour, minute)} using the hour and minute buttons.`,
    badgeLabel: "Build the Time",
    targetHour: hour, targetMinute: minute, minuteStep: step,
    feedback: { correct: "You built it — Time Master!", wrong: "Set both hands to match." },
  };
}

/** A quarter past, half past or quarter to time in words ("quarter to 4" is 3:45). */
export function timeWords(hour: number, minute: 15 | 30 | 45): string {
  return minute === 15 ? `quarter past ${hour}` : minute === 30 ? `half past ${hour}` : `quarter to ${normHour(hour + 1)}`;
}

const QUARTER_LINE = { 15: "a quarter of the way round, at the 3", 30: "half way round, at the 6", 45: "three quarters of the way round, at the 9" } as const;

/**
 * Level 3 Week 6 Lesson 2 (AC9M3M04 time language): the clock shows a quarter past, half past or quarter
 * to time; the child chooses its name. The other names are the slips children make: past and to swapped,
 * the wrong hour, or the other quarter. Exactly one name is the time shown.
 */
export function buildTimeWords(): ClockTask {
  const hour = 1 + randInt(12);
  const minute = ([15, 30, 45] as const)[randInt(3)]!;
  const right = timeWords(hour, minute);
  const slips = minute === 45
    ? [`quarter past ${normHour(hour + 1)}`, `quarter to ${hour}`, `half past ${hour}`]
    : minute === 15
      ? [`quarter to ${hour}`, `quarter past ${normHour(hour + 1)}`, `half past ${hour}`]
      : [`half past ${normHour(hour + 1)}`, `quarter past ${hour}`, `quarter to ${hour}`];
  return {
    kind: "clockMinute", scene: "timeWords",
    prompt: "What is this time in words?",
    speakText: "Look at the minute hand. Is it quarter past, half past or quarter to? Then read the hour.",
    badgeLabel: "Time Words",
    targetHour: hour, targetMinute: minute, minuteStep: 15,
    options: shuffle([right, ...slips]), correctOption: right,
    feedback: {
      correct: `Yes — ${digital(hour, minute)} is ${right}.`,
      wrong: `The minute hand is ${QUARTER_LINE[minute]}: ${digital(hour, minute)} is ${right}.`,
    },
  };
}
