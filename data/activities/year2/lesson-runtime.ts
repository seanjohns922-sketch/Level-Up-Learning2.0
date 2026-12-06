import type { Lesson } from '@/data/programs/year1';
import type { ActivityType, LessonActivity } from '@/data/programs/types';
import type { SupportedMathLevel, Year2QuestionData, Year2PolicyViolation } from './lessonEngine';

type ValidationReason = Year2PolicyViolation['reason'];
type GenericConfig = Record<string, unknown>;

// Shared runtime helpers: type-only links to the Number generator module.
export function getLevelForLesson(lesson: Lesson): SupportedMathLevel {
  const yearMatch = lesson.id.match(/^y(\d+)-/);
  const yearNumber = yearMatch ? Number(yearMatch[1]) : 2;
  if (yearNumber >= 5) return 5;
  if (yearNumber >= 4) return 4;
  if (yearNumber >= 3) return 3;
  return 2;
}

export function buildViolation(
  reason: ValidationReason,
  lesson: Lesson,
  activityType: ActivityType,
  message: string
): Year2PolicyViolation {
  return {
    reason,
    activityType,
    lessonWeek: lesson.week,
    lessonTitle: lesson.title,
    message,
  };
}

export function validateLessonRotationStructure(
  lesson: Lesson
): Year2PolicyViolation[] {
  const activities = lesson.activities ?? [];
  const violations: Year2PolicyViolation[] = [];

  if (activities.length !== 3) {
    violations.push(
      buildViolation(
        "alignment",
        lesson,
        activities[0]?.activityType ?? "multiple_choice",
        `Every lesson must define exactly 3 rotating activities, but this lesson has ${activities.length}.`
      )
    );
    return violations;
  }

  const requiredRoles = new Set(["fast_thinking", "reasoning", "apply_create"]);
  const seenRoles = new Set<string>();

  for (const activity of activities) {
    const config = (activity.config ?? {}) as GenericConfig & {
      rotationRole?: unknown;
      lessonStructure?: unknown;
    };
    const rotationRole =
      typeof config.rotationRole === "string" ? config.rotationRole : undefined;
    const lessonStructure =
      typeof config.lessonStructure === "string" ? config.lessonStructure : undefined;

    if (!rotationRole || !requiredRoles.has(rotationRole)) {
      violations.push(
        buildViolation(
          "alignment",
          lesson,
          activity.activityType,
          "Each lesson activity must declare one rotation role: fast_thinking, reasoning, or apply_create."
        )
      );
      continue;
    }

    if (seenRoles.has(rotationRole)) {
      violations.push(
        buildViolation(
          "alignment",
          lesson,
          activity.activityType,
          `Lesson activities must use distinct rotation roles, but ${rotationRole} appears more than once.`
        )
      );
    }
    seenRoles.add(rotationRole);

    if (lessonStructure !== "8_minute_rotation") {
      violations.push(
        buildViolation(
          "alignment",
          lesson,
          activity.activityType,
          'Lesson activities must declare lessonStructure: "8_minute_rotation".'
        )
      );
    }
  }

  for (const role of requiredRoles) {
    if (!seenRoles.has(role)) {
      violations.push(
        buildViolation(
          "alignment",
          lesson,
          activities[0]?.activityType ?? "multiple_choice",
          `Lesson is missing the required rotation role "${role}".`
        )
      );
    }
  }

  return violations;
}

export type LessonQuestionFingerprint = {
  fingerprint: string;
  templateFingerprint: string;
  numberSetFingerprint: string;
  mode: string;
  contextType: string;
  keyNumbers: string[];
};

function normalizeQuestionTemplatePrompt(prompt: string) {
  return prompt
    .toLowerCase()
    .replace(/-?\d[\d,]*(?:\.\d+)?/g, "#")
    .replace(/\s+/g, " ")
    .trim();
}

function extractQuestionFingerprintNumbers(question: Year2QuestionData) {
  const values = new Set<string>();
  const capture = (text?: string) => {
    if (!text) return;
    for (const match of text.match(/-?\d[\d,]*(?:\.\d+)?/g) ?? []) {
      values.add(match.replace(/,/g, ""));
    }
  };

  capture("prompt" in question ? question.prompt : "");
  if ("answer" in question && typeof question.answer === "string") capture(question.answer);
  if ("options" in question && Array.isArray(question.options)) {
    question.options.forEach((option) => capture(String(option)));
  }
  if ("correctAnswers" in question && Array.isArray(question.correctAnswers)) {
    question.correctAnswers.forEach((option) => capture(String(option)));
  }
  if (question.kind === "fraction_decimal_percent_match") {
    question.sets.forEach((set) => {
      capture(set.fraction);
      capture(set.decimal);
      capture(set.percent);
    });
  }
  if (question.kind === "benchmark_sort") {
    question.values.forEach((value) => capture(value.label));
  }

  const visual = "visual" in question ? question.visual : undefined;
  if (visual && typeof visual === "object") {
    Object.values(visual).forEach((value) => {
      if (typeof value === "number") values.add(String(value));
      if (Array.isArray(value)) {
        value.forEach((item) => {
          if (typeof item === "number") values.add(String(item));
        });
      }
    });
  }

  return Array.from(values).sort((left, right) => Number(left) - Number(right));
}

export function getLessonQuestionFingerprint(
  activity: LessonActivity,
  question: Year2QuestionData
): LessonQuestionFingerprint {
  const config = (activity.config ?? {}) as GenericConfig;
  const mode =
    typeof config.mode === "string"
      ? config.mode
      : typeof config.sourceActivityType === "string"
      ? config.sourceActivityType
      : activity.activityType;
  const contextType =
    "visual" in question && question.visual?.type ? String(question.visual.type) : "none";
  const templatePrompt = "prompt" in question ? normalizeQuestionTemplatePrompt(question.prompt) : activity.activityType;
  const templateFingerprint = [activity.activityType, mode, question.kind, contextType, templatePrompt].join("::");
  const keyNumbers = extractQuestionFingerprintNumbers(question);
  const numberSetFingerprint = keyNumbers.join(",");
  const fingerprint = [templateFingerprint, keyNumbers.join(",")].join("::");

  return {
    fingerprint,
    templateFingerprint,
    numberSetFingerprint,
    mode,
    contextType,
    keyNumbers,
  };
}

/** The shared three-role contract used by custom-generator lesson paths. */
export function buildRotatingLessonActivityPool(lesson: Lesson) {
  const violations = validateLessonRotationStructure(lesson);
  return { activities: violations.length === 0 ? [...(lesson.activities ?? [])] : [], violations };
}
