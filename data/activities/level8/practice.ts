import type { Lesson } from "@/data/programs/year1";
import { isLevel8Realm } from "@/lib/level8-config";
import { level8Question } from "./questions";
import { level8TeachingGuide } from "./teaching";
import type { Level8Question } from "./shared";

const VISUALS = ["cave7Visual", "space8Visual", "measurement8Visual", "number8Visual", "algebra8Visual", "chance8Visual"] as const;
type Example = ReturnType<typeof level8TeachingGuide>["example"];

/**
 * A practice question repeats the skill guide's worked example when it has the same wording and answer,
 * and the same picture if the example has one ("Are these rectangles similar?" with new rectangles is new).
 */
export function isLevel8GuideExample(q: Level8Question, example: Example) {
  const words = (text: string) => text.replace(/[\s\u2060\u00a0]+/g, " ").trim();
  if (words(q.prompt) !== words(example.prompt) || String(q.answer) !== String(example.answer)) return false;
  return VISUALS.every((key) => !example[key] || JSON.stringify(q[key]) === JSON.stringify(example[key]));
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
