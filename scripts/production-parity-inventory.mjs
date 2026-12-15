// What the app needs from production, read from the code and supabase/migrations. Shared by
// scripts/production-parity-check.mjs (probes production) and scripts/production-parity-sql.mjs
// (writes the read-only SQL check for the SQL Editor).
import fs from "node:fs";
import path from "node:path";

export const ROOT = path.resolve(import.meta.dirname, "..");
const SOURCE_DIRS = ["app", "components", "lib"];

function sourceFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "node_modules" ? [] : sourceFiles(full);
    return /\.(ts|tsx|js|mjs)$/.test(entry.name) ? [full] : [];
  });
}

/** The app's source files, as { file (relative), text }. */
export function readSources() {
  return SOURCE_DIRS.flatMap((dir) => sourceFiles(path.join(ROOT, dir)))
    .map((file) => ({ file: path.relative(ROOT, file), text: fs.readFileSync(file, "utf8") }));
}

/** Database functions the app calls (supabase.rpc and the call/command wrappers) and tables it reads. */
export function appDatabaseNeeds(sources = readSources()) {
  const functions = new Set();
  const tables = new Set();
  for (const { text } of sources) {
    for (const match of text.matchAll(/\b(?:rpc|call|command)\s*(?:<[^>()]*>)?\(\s*["'`]([a-z][a-z0-9_]+)["'`]/g)) functions.add(match[1]);
    // .from("table"), skipping storage buckets (storage.from("bucket")).
    for (const match of text.matchAll(/(storage\s*)?\.from\(\s*["'`]([a-z][a-z0-9_]+)["'`]\s*\)/g)) if (!match[1]) tables.add(match[2]);
  }
  return { functions, tables };
}

/** Public functions and tables the migrations leave in place (created, not later dropped), in file order. */
export function migrationObjects() {
  const dir = path.join(ROOT, "supabase/migrations");
  const functions = new Set();
  const tables = new Set();
  const patterns = [
    [/create\s+(?:or\s+replace\s+)?function\s+(?:public\.)?"?([a-z_][a-z0-9_]*)"?\s*\(/gi, (m) => functions.add(m[1].toLowerCase())],
    [/drop\s+function\s+(?:if\s+exists\s+)?(?:public\.)?"?([a-z_][a-z0-9_]*)"?/gi, (m) => functions.delete(m[1].toLowerCase())],
    [/create\s+table\s+(?:if\s+not\s+exists\s+)?public\.([a-z_][a-z0-9_]*)/gi, (m) => tables.add(m[1].toLowerCase())],
    [/drop\s+table\s+(?:if\s+exists\s+)?public\.([a-z_][a-z0-9_]*)/gi, (m) => tables.delete(m[1].toLowerCase())],
    [/alter\s+table\s+(?:if\s+exists\s+)?public\.([a-z_][a-z0-9_]*)\s+rename\s+to\s+([a-z_][a-z0-9_]*)/gi, (m) => { tables.delete(m[1].toLowerCase()); tables.add(m[2].toLowerCase()); }],
  ];
  for (const file of fs.readdirSync(dir).filter((name) => name.endsWith(".sql")).sort()) {
    const sql = fs.readFileSync(path.join(dir, file), "utf8").replace(/--[^\n]*/g, "");
    const events = patterns.flatMap(([pattern, apply]) => [...sql.matchAll(pattern)].map((match) => ({ at: match.index, apply: () => apply(match) })));
    for (const event of events.sort((a, b) => a.at - b.at)) event.apply();
  }
  return { functions, tables };
}
