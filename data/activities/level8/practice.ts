import type { Lesson } from "@/data/programs/year1";
import { isLevel8Realm } from "@/lib/level8-config";
import { level8Question } from "./questions";
import { level8TeachingGuide } from "./teaching";
import type { Level8Question } from "./shared";

const VISUALS = ["cave7Visual", "space8Visual", "measurement8Visual", "number8Visual", "algebra8Visual", "chance8Visual"] as const;
type Example = ReturnType<typeof level8TeachingGuide>["example"];

/**
 * The numbers a picture shows, read in a fixed key order. Its wording is left out: a fixed example's diagram
 * is written by hand, so its key order and description ("Diagram not to scale.") can differ from a generated one.
 */
function pictureNumbers(value: unknown): number[] {
  if (typeof value === "number") return [value];
  if (typeof value === "string") return (value.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
  if (Array.isArray(value)) return value.flatMap(pictureNumbers);
  if (!value || typeof value !== "object") return [];
  const fields = value as Record<string, unknown>;
  return Object.keys(fields).sort().filter((key) => key !== "description").flatMap((key) => pictureNumbers(fields[key]));
}

/**
 * A practice question repeats the skill guide's worked example when it has the same wording and answer,
 * and the same numbers in its picture if the example has one ("Are these rectangles similar?" with new
 * rectangles is new).
 */
export function isLevel8GuideExample(q: Level8Question, example: Example) {
  const words = (text: string) => text.replace(/[\s\u2060\u00a0]+/g, " ").trim();
  if (words(q.prompt) !== words(example.prompt) || String(q.answer) !== String(example.answer)) return false;
  return VISUALS.every((key) => !example[key] || pictureNumbers(q[key]).join() === pictureNumbers(example[key]).join());
}

/** A lesson's practice question from a fresh seed. The student has just read the worked example, so it is never served again. */
export function generateLevel8Question(_level: unknown, lesson: Lesson) {
  const realm = lesson.id.split("-")[1];
  if (!isLevel8Realm(realm)) throw new Error("Invalid Level 8 realm");
  const { example } = level8TeachingGuide(realm, lesson.week, lesson.lesson);
  let q = level8Question(realm, lesson.week, lesson.lesson, Math.floor(Math.random() * 0x7fffffff));
  for (let redraw = 0; redraw < 50 && isLevel8GuideExample(q, example); redraw++)
    q = level8Question(realm, lesson.week, lesson.lesson, Math.floor(Math.random() * 0x7fffffff));
  return q;
}
