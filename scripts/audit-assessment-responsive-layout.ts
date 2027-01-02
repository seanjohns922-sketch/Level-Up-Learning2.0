import {needsFullWidthAssessment} from "../lib/assessment-layout";
import fs from "node:fs";
import path from "node:path";
import { getPosttestForYearLabel, getPretestForYearLabel } from "@/data/assessments/api";

const root = process.cwd();
const read = (relativePath: string) => fs.readFileSync(path.join(root, relativePath), "utf8");
const assert = (condition: unknown, message: string) => {
  if (!condition) throw new Error(message);
};

const realms = ["number", "measurement", "space", "statistics", "pattern", "chance"] as const;
const years = ["Prep", "Year 1", "Year 2", "Year 3", "Year 4", "Year 5", "Year 6"];
const renderers = new Set<string>();
let questionCount = 0;

for (const realm of realms) {
  let realmQuestions = 0;
  for (const year of years) {
    const forms = [
      getPretestForYearLabel(year, realm),
      getPosttestForYearLabel(year, realm)?.questions ?? [],
    ];
    for (const questions of forms) {
      realmQuestions += questions.length;
      questionCount += questions.length;
      for (const question of questions) {
        renderers.add(question.practiceTask?.kind ?? question.type ?? "mcq");
      }
    }
  }
  assert(realmQuestions > 0, `${realm} has no pre/post assessment questions to render.`);
}

const shell = read("components/assessment/AssessmentShell.tsx");
const nativeTask = read("components/assessment/MeasurelandsAssessmentTask.tsx");
const questionCard = read("components/assessment/AssessmentQuestionCard.tsx");
const gridReference = read("components/starpath/StarpathGridReferenceCard.tsx");
const css = read("app/globals.css");

assert(shell.includes("data-assessment-realm"), "Assessment shell must expose the realm for scoped presentation.");
assert(shell.includes("data-wide-content"), "Assessment shell must identify lesson-native assessment content.");
assert(nativeTask.includes("assessment-native-task"), "Lesson-native tasks need the shared responsive wrapper.");
assert(nativeTask.includes("data-assessment-task-kind"), "Lesson-native tasks need a task-kind layout hook.");
assert(questionCard.includes("assessment-standard-choice-layout"), "Standard choices need the shared responsive layout.");
assert(questionCard.includes("assessment-measurelands-option-layout"), "Measurelands visual choices need the compact layout.");
assert(css.includes('@media (min-width: 1024px) and (max-height: 900px)'), "Landscape assessment compaction is missing.");
assert(css.includes('.assessment-native-task[data-assessment-task-kind='), "Complex assessment task overrides are missing.");
assert(!gridReference.includes('min-w-[330px]'), "Starpath grid reference must not force horizontal scrolling.");

console.log(`Assessment responsive layout audit passed: ${questionCount} questions, ${renderers.size} renderer types, ${realms.length} realms.`);

// Never squeeze horizontal evidence into the side column when tightening the layout.
for (const visual of [
  {type: 'number_y4_number_line'}, {type: 'number_y6_fraction_placement'},
  {kind: 'numberLine'}, {type: 'number_y2_fraction_compare'},
  {type: 'number_y5_decimal_chart'}, {type: 'number_y7_panel', kind: 'packs'},
  {type: 'number_y8_panel', kind: 'tax'}, {kind: 'story'},
]) assert(needsFullWidthAssessment('numeric', visual, 'number'), `Full-width evidence was narrowed: ${JSON.stringify(visual)}`);
assert(needsFullWidthAssessment('fraction_number_line', undefined, 'number'), 'Interactive number lines must retain full width.');
assert(needsFullWidthAssessment('number_order', undefined, 'number'), 'Ordering controls must retain full width.');
assert(!needsFullWidthAssessment('numeric', {type:'number_y7_panel',kind:'expression'}, 'number'), 'Simple expressions should use the compact side-by-side layout.');
assert(needsFullWidthAssessment('numeric', {type:'measurement_year6_panel',rows:[]}, 'measurement'), 'Timetable width regressed.');

// Level 2 Measurelands calendar questions (must-fix 6): on a 1180 x 820 screen the answer box and Next sat below the
// screen (Next 974-1020). The one-month calendar keeps short date cells and its Read diagram button beside its words,
// and its answer sits beside it; other calendars keep the full width.
assert(!needsFullWidthAssessment('numeric', {type: 'measurement_year2_panel', task: 'calendar'}, 'measurement'), 'A Level 2 calendar must put its answer beside the month.');
assert(needsFullWidthAssessment('numeric', {type: 'measurement_year3_panel', task: 'calendar'}, 'measurement'), 'Other calendars keep their full width.');
{
  const year2 = read("components/assessment/Year2MeasurementAssessmentVisual.tsx");
  assert(year2.includes("rounded border px-2 py-1 text-center text-lg font-bold text-amber-950"), "Level 2 calendar date cells must stay short.");
  assert(year2.includes("const heading=v.task==='calendar'?<div className=\"flex items-start gap-3\">"), "A Level 2 calendar's Read diagram button must sit beside its words.");
}
