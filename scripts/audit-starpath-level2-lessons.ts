import assert from "node:assert/strict";
import { LEVEL_TWO_LESSON_CONTENT } from "../data/activities/starpath/level2";

// Starpath Level 2 lessons, many rounds each: options are distinct and include
// the answer, shape names use Australian terms, and a compare question never
// offers "the colour" as a wrong difference (each shape is drawn in its own colour).
const ROUNDS = 40;

type Option = { id: string; label?: string };
type Task = {
  kind: string;
  mode?: string;
  prompt: string;
  speakText?: string;
  options?: Option[];
  correctOptionId?: string;
  shapes?: Array<{ id: string; colour?: string }>;
};

let tasks = 0;
for (const [lessonId, content] of Object.entries(LEVEL_TWO_LESSON_CONTENT)) {
  const taskSet = content.createTaskSet();
  const generators = [taskSet.teaching, ...taskSet.activities];
  for (let round = 0; round < ROUNDS; round += 1) {
    for (const generate of generators) {
      const task = generate() as unknown as Task;
      tasks += 1;
      const where = `${lessonId} ${task.kind}:${task.mode ?? ""} "${task.prompt}"`;
      const visible = [task.prompt, task.speakText, ...(task.options ?? []).map((option) => option.label)].join(" ");
      assert.doesNotMatch(visible, /trapezoid/i, `${where} must say trapezium (Australian English).`);
      assert.doesNotMatch(visible, /NaN|undefined|null/, `${where} shows a broken value.`);
      if (!task.options?.length) continue;
      const ids = task.options.map((option) => option.id);
      assert.equal(new Set(ids).size, ids.length, `${where} repeats an option.`);
      const labels = task.options.map((option) => option.label ?? option.id);
      assert.equal(new Set(labels).size, labels.length, `${where} repeats an option label.`);
      if (task.correctOptionId) assert(ids.includes(task.correctOptionId), `${where} does not offer its answer.`);
      if (task.mode === "compare" && task.shapes?.every((shape) => !shape.colour)) {
        const wrong = task.options.filter((option) => option.id !== task.correctOptionId);
        assert(!wrong.some((option) => /colou?r/i.test(option.label ?? "")), `${where} marks a true colour difference wrong.`);
      }
    }
  }
}

console.log(`Starpath Level 2 lessons: ${Object.keys(LEVEL_TWO_LESSON_CONTENT).length} lessons, ${tasks} generated tasks; options distinct and answered, Australian shape names, no true colour difference marked wrong.`);
