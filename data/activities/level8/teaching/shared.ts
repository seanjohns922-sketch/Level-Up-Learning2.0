export type TeachingGuide = {
  idea: string;
  steps: string[];
  check: string;
  /** A fixed worked example. `unit` is shown after its answer ("53.3 min"), as a generated example's answer unit is. */
  example?: { prompt: string; answer: string; unit?: string } & Partial<Pick<import("../shared").Level8Question,"measurement8Visual"|"space8Visual"|"algebra8Visual"|"chance8Visual"|"number8Visual"|"cave7Visual">>;
};
// These are authored teaching examples, not assessment questions. A replacement
// example has no inherited diagram: an explicitly authored diagram must use its
// own quantities, never those of the old seeded assessment question.
export function g(idea: string, working: string, check: string, prompt?: string, answer?: string): TeachingGuide {
  if ((prompt === undefined) !== (answer === undefined)) throw new Error('Incomplete teaching example');
  return { idea, steps: working.split('|'), check, ...(prompt === undefined ? {} : { example: { prompt, answer: answer! } }) };
}
/** An L-shaped plan drawn for a teaching example's own numbers (width w, height h, missing corner cw × ch). */
export function withLPlan(guide: TeachingGuide, w: number, h: number, cw: number, ch: number, edgeLabels?: string[]): TeachingGuide {
  if (!guide.example) throw new Error('withLPlan needs a fixed example');
  return { ...guide, example: { ...guide.example, measurement8Visual: { type: 'measurement_year8_panel', task: 'composite', values: [w, h, cw, ch], unit: 'm', description: 'All corners are right angles. Diagram not to scale.', ...(edgeLabels ? { edgeLabels } : {}) } } };
}
/** Shows a fixed example's answer with its unit, as the lesson's practice questions do ("53.3 min"). */
export function withUnit(guide: TeachingGuide, unit: string): TeachingGuide {
  if (!guide.example) throw new Error('withUnit needs a fixed example');
  return { ...guide, example: { ...guide.example, unit } };
}
