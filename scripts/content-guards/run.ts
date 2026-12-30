// Runs the content guards over Ground and Levels 1–8 and fails the build on anything new.
//   CHECK 1 qa:quiz-lesson-alignment — every weekly quiz question matches its source lesson's kind,
//           representation and answer form (alignment.ts, features.ts).
//   CHECK 2 qa:answer-recompute — every answer that can be worked out from what is shown is
//           re-computed and compared with the marked answer (recompute.ts).
//   CHECK 3 qa:screen-giveaways — what each component draws (its numbered marks, readouts, labels and
//           chips) does not give the answer away, and no weekly quiz repeats a question (screen-giveaways.ts).
// Each level is drawn in its own process (two at a time) so memory stays modest. See docs/content-guards.md.
//
//   node <loader flags> scripts/content-guards/run.ts [--check alignment|recompute|screen-giveaways|all] [--levels 0,1,...]
//        [--lesson-seeds 200] [--quiz-builds 40] [--findings file.md] [--screen-findings dir] [--update-baseline]
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { allowedBy } from "@/scripts/content-guards/alignment-allowlist";
import { CATEGORIES, alignmentViolations, categoryOf, type AlignmentViolation } from "@/scripts/content-guards/alignment";
import { writeFindings } from "@/scripts/content-guards/findings";
import { screenKey, writeScreenFindings, type ScreenFindingGroup } from "@/scripts/content-guards/screen-findings";
import { writeSessionQuizModule } from "@/scripts/content-guards/session-quiz-module";
import type { BaselineEntry, KnownWrongAnswer, LevelSummary, RecomputeGroup, ScreenBaselineEntry, WrongAnswer } from "@/scripts/content-guards/summary";
import { REALM_NAMES, levelName, type Realm } from "@/scripts/content-guards/types";

const HERE = "scripts/content-guards";
const ALIGNMENT_BASELINE = path.join(HERE, "quiz-lesson-alignment-baseline.json");
const KNOWN_WRONG_ANSWERS = path.join(HERE, "known-wrong-answers.json");
const SCREEN_BASELINE = path.join(HERE, "screen-giveaways-baseline.json");


const args = process.argv.slice(2);
const option = (name: string, fallback: string) => { const at = args.indexOf(`--${name}`); return at >= 0 ? args[at + 1]! : fallback; };
const check = option("check", "all");
const levels = option("levels", "0,1,2,3,4,5,6,7,8").split(",").map(Number);
const lessonSeeds = option("lesson-seeds", "200");
const quizBuilds = option("quiz-builds", "40");
const findingsFile = option("findings", "");
const screenFindingsDir = option("screen-findings", "");
const updateBaseline = args.includes("--update-baseline");
const runsAlignment = check === "all" || check === "alignment";
const runsRecompute = check === "all" || check === "recompute";
const runsScreen = check === "all" || check === "screen-giveaways";

const readJson = <T>(file: string, fallback: T): T => (fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, "utf8")) as T) : fallback);
const writeJson = (file: string, value: unknown) => fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);

// ---------- Collect ----------
const LOADER = ["--no-warnings", "--experimental-strip-types", "--experimental-loader", "./scripts/typescript-alias-loader.mjs"];

function collect(level: number, outDir: string, sessionModule: string): Promise<LevelSummary> {
  const out = path.join(outDir, `L${level}.json`);
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [...LOADER, path.join(HERE, "collect-level.ts"), String(level), out, lessonSeeds, quizBuilds, sessionModule], { stdio: ["ignore", "ignore", "inherit"] });
    child.on("error", reject);
    child.on("exit", (code) => (code === 0 ? resolve(JSON.parse(fs.readFileSync(out, "utf8")) as LevelSummary) : reject(new Error(`${levelName(level)} collector exited with ${code}`))));
  });
}

async function collectAll(): Promise<LevelSummary[]> {
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "reliq-content-guards-"));
  try {
    const sessionModule = writeSessionQuizModule(process.cwd(), path.join(outDir, "session-quiz.mjs"));
    const queue = [...levels].sort((a, b) => b - a); // the largest levels (7, 8) first
    const summaries: LevelSummary[] = [];
    const worker = async () => { for (let level = queue.shift(); level !== undefined; level = queue.shift()) summaries.push(await collect(level, outDir, sessionModule)); };
    await Promise.all([worker(), worker()]);
    return summaries.sort((a, b) => a.level - b.level);
  } finally {
    fs.rmSync(outDir, { recursive: true, force: true });
  }
}

// ---------- Report ----------
const tally = <T extends { level: number; realm: Realm }>(items: T[]) => {
  const counts = new Map<string, number>();
  for (const item of items) counts.set(`${levelName(item.level)} ${REALM_NAMES[item.realm]}`, (counts.get(`${levelName(item.level)} ${REALM_NAMES[item.realm]}`) ?? 0) + 1);
  return [...counts].map(([where, count]) => `${where}: ${count}`).join(", ");
};
const describe = (v: AlignmentViolation) => v.axis === "help"
  ? `${levelName(v.level)} ${REALM_NAMES[v.realm]} Week ${v.week} Lesson ${v.lesson}: quiz gives help before answering — ${v.value} (${v.count} questions). e.g. "${v.example}"`
  : `${levelName(v.level)} ${REALM_NAMES[v.realm]} Week ${v.week} Lesson ${v.lesson}: ${categoryOf(v)}, quiz ${v.axis} "${v.value}" (${v.count} questions) — the lesson only produces ${v.lessonValues.join(" / ") || "nothing comparable"}. e.g. "${v.example}"`;
const baselineReason = (v: AlignmentViolation) => v.axis === "help"
  ? `help in quiz: ${v.value}`
  : `${categoryOf(v)}: quiz ${v.axis} "${v.value}" is not one the lesson produces (${v.lessonValues.join(" / ") || "none"})`;
const byCategory = (items: Array<{ axis: AlignmentViolation["axis"]; value: string }>) =>
  CATEGORIES.map((category) => `${category} ${items.filter((item) => categoryOf(item) === category).length}`).join(", ");
const baselineAxis = (entry: BaselineEntry) => {
  const [, , , , axis, ...value] = entry.key.split("|");
  return { axis: axis as AlignmentViolation["axis"], value: value.join("|") };
};
const recomputeKey = (level: number, g: RecomputeGroup) => `L${level}|${g.realm}|${g.src}|w${g.week}|l${g.lesson}|${g.rule}`;

const started = Date.now();
const summaries = await collectAll();
let failed = false;
const fail = (message: string) => { failed = true; console.error(`✗ ${message}`); };

const harnessErrors = summaries.flatMap((s) => s.errors.map((e) => `${levelName(s.level)} ${e.realm} ${e.src} week ${e.week} ${e.where}: ${e.error}`));
for (const error of harnessErrors) fail(`could not draw: ${error}`);

// CHECK 1
const alignment = summaries.map((s) => ({ level: s.level, ...alignmentViolations(s) }));
const violations = alignment.flatMap((a) => a.violations).filter((v) => !allowedBy(v));
const unclassified = violations.filter((v) => /unclassified/.test(v.value) || v.lessonValues.some((value) => /unclassified/.test(value)));
let newViolations: AlignmentViolation[] = [];
if (runsAlignment) {
  for (const missing of alignment.flatMap((a) => a.missingLessons)) fail(`a weekly quiz draws from a lesson the check could not find: ${missing}`);
  for (const v of unclassified) fail(`${describe(v)} — add the new kind to scripts/content-guards/legacy-number-tasks.ts`);
  const baseline = readJson<BaselineEntry[]>(ALIGNMENT_BASELINE, []);
  if (updateBaseline) {
    const entries: BaselineEntry[] = violations.map((v) => ({ key: v.key, level: v.level, realm: v.realm, week: v.week, lesson: v.lesson, reason: baselineReason(v) }));
    writeJson(ALIGNMENT_BASELINE, entries.sort((a, b) => a.key.localeCompare(b.key, "en", { numeric: true })));
    console.log(`quiz-lesson-alignment: baseline rewritten with ${entries.length} violations (${byCategory(violations)}) (${ALIGNMENT_BASELINE})`);
  } else {
    const known = new Set(baseline.map((entry) => entry.key));
    const current = new Set(violations.map((v) => v.key));
    newViolations = violations.filter((v) => !known.has(v.key));
    for (const v of newViolations) fail(`NEW quiz/lesson mismatch: ${describe(v)}`);
    const fixed = baseline.filter((entry) => !current.has(entry.key) && levels.includes(entry.level));
    const checked = alignment.reduce((n, a) => n + a.checked, 0);
    console.log(`quiz-lesson-alignment: ${checked} quiz question features checked; ${newViolations.length} new; baseline ${baseline.length} known (${byCategory(baseline.map(baselineAxis))}; ${tally(baseline)})`);
    if (fixed.length) console.log(`quiz-lesson-alignment: ${fixed.length} baseline entries are fixed — run with --update-baseline to remove them: ${fixed.map((e) => e.key).join("; ")}`);
  }
}

// CHECK 2
const wrongAnswers: WrongAnswer[] = summaries.flatMap((s) => s.recompute.filter((g) => g.wrong > 0).map((g) => ({ ...g, level: s.level, key: recomputeKey(s.level, g) })));
const knownWrong = readJson<KnownWrongAnswer[]>(KNOWN_WRONG_ANSWERS, []);
if (runsRecompute) {
  const knownKeys = new Set(knownWrong.map((entry) => entry.key));
  const recomputed = summaries.reduce((n, s) => n + s.counts.recomputed, 0);
  for (const wrong of wrongAnswers.filter((w) => !knownKeys.has(w.key))) {
    const e = wrong.examples[0]!;
    fail(`WRONG ANSWER ${levelName(wrong.level)} ${REALM_NAMES[wrong.realm]} ${wrong.src} Week ${wrong.week} Lesson ${wrong.lesson} (${wrong.rule}, ${wrong.wrong}/${wrong.checked}): "${e.prompt}" shows ${e.shown}, marks ${e.marked}, should be ${e.expected}`);
  }
  const stillWrong = knownWrong.filter((entry) => wrongAnswers.some((w) => w.key === entry.key));
  if (stillWrong.length) {
    console.log("\n!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");
    console.log(`!!! ${stillWrong.length} KNOWN WRONG ANSWER(S) STILL LIVE — being fixed (${KNOWN_WRONG_ANSWERS}):`);
    for (const entry of stillWrong) console.log(`!!!   ${entry.key}: ${entry.example}`);
    console.log("!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!\n");
  }
  const fixedWrong = knownWrong.filter((entry) => levels.includes(entry.level) && !wrongAnswers.some((w) => w.key === entry.key));
  if (fixedWrong.length) console.log(`answer-recompute: fixed — remove from ${KNOWN_WRONG_ANSWERS}: ${fixedWrong.map((e) => e.key).join("; ")}`);
  console.log(`answer-recompute: ${recomputed} answers re-computed; ${wrongAnswers.length} wrong (${stillWrong.length} known, being fixed)`);
}

// CHECK 3
if (runsScreen) {
  const groups: ScreenFindingGroup[] = summaries.flatMap((s) => s.screen.map((g) => ({ ...g, level: s.level, key: screenKey(s.level, g) })));
  const baseline = readJson<ScreenBaselineEntry[]>(SCREEN_BASELINE, []);
  const known = new Set(baseline.map((entry) => entry.key));
  const newGroups = groups.filter((g) => !known.has(g.key));
  const certain = groups.filter((g) => g.certainty === "certain");
  if (updateBaseline) {
    const entries: ScreenBaselineEntry[] = groups.map((g) => ({ key: g.key, level: g.level, realm: g.realm, src: g.src, week: g.week, lesson: g.lesson, family: g.family, rule: g.rule, certainty: g.certainty, example: `${g.examples[0]!.prompt} — ${g.examples[0]!.detail}`.slice(0, 240) }));
    writeJson(SCREEN_BASELINE, entries.sort((a, b) => a.key.localeCompare(b.key, "en", { numeric: true })));
    console.log(`screen-giveaways: baseline rewritten with ${entries.length} findings (${certain.length} certain) (${SCREEN_BASELINE})`);
  } else {
    // Only a new certain finding fails; a new "check" finding needs teaching judgement and is reported.
    for (const g of newGroups.filter((g) => g.certainty === "certain")) {
      const e = g.examples[0]!;
      fail(`NEW screen giveaway ${levelName(g.level)} ${REALM_NAMES[g.realm]} ${g.src === "quiz" ? "weekly quiz" : "lesson"} Week ${g.week} Lesson ${g.lesson}: ${g.rule} (${g.count}/${g.drawn}). e.g. "${e.prompt}" — ${e.detail}`);
    }
    const toCheck = newGroups.filter((g) => g.certainty === "check");
    if (toCheck.length) console.log(`screen-giveaways: ${toCheck.length} new findings need teaching judgement (not failing): ${toCheck.slice(0, 8).map((g) => g.key).join("; ")}${toCheck.length > 8 ? " …" : ""}`);
    const current = new Set(groups.map((g) => g.key));
    const fixed = baseline.filter((entry) => !current.has(entry.key) && levels.includes(entry.level));
    console.log(`screen-giveaways: ${groups.length} findings (${certain.length} certain, ${groups.length - certain.length} to check); ${newGroups.length} new; baseline ${baseline.length} known`);
    if (fixed.length) console.log(`screen-giveaways: ${fixed.length} baseline entries are fixed — run npm run qa:screen-giveaways:baseline to remove them: ${fixed.map((e) => e.key).join("; ")}`);
  }
  if (screenFindingsDir) {
    writeScreenFindings(screenFindingsDir, { groups, baseline, summaries, lessonSeeds: Number(lessonSeeds), quizBuilds: Number(quizBuilds) });
    console.log(`screen findings written to ${screenFindingsDir}/findings.md and findings.json`);
  }
}

if (findingsFile) {
  writeFindings(findingsFile, { summaries, violations, newViolations, wrongAnswers, knownWrong, harnessErrors, lessonSeeds: Number(lessonSeeds), quizBuilds: Number(quizBuilds) });
  console.log(`findings written to ${findingsFile}`);
}
console.log(`content guards: ${((Date.now() - started) / 1000).toFixed(1)} s, ${summaries.reduce((n, s) => n + s.counts.lessonItems, 0)} lesson draws, ${summaries.reduce((n, s) => n + s.counts.quizItems, 0)} quiz questions`);
process.exitCode = failed ? 1 : 0;
