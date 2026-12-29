// The Number and Measurelands weekly quizzes (Ground to Level 7) are assembled inside
// app/session/page.tsx. This turns that page's top-level helpers and its buildQuizQuestions /
// buildSafeQuizQuestions callbacks into a plain module, with React, Next and components replaced
// by inert stubs, so a check exercises the real dispatch. Adapted from the December 2026
// answer-integrity sweep (extract-session.mjs). If the page is refactored, update this.
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

function callbackBody(source: string, name: string) {
  const marker = `const ${name} = useCallback(() => {`;
  const start = source.indexOf(marker);
  if (start < 0) throw new Error(`${name} not found in app/session/page.tsx`);
  const open = start + marker.length - 1;
  let depth = 0;
  for (let i = open; i < source.length; i += 1) {
    if (source[i] === "{") depth += 1;
    else if (source[i] === "}" && --depth === 0) return source.slice(open, i + 1);
  }
  throw new Error(`${name} body is unbalanced`);
}

// Data modules are kept; anything that renders (components, app routes, packages) is stubbed.
function keepsImport(root: string, specifier: string) {
  if (!specifier.startsWith("@/") || specifier.startsWith("@/components/") || specifier.startsWith("@/app/")) return false;
  const base = path.join(root, specifier.slice(2));
  return [".ts", "/index.ts"].some((extension) => fs.existsSync(base + extension));
}

function stubImport(what: string) {
  if (/^type\s/.test(what)) return "";
  const stubs: string[] = [];
  const defaultName = /^([A-Za-z_$][\w$]*)\s*(,|$)/.exec(what);
  if (defaultName) stubs.push(`const ${defaultName[1]} = __stub;`);
  const named = /\{([\s\S]*)\}/.exec(what);
  for (const part of named ? named[1]!.split(",").map((s) => s.trim()).filter(Boolean) : []) {
    if (part.startsWith("type ")) continue;
    const [name, alias] = part.split(/\s+as\s+/);
    stubs.push(`const ${(alias ?? name)!.trim()} = __stub;`);
  }
  const namespace = /\*\s+as\s+(\w+)/.exec(what);
  if (namespace) stubs.push(`const ${namespace[1]} = __stub;`);
  return stubs.join(" ");
}

/** Writes the extracted module to `target` and returns its path. */
export function writeSessionQuizModule(root: string, target: string) {
  const source = fs.readFileSync(path.join(root, "app/session/page.tsx"), "utf8");
  const lines = source.split("\n");
  const wrapper = lines.findIndex((line) => line.startsWith("export default function SessionPageWrapper"));
  if (wrapper < 0) throw new Error("SessionPageWrapper not found in app/session/page.tsx");
  const head = lines.slice(0, wrapper).join("\n")
    .replace(/^import\s+([\s\S]*?)\s+from\s+["']([^"']+)["'];?/gm, (line, what: string, specifier: string) => (keepsImport(root, specifier) ? line : stubImport(what)))
    .replace(/^["']use client["'];?/m, "");
  const build = callbackBody(source, "buildQuizQuestions");
  const buildSafe = callbackBody(source, "buildSafeQuizQuestions");
  const stubs = `const __stub = new Proxy(function () { return null; }, { get: (_t, k) => (k === Symbol.toPrimitive ? () => "" : __stub), apply: () => null });\n`;
  const exports = `
export function buildQuizQuestionsFor({ year, week, isMeasurementRealm, quizWeekPlan, year7QuizAttempt = 0 }) ${build}
export function buildSafeQuizQuestionsFor(args) { const buildQuizQuestions = () => buildQuizQuestionsFor(args); const quizRealmId = args.isMeasurementRealm ? "measurement" : "number"; const { year, week } = args; ${buildSafe.slice(1)}
export { isQuizQuestionSafe, getQuizQuestionOptions, getQuizCorrectAnswer, buildQuizMistakeReviewItems };
`;
  const output = ts.transpileModule(stubs + head + exports, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.React, jsxFactory: "__stub", jsxFragmentFactory: "__stub" },
    fileName: "session-quiz.tsx",
  }).outputText;
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, output);
  return target;
}
