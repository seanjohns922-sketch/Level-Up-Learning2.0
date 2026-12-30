// The CHECK 3 (qa:screen-giveaways) findings, for the people fixing them: findings.md to read and
// findings.json to work from, grouped by level, realm, week and lesson, certain ones first.
import fs from "node:fs";
import path from "node:path";
import { SCREEN_FAMILIES } from "@/scripts/content-guards/screen-giveaways";
import type { LevelSummary, ScreenBaselineEntry, ScreenGroup } from "@/scripts/content-guards/summary";
import { REALMS, REALM_NAMES, levelName } from "@/scripts/content-guards/types";

export type ScreenFindingGroup = ScreenGroup & { level: number; key: string };

/** Stable identity used by the baseline: L3|number|lesson|w1|l1|crowded scale · NumberLineActivity */
export const screenKey = (level: number, g: ScreenGroup) => `L${level}|${g.realm}|${g.src}|w${g.week}|l${g.lesson}|${g.rule}`;

const FAMILY_NAMES = { scale: "number lines and scales", printed: "printed answers", distinct: "only distinct option", repeat: "repeated quiz questions" } as const;
const cell = (value: string) => value.replace(/\|/g, "\\|").replace(/\s+/g, " ");

type Report = { groups: ScreenFindingGroup[]; baseline: ScreenBaselineEntry[]; summaries: LevelSummary[]; lessonSeeds: number; quizBuilds: number };

export function writeScreenFindings(dir: string, report: Report) {
  const { groups, baseline } = report;
  const known = new Set(baseline.map((entry) => entry.key));
  const order = (a: ScreenFindingGroup, b: ScreenFindingGroup) =>
    a.level - b.level || REALMS.indexOf(a.realm) - REALMS.indexOf(b.realm) || a.week - b.week || a.lesson - b.lesson || a.src.localeCompare(b.src) || a.rule.localeCompare(b.rule);
  const sorted = [...groups].sort(order);
  const levels = report.summaries.map((s) => s.level);
  const lines: string[] = [];
  const out = (...more: string[]) => lines.push(...more);

  out("# RELIQ screen giveaways — findings", "",
    `Generated ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC by \`npm run qa:screen-giveaways -- --screen-findings <dir>\`; ${report.lessonSeeds} draws per lesson slot, ${report.quizBuilds} builds per weekly quiz.`,
    "How the check works: docs/content-guards.md (CHECK 3).", "",
    "- **certain**: clearly wrong. A new one fails the build.",
    "- **check**: needs teaching judgement (the lesson may teach reading that mark, or show a worked line on purpose). Reported, never failing.",
    "- Each row is one rule on one lesson's tasks or one lesson's weekly-quiz questions; *seen* is draws showing it out of draws made.", "");

  out("## Counts by level and realm", "", `| Level | Realm | Certain | Check | ${SCREEN_FAMILIES.map((f) => FAMILY_NAMES[f]).join(" | ")} |`, `|---|---|---:|---:|${SCREEN_FAMILIES.map(() => "---:").join("|")}|`);
  for (const level of levels) {
    for (const realm of REALMS) {
      const group = groups.filter((g) => g.level === level && g.realm === realm);
      if (!group.length) continue;
      out(`| ${levelName(level)} | ${REALM_NAMES[realm]} | ${group.filter((g) => g.certainty === "certain").length} | ${group.filter((g) => g.certainty === "check").length} | ${SCREEN_FAMILIES.map((f) => group.filter((g) => g.family === f).length || "").join(" | ")} |`);
    }
  }
  out(`| **All** | | **${groups.filter((g) => g.certainty === "certain").length}** | **${groups.filter((g) => g.certainty === "check").length}** | ${SCREEN_FAMILIES.map((f) => `**${groups.filter((g) => g.family === f).length}**`).join(" | ")} |`, "");

  out("## Counts by rule", "", "| Rule | Certain | Check |", "|---|---:|---:|");
  const rules = [...new Set(groups.map((g) => g.rule))].sort();
  for (const rule of rules) out(`| ${cell(rule)} | ${groups.filter((g) => g.rule === rule && g.certainty === "certain").length || ""} | ${groups.filter((g) => g.rule === rule && g.certainty === "check").length || ""} |`);
  out("");

  for (const certainty of ["certain", "check"] as const) {
    out(`## ${certainty === "certain" ? "Certain — clearly wrong" : "Check — needs teaching judgement"}`, "");
    const these = sorted.filter((g) => g.certainty === certainty);
    if (!these.length) out("None.", "");
    for (const level of levels) {
      for (const realm of REALMS) {
        const group = these.filter((g) => g.level === level && g.realm === realm);
        if (!group.length) continue;
        out(`### ${levelName(level)} — ${REALM_NAMES[realm]} (${group.length})`, "", "| Week | Lesson | Where | Rule | Seen | Example prompt | What the screen shows |", "|---:|---:|---|---|---:|---|---|");
        for (const g of group) {
          const e = g.examples[0]!;
          out(`| ${g.week} | ${g.lesson} | ${g.src === "quiz" ? `weekly quiz ${e.slot}` : "lesson"}${known.has(g.key) ? "" : " **(new)**"} | ${cell(g.rule)} | ${g.count}/${g.drawn} | ${cell(e.prompt)} | ${cell(e.detail)} |`);
        }
        out("");
      }
    }
  }

  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "findings.md"), lines.join("\n"));
  const json = sorted.map((g) => ({
    key: g.key, certainty: g.certainty, family: g.family, rule: g.rule, level: g.level, levelName: levelName(g.level), realm: g.realm, realmName: REALM_NAMES[g.realm],
    week: g.week, lesson: g.lesson, src: g.src, seen: g.count, drawn: g.drawn, inBaseline: known.has(g.key), examples: g.examples,
  }));
  fs.writeFileSync(path.join(dir, "findings.json"), `${JSON.stringify(json, null, 2)}\n`);
}
