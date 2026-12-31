#!/usr/bin/env node
// FitToScreen settles on the real screens (31 Dec 2026). On each Ground/Level 1 weekly quiz whose zoom used
// to flip several times a second, the page zoom is sampled 20 times over 2 s on each question, before and
// after a choice is tapped, and must not change. Questions with no tappable choice end that quiz's walk.
// Needs the app running with NEXT_PUBLIC_ADMIN_MODE=true (teacher preview).
// ONLY=<text> checks just the quizzes whose route contains it.
// Usage: BASE_URL=http://localhost:3000 CHROME_BIN=<headless Chrome> node scripts/fit-zoom-settle-browser.mjs
//    or: CDP_URL=http://127.0.0.1:9222 (attach to a muted headless Chrome that is already running)
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const QUESTIONS = Number(process.env.QUESTIONS ?? 5);
const QUIZZES = [
  "year=Prep&week=1", "year=Prep&week=2", "year=Prep&week=5", "year=Prep&week=8", "year=Prep&week=9", "year=Prep&week=11",
  "year=Prep&week=1&realm_id=measurement", "year=Prep&week=6&realm_id=measurement", "year=Prep&week=7&realm_id=measurement",
  "year=Year%201&week=1", "year=Year%201&week=2", "year=Year%201&week=4", "year=Year%201&week=8", "year=Year%201&week=9",
  "year=Year%201&week=10", "year=Year%201&week=11",
  "year=Year%201&week=1&realm_id=measurement", "year=Year%201&week=2&realm_id=measurement",
  "year=Year%201&week=3&realm_id=measurement", "year=Year%201&week=7&realm_id=measurement",
].map((query) => `/session?${query}&type=quiz&teacher_preview=1`).filter((route) => !process.env.ONLY || route.includes(process.env.ONLY));

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let cdp = process.env.CDP_URL;
let quit = () => {};
if (!cdp) {
  if (!process.env.CHROME_BIN) throw new Error("Set CDP_URL or CHROME_BIN (a headless Chrome; it is started muted with its own profile).");
  const port = 9700 + Math.floor(Math.random() * 200);
  const profile = mkdtempSync(path.join(tmpdir(), "fit-zoom-"));
  const chrome = spawn(process.env.CHROME_BIN, ["--headless=new", "--mute-audio", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "--no-first-run", "about:blank"], { stdio: "ignore" });
  quit = () => { try { chrome.kill("SIGKILL"); } catch {} try { rmSync(profile, { recursive: true, force: true }); } catch {} };
  process.on("exit", quit);
  cdp = `http://127.0.0.1:${port}`;
}
let tab;
for (let attempt = 0; attempt < 50 && !tab; attempt += 1) {
  try { tab = await (await fetch(`${cdp}/json/new?about:blank`, { method: "PUT" })).json(); } catch { await sleep(200); }
}
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((resolve) => ws.addEventListener("open", resolve, { once: true }));
let id = 0;
const pending = new Map();
ws.addEventListener("message", ({ data }) => { const message = JSON.parse(data); if (message.id && pending.has(message.id)) { pending.get(message.id)(message.result); pending.delete(message.id); } });
const send = (method, params = {}) => new Promise((resolve) => { const n = ++id; pending.set(n, resolve); ws.send(JSON.stringify({ id: n, method, params })); });
const evaluate = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }))?.result?.value;
const tap = async (point) => { for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: point.x, y: point.y, button: "left", clickCount: 1 }); };
const centre = (selector) => evaluate(`(() => { const el = ${selector}; if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
const SAMPLE = `(async () => { const out = []; for (let k = 0; k < 20; k++) { const e = document.querySelector('[data-fit-to-screen]'); out.push(e ? getComputedStyle(e).zoom : 'none'); await new Promise((r) => setTimeout(r, 100)); } return [...new Set(out)]; })()`;
const QUESTION = `(document.body.innerText.match(/Question (\\d+) of (\\d+)/) || []).slice(1).map(Number)`;
const OPTION = `[...document.querySelectorAll('[data-quiz-option]')].filter((e) => e.getClientRects().length).map((e) => e.tagName === 'BUTTON' ? e : (e.querySelector('button') || e))[0]`;
const NEXT = `[...document.querySelectorAll('button')].find((b) => b.getClientRects().length && !b.disabled && (b.innerText || '').trim() === 'Next →')`;

await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 1180, height: 820, deviceScaleFactor: 1, mobile: false });
const failures = [];
let samples = 0;
for (const route of QUIZZES) {
  await send("Page.navigate", { url: BASE + route });
  let at = [];
  for (let wait = 0; wait < 60 && !at.length; wait += 1) { await sleep(500); at = (await evaluate(QUESTION)) ?? []; }
  if (!at.length) { failures.push(`${route}: the quiz did not load`); continue; }
  await sleep(1500);
  const seen = [];
  for (let step = 0; step < QUESTIONS; step += 1) {
    const [question] = (await evaluate(QUESTION)) ?? [];
    const before = await evaluate(SAMPLE);
    samples += 1;
    if (before.length !== 1) failures.push(`${route} Q${question}: zoom moved ${before.join(" / ")}`);
    const option = await centre(OPTION);
    if (!option) { seen.push(`Q${question} ${before.join("/")}`); break; }
    await tap(option);
    await sleep(600);
    const after = await evaluate(SAMPLE);
    samples += 1;
    if (after.length !== 1) failures.push(`${route} Q${question} after a tap: zoom moved ${after.join(" / ")}`);
    seen.push(`Q${question} ${before.join("/")}→${after.join("/")}`);
    const next = await centre(NEXT);
    if (!next) break;
    await tap(next);
    await sleep(900);
  }
  console.log(`${route}: ${seen.join(", ")}`);
}
await send("Target.closeTarget", { targetId: tab.id });
ws.close();
quit();
if (failures.length) {
  console.error(`FAIL fit-zoom settle (browser): ${failures.length} of ${samples} samples moved\n${failures.join("\n")}`);
  process.exit(1);
}
console.log(`PASS fit-zoom settle (browser): ${samples} two-second samples on ${QUIZZES.length} quizzes, zoom steady in each.`);
process.exit(0);
