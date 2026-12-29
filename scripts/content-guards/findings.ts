// The human-readable findings list: wrong answers first, then every quiz/lesson mismatch grouped by
// level and realm with an example, then what each check covered.
import fs from "node:fs";
import path from "node:path";
import { ALIGNMENT_EXCEPTIONS } from "@/scripts/content-guards/alignment-allowlist";
import { CATEGORIES, categoryOf, type AlignmentViolation } from "@/scripts/content-guards/alignment";
import type { KnownWrongAnswer, LevelSummary, WrongAnswer } from "@/scripts/content-guards/summary";
import { REALMS, REALM_NAMES, levelName } from "@/scripts/content-guards/types";

type Findings = {
  summaries: LevelSummary[];
  violations: AlignmentViolation[];
  newViolations: AlignmentViolation[];
  wrongAnswers: WrongAnswer[];
  knownWrong: KnownWrongAnswer[];
  harnessErrors: string[];
  lessonSeeds: number;
  quizBuilds: number;
};

const cell = (text: string) => text.replace(/\|/g, "\\|").replace(/\s+/g, " ");

export function writeFindings(file: string, findings: Findings) {
  const { summaries, violations, newViolations, wrongAnswers, knownWrong } = findings;
  const lines: string[] = [];
  const out = (...more: string[]) => lines.push(...more);
  const levels = summaries.map((s) => s.level);

  out("# RELIQ content guards — findings", "",
    `Generated ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC by \`npm run qa:content-guards -- --findings\`; ${findings.lessonSeeds} draws per lesson slot, ${findings.quizBuilds} builds per weekly quiz.`,
    "How the checks work: docs/content-guards.md.", "");

  out("## URGENT — wrong answers (CHECK 2, qa:answer-recompute)", "");
  if (wrongAnswers.length === 0) out("None found.", "");
  for (const wrong of wrongAnswers) {
    const known = knownWrong.some((entry) => entry.key === wrong.key);
    out(`### ${levelName(wrong.level)} ${REALM_NAMES[wrong.realm]} — Week ${wrong.week} Lesson ${wrong.lesson} ${wrong.src === "quiz" ? "weekly quiz" : "lesson"} ${known ? "(known, being fixed)" : "(NEW — fails the build)"}`, "",
      `Rule \`${wrong.rule}\`: ${wrong.wrong} of ${wrong.checked} re-computed answers disagree. Key \`${wrong.key}\`.`, "");
    for (const e of wrong.examples) out(`- "${e.prompt}" — shows \`${e.shown}\`, marks **${e.marked}**, should be **${e.expected}**`);
    out("");
  }

  out("## Quiz/lesson mismatches and help in quizzes (CHECK 1, qa:quiz-lesson-alignment)", "",
    "The rule (Sean, 29 Dec 2026): lessons teach the skill with explicit instructions and visuals; weekly quizzes give no help, because children are expected to know the answer.", "",
    "- **kind mismatch**: the quiz asks a question kind its source lesson never produces.",
    "- **easier form**: the quiz offers choices where the lesson only typed or built, and the question is not an interpretation or method question. Typed quiz answers are always allowed.",
    "- **other form**: a number-line, ordering or building step the lesson never practises.",
    "- **foreign representation**: a picture or card the lesson never uses. No picture, or a plainer one, is allowed.",
    "- **help in quiz**: a hint, helper line, strategy note, worked example, running count, a label that gives the answer, or a scene that walks the child to it, before answering.", "",
    "Counts are distinct findings (one per lesson, axis and value). Quiz questions affected are in each row.", "",
    "| Level | Realm | " + CATEGORIES.join(" | ") + " | Total |",
    "|---|---|" + CATEGORIES.map(() => "---:").join("|") + "|---:|");
  for (const level of levels) {
    for (const realm of REALMS) {
      const group = violations.filter((v) => v.level === level && v.realm === realm);
      if (group.length) out(`| ${levelName(level)} | ${REALM_NAMES[realm]} | ${CATEGORIES.map((c) => group.filter((v) => categoryOf(v) === c).length || "").join(" | ")} | ${group.length} |`);
    }
  }
  out(`| **All** | | ${CATEGORIES.map((c) => `**${violations.filter((v) => categoryOf(v) === c).length}**`).join(" | ")} | **${violations.length}** |`, "");
  if (newViolations.length) out(`**${newViolations.length} of these are new (not in the baseline) and fail the build.**`, "");

  for (const level of levels) {
    for (const realm of REALMS) {
      const group = violations.filter((v) => v.level === level && v.realm === realm);
      if (!group.length) continue;
      out(`### ${levelName(level)} — ${REALM_NAMES[realm]} (${group.length})`, "", "| Week | Lesson | Finding | Quiz question has | The lesson only has | Quiz questions | Example |", "|---:|---:|---|---|---|---:|---|");
      for (const v of group.sort((a, b) => a.week - b.week || a.lesson - b.lesson || CATEGORIES.indexOf(categoryOf(a)) - CATEGORIES.indexOf(categoryOf(b)))) {
        const lessonHas = v.axis === "help" ? "(no help allowed)" : v.lessonValues.join("; ") || "(none)";
        out(`| ${v.week} | ${v.lesson} | ${categoryOf(v)} | ${cell(v.value)} | ${cell(lessonHas)} | ${v.count} | ${cell(v.example)} |`);
      }
      out("");
    }
  }

  out("## Allowed exceptions", "");
  for (const exception of ALIGNMENT_EXCEPTIONS) out(`- ${JSON.stringify(exception.match)} — ${exception.reason}`);
  out("");

  if (findings.harnessErrors.length) {
    out("## Generators that could not be drawn", "");
    for (const error of findings.harnessErrors) out(`- ${error}`);
    out("");
  }

  out("## Coverage", "", "| Level | Lesson draws | Quiz questions | Answers re-computed | Re-computed by rule |", "|---|---:|---:|---:|---|");
  for (const s of summaries) {
    const byRule = new Map<string, number>();
    for (const group of s.recompute) byRule.set(group.rule.split(":")[0]!, (byRule.get(group.rule.split(":")[0]!) ?? 0) + group.checked);
    out(`| ${levelName(s.level)} | ${s.counts.lessonItems} | ${s.counts.quizItems} | ${s.counts.recomputed} | ${[...byRule].map(([rule, n]) => `${rule} ${n}`).join(", ")} |`);
  }
  out("");

  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, lines.join("\n"));
}
