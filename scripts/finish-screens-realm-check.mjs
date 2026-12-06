// Finish-screen realm check (review tool): loads every /finish-screens-preview combination (screen x realm x
// band x result x today/new) in headless Chrome and fails if any visible text or realm art belongs to another
// realm, or a Starpath word (Voyage, Mission) shows outside Starpath. Needs the dev server running.
// Usage: APP_URL=http://localhost:4300 WORKERS=4 [CDP_PORT=9466] node scripts/finish-screens-realm-check.mjs [screen,...]
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { tmpdir } from "node:os";

const SCR = process.env.SCRATCH_DIR ?? tmpdir();
const BASE = `${process.env.APP_URL ?? "http://localhost:4300"}/finish-screens-preview?bare=1`;
const REALMS = {
  number: { names: ["Number Nexus"], creature: "Numbot", art: "number-nexus" },
  measurement: { names: ["Measurelands"], creature: "Meazurex", art: "measurelands" },
  space: { names: ["Starpath"], creature: "Geospin", art: "starpath" },
  pattern: { names: ["Pattern Peaks"], creature: "Patternox", art: "patternpeaks" },
  statistics: { names: ["Statistica"], creature: "Datara", art: "statistica" },
  chance: { names: ["Chance Hollow"], creature: "Chanzia", art: "chancehollow" },
};
const STARPATH_WORDS = [/\bvoyage\b/i, /\bmissions?\b/i];
// Real curriculum titles that use the word (Measurelands Level 4, Week 8).
const CURRICULUM_TITLES = [/Measurement Missions/gi];
const ALL_SCREENS = ["reliq-card", "landing", "lesson-coach", "lesson-mistakes", "lesson", "lesson-complete", "speed-round", "quiz", "pretest", "posttest", "chronorok", "battle", "brainbreak", "reward", "extension", "diagnostic"];
const screens = process.argv[2] ? process.argv[2].split(",") : ALL_SCREENS;
// Screens that stand in the chosen realm and so must name it (Chronorok is its own world; battles happen in the hub;
// the maths check covers every strand).
const MUST_NAME = new Set(["lesson-coach", "lesson-mistakes", "lesson-complete", "lesson", "quiz", "pretest", "posttest", "reward", "extension", "reliq-card"]);

const combos = [];
for (const screen of screens) for (const realm of Object.keys(REALMS)) for (const band of ["junior", "senior"]) for (const result of ["pass", "notyet"]) for (const v of ["today", "new"]) {
  if (band === "junior" && (realm === "pattern" || realm === "chance")) continue; // these realms start at Level 3
  combos.push({ screen, realm, band, result, v });
}

const profile = mkdtempSync(path.join(SCR, "chrome-prof-"));
// Its own debugging port (CDP_PORT to change it), clear of other sessions' headless Chrome.
const PORT = Number(process.env.CDP_PORT ?? 9466);
const chrome = spawn("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", ["--headless=new", "--mute-audio", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, "--no-first-run", "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "about:blank"], { stdio: "ignore" });
const exited = new Promise((r) => chrome.on("exit", r));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function openTab() {
  const target = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: "PUT" })).json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener("open", r, { once: true }));
  let id = 0; const pending = new Map();
  ws.addEventListener("message", (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
  const send = (method, params = {}) => new Promise((r) => { const n = ++id; pending.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
  await send("Page.enable");
  await send("Emulation.setFocusEmulationEnabled", { enabled: true });
  await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  return { send, close: async () => { ws.close(); await fetch(`http://127.0.0.1:${PORT}/json/close/${target.id}`); } };
}

const READ = `(() => {
  const docs = [document, ...[...document.querySelectorAll('iframe')].map((f) => { try { return f.contentDocument; } catch { return null; } }).filter(Boolean)];
  const text = docs.map((d) => d.body ? d.body.innerText : '').join('\\n');
  const imgs = docs.flatMap((d) => [...d.querySelectorAll('img')].map((i) => decodeURIComponent(i.currentSrc || i.src)));
  return JSON.stringify({ text, imgs });
})()`;

async function check(tab, c) {
  const url = `${BASE}&screen=${c.screen}&realm=${c.realm}&band=${c.band}&result=${c.result}&v=${c.v}`;
  await tab.send("Page.navigate", { url });
  const deadline = Date.now() + (c.screen === "landing" ? 50000 : 20000);
  const started = Date.now();
  let last = "", stableSince = Date.now(), snap = { text: "", imgs: [] };
  await sleep(1500);
  while (Date.now() < deadline) {
    const r = await tab.send("Runtime.evaluate", { expression: READ, returnByValue: true });
    snap = JSON.parse(r.result?.result?.value ?? '{"text":"","imgs":[]}');
    const settled = snap.text.length > 40 && !/Loading/i.test(snap.text);
    if (snap.text !== last) { last = snap.text; stableSince = Date.now(); }
    // The RELIQ card reveal plays for about 6 s before its words and buttons appear.
    else if (settled && Date.now() - stableSince > 1200 && (c.screen !== "reliq-card" || Date.now() - started > 8000)) break;
    await sleep(400);
  }
  const problems = [];
  const own = REALMS[c.realm];
  for (const [id, other] of Object.entries(REALMS)) {
    if (id === c.realm) continue;
    for (const word of [...other.names, other.creature]) if (new RegExp(`\\b${word}`, "i").test(snap.text)) problems.push(`shows ${word}`);
    if (snap.imgs.some((src) => src.includes(`/images/${other.art}`))) problems.push(`art from ${other.names[0]}`);
  }
  const wordsText = CURRICULUM_TITLES.reduce((t, re) => t.replace(re, ""), snap.text);
  if (c.realm !== "space") for (const re of STARPATH_WORDS) { const m = wordsText.match(re); if (m) problems.push(`Starpath word "${m[0]}"`); }
  // The streak belongs to the child, not a realm (it still shows the realm's art and colour).
  const streak = c.screen === "reward" && c.result === "pass";
  if (c.v === "new" && MUST_NAME.has(c.screen) && !streak && !own.names.some((n) => snap.text.toLowerCase().includes(n.toLowerCase()))) problems.push(`never names ${own.names[0]}`);
  if (snap.text.length < 20) problems.push("blank page");
  return { ...c, problems };
}

const results = [];
try {
  for (let i = 0; i < 60; i++) { try { await fetch(`http://127.0.0.1:${PORT}/json/version`); break; } catch { await sleep(200); } }
  const queue = [...combos];
  const workers = await Promise.all(Array.from({ length: Number(process.env.WORKERS ?? 4) }, () => openTab()));
  await Promise.all(workers.map(async (tab) => {
    while (queue.length) {
      const c = queue.shift();
      try {
        let r = await check(tab, c);
        // A slow 3D world can miss the deadline on a busy machine: one retry before calling it blank.
        if (r.problems.includes("blank page")) r = await check(tab, c);
        results.push(r);
      } catch (e) { results.push({ ...c, problems: [`error ${e.message}`] }); }
      if (results.length % 40 === 0) process.stderr.write(`${results.length}/${combos.length}\n`);
    }
  }));
  for (const tab of workers) await tab.close();
} finally {
  try { process.kill(chrome.pid, "SIGTERM"); } catch {}
  await Promise.race([exited, sleep(5000)]);
  try { process.kill(chrome.pid, "SIGKILL"); } catch {}
  await sleep(500);
  rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
}
const failed = results.filter((r) => r.problems.length);
writeFileSync(path.join(SCR, "realm-check.json"), JSON.stringify({ total: results.length, failed: failed.length, failures: failed }, null, 1));
console.log(`checked ${results.length}, failed ${failed.length}`);
for (const f of failed) console.log(`${f.screen} ${f.realm} ${f.band} ${f.result} ${f.v}: ${f.problems.join("; ")}`);
process.exitCode = failed.length ? 1 : 0;
