// Starpath Level 3 hands-on rules: which "which object is best?" tasks get the ramp and pad test bench,
// and what each object does there. Kept free of React so the integrity scripts can check every task.
// The question data itself is never changed: these rules only read it.
import { L3_OBJECTS, type L3ObjectId } from "@/data/activities/starpath/level3/l3-objects";

/** The level whose lessons and weekly quizzes get these scenes. Pre-tests and post-tests never do. */
export const STARPATH_HANDS_ON_LEVEL = 3;

export type BenchTest = "roll" | "stack";
type FindLike = { kind: string; mode?: string; prompt: string; scene?: Array<{ id: string }>; correctObjectId?: string };

const isL3Object = (id: string): id is L3ObjectId => id in L3_OBJECTS;
/** A job about rolling, stacking or staying still is answered by testing on the ramp and the pad. */
const ROLL_OR_STACK = /\broll|\bstack|stay still/i;

/** True when a Level 3 "which object is best?" task gets the test bench: every object is a Level 3 solid and the job is about rolling or stacking. */
export function rampTestTask(task: FindLike): boolean {
  return task.kind === "starpathObject" && task.mode === "find" && ROLL_OR_STACK.test(task.prompt)
    && !!task.scene?.length && task.scene.every((item) => isL3Object(item.id));
}

/** What an object does on the bench: does it roll down the ramp, does a second one stack on the pad? */
export function benchResult(id: string, test: BenchTest): boolean {
  const object = isL3Object(id) ? L3_OBJECTS[id] : null;
  if (!object) return false;
  return test === "roll" ? object.rolls : object.stacks;
}

/** The sentence a test ends with, said by the bench and read out. */
export function benchSentence(name: string, test: BenchTest, result: boolean): string {
  if (test === "roll") return result ? `The ${name} rolls down the ramp. Its curved surface rolls.` : `The ${name} stays put on the ramp. Flat faces do not roll.`;
  return result ? `Another ${name} stacks on top. Its flat faces hold it steady.` : `Another ${name} slides off. It will not stack.`;
}
