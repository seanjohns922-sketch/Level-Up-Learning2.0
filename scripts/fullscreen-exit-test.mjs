import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import path from "node:path"; import { tmpdir } from "node:os";
// Full screen always has a way out: the button leaves at once, taps never force it back on, and the
// floating Exit shows on touch-screen worlds while full screen is on. Headless Chrome refuses real full
// screen, so the browser API is stood in for; the page code under test is unchanged.
// Usage: node scripts/fullscreen-exit-test.mjs [page URL] (default http://localhost:3000/demo-review/explorer-looks)
const url = process.argv[2] ?? `${process.env.BASE_URL ?? "http://localhost:3000"}/demo-review/explorer-looks`;
const PORT = 9700 + Math.floor(Math.random() * 200);
const profile = mkdtempSync(path.join(tmpdir(), "fs-"));
const chrome = spawn("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", ["--headless=new", "--mute-audio", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, "--no-first-run", "--window-size=1366,900", "about:blank"], { stdio: "ignore" });
const quit = () => { try { chrome.kill("SIGKILL"); } catch {} try { rmSync(profile, { recursive: true, force: true }); } catch {} };
process.on("exit", quit);
const sleep = ms => new Promise(r => setTimeout(r, ms));
let target; for (let i = 0; i < 50 && !target; i++) { await sleep(200); try { target = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find(t => t.type === "page"); } catch {} }
const ws = new WebSocket(target.webSocketDebuggerUrl); await new Promise(r => ws.addEventListener("open", r));
let id = 0; const pending = new Map();
const send = (method, params = {}) => new Promise(res => { const n = ++id; pending.set(n, res); ws.send(JSON.stringify({ id: n, method, params })); });
ws.addEventListener("message", ({ data }) => { const m = JSON.parse(data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result ?? m.error); pending.delete(m.id); } });
const ev = async (expr) => (await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true, userGesture: false })).result.value;
const click = async (x, y) => { for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 }); };
const fs = () => ev("Boolean(document.fullscreenElement)");
const btn = async () => ev(`(() => { const b=[...document.querySelectorAll('.fullscreen-toggle')].find(b=>getComputedStyle(b).display!=='none'); if(!b) return null; const r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,label:b.getAttribute('aria-label')}; })()`);
const results = [];
const check = (name, ok, extra = "") => { results.push(ok); console.log(`${ok ? "PASS" : "FAIL"} ${name} ${extra}`); };

await send("Page.addScriptToEvaluateOnNewDocument", { source: `(() => {
  let el = null;
  const fire = () => document.dispatchEvent(new Event("fullscreenchange"));
  Object.defineProperty(Document.prototype, "fullscreenElement", { configurable: true, get() { return el; } });
  Element.prototype.requestFullscreen = function () { if (!navigator.userActivation.isActive) return Promise.reject(new TypeError("no gesture")); el = this; setTimeout(fire, 30); return Promise.resolve(); };
  Document.prototype.exitFullscreen = function () { el = null; setTimeout(fire, 30); return Promise.resolve(); };
})()` });
await send("Page.enable"); await send("Page.navigate", { url }); await sleep(8000);
let b = await btn(); check("floating button shows", Boolean(b), JSON.stringify(b));
await click(b.x, b.y); await sleep(600); check("button enters full screen", await fs());
b = await btn(); check("exit button visible in full screen", b?.label === "Exit full screen", JSON.stringify(b));
await click(b.x, b.y); await sleep(300); check("button leaves full screen", !(await fs()));
await click(400, 400); await sleep(600); check("a tap right after leaving does not re-enter", !(await fs()));
await sleep(2000); await click(400, 400); await sleep(600); check("a later tap does not re-enter", !(await fs()));
// Leaving without the button (like Esc/swipe): tap within the deciding window must not re-enter.
b = await btn(); await click(b.x, b.y); await sleep(600); check("re-enter with button", await fs());
await ev("document.exitFullscreen()"); await sleep(200); await click(400, 400); await sleep(600); check("tap during deciding window after Esc-style exit stays out", !(await fs()));
// Touch world page: floating hidden normally, shown while full screen.
await send("Emulation.setEmitTouchEventsForMouse", { enabled: false });
await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
await ev(`(() => { const m=document.createElement('main'); m.setAttribute('data-world3d-root',''); document.body.appendChild(m); })()`);
await sleep(300);
const hiddenNormally = await ev(`matchMedia('(pointer: coarse)').matches ? getComputedStyle(document.querySelector('.fullscreen-toggle')).display : 'not-coarse'`);
check("touch world hides the enter button", hiddenNormally === "none", hiddenNormally);
await ev("document.documentElement.requestFullscreen().catch(e=>String(e))"); await sleep(600);
const fsOn = await fs();
const shown = await ev(`getComputedStyle(document.querySelector('.fullscreen-toggle')).display`);
check("touch world shows Exit while in full screen", fsOn ? shown !== "none" : false, `fs=${fsOn} display=${shown}`);
await ev(`(() => { const d=document.createElement('div'); d.className='worldEditTray'; document.body.appendChild(d); })()`); await sleep(200);
check("build tray keeps corner clear", (await ev(`getComputedStyle(document.querySelector('.fullscreen-toggle')).display`)) === "none");
console.log(results.every(Boolean) ? "ALL PASS" : "SOME FAILED");
quit(); process.exit(results.every(Boolean) ? 0 : 1);
