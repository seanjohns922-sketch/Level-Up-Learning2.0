import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import * as jump from '../lib/world3d/avatar-jump.ts';
const { advanceWorldJump, createWorldJump, isWorldJumpGrounded, startWorldJump, resetWorldJump, WORLD_JUMP_DURATION, WORLD_JUMP_HEIGHT } = jump;

// Same landing/height at different frame rates, no airborne double-jump or queue.
for (const fps of [20, 30, 60, 120]) {
  const state = createWorldJump();
  assert.equal(advanceWorldJump(state, 1 / fps), 0);
  assert.equal(startWorldJump(state), true);
  let peak = 0;
  for (let frame = 0; frame < Math.ceil(WORLD_JUMP_DURATION * fps); frame++) {
    assert.equal(startWorldJump(state), false);
    const height = advanceWorldJump(state, 1 / fps);
    assert.ok(height >= 0 && height <= WORLD_JUMP_HEIGHT);
    peak = Math.max(height, peak);
  }
  assert.equal(advanceWorldJump(state, 1 / fps), 0);
  assert.ok(Math.abs(peak - WORLD_JUMP_HEIGHT) < .01);
  assert.equal(startWorldJump(state), true);
  resetWorldJump(state);
  assert.equal(advanceWorldJump(state, 1 / fps), 0);
}

// Trampoline bounces: power 2 goes twice as high and lands; mid-air presses never restart.
{
  const state = createWorldJump();
  assert.equal(startWorldJump(state, 2), true);
  let peak = 0, frames = 0;
  while (!isWorldJumpGrounded(state) && frames < 500) { assert.equal(startWorldJump(state, 3), false); peak = Math.max(peak, advanceWorldJump(state, 1 / 60)); frames++; }
  assert.ok(Math.abs(peak - WORLD_JUMP_HEIGHT * 2) < .02, 'power 2 doubles the height');
  assert.ok(frames > WORLD_JUMP_DURATION * 60, 'a bigger bounce stays in the air longer');
  assert.equal(advanceWorldJump(state, 1 / 60), 0);
  resetWorldJump(state);
  assert.equal(state.power, 1);
}

// Trampoline timing: perfect windows, flips with air left, capped climb, smooth mid-air boost, trick names.
{
  const { trampolinePress, trampolinePower, boostWorldJump, jumpHeight, jumpTimeLeft, trickName, advanceSpin, PERFECT_AFTER, PERFECT_BEFORE, MAX_BOUNCE_HEIGHT, MAX_PERFECT_CHAIN } = jump;
  const state = createWorldJump();
  startWorldJump(state, 2);
  advanceWorldJump(state, PERFECT_AFTER / 2);
  assert.equal(trampolinePress(state, false), 'perfect-now');
  const before = jumpHeight(state);
  boostWorldJump(state, 3);
  assert.ok(Math.abs(jumpHeight(state) - before) < 1e-9, 'a mid-air boost keeps the explorer at the same height');
  assert.equal(state.power, 3);
  for (let i = 0; i < 10; i++) advanceWorldJump(state, 0.02);
  assert.equal(trampolinePress(state, false), 'flip');
  assert.equal(trampolinePress(state, true), 'early', 'one flip at a time');
  while (jumpTimeLeft(state) > PERFECT_BEFORE + 0.1) advanceWorldJump(state, 0.02);
  assert.equal(trampolinePress(state, false), 'early', 'too late to flip, too early for perfect');
  while (jumpTimeLeft(state) > PERFECT_BEFORE - 0.05) advanceWorldJump(state, 0.02);
  assert.equal(trampolinePress(state, false), 'perfect-next');
  for (const base of [1.6, 2, 2.4, 3]) {
    let last = 0;
    for (let chain = 0; chain <= MAX_PERFECT_CHAIN + 2; chain++) {
      const power = trampolinePower(base, chain);
      assert.ok(power >= last, 'perfects never bounce lower');
      assert.ok(power * WORLD_JUMP_HEIGHT <= Math.max(MAX_BOUNCE_HEIGHT, base * WORLD_JUMP_HEIGHT) + 1e-9, 'capped so the camera keeps up');
      last = power;
    }
  }
  assert.equal(trickName(['flip']), 'Front flip');
  assert.equal(trickName(['flip', 'flip']), 'Double flip');
  assert.equal(trickName(['twist']), '360 spin');
  assert.equal(trickName(['flip', 'twist', 'twist']), 'Front flip + 720 spin');
  const spin = { elapsed: 0, length: 0.5, direction: 1 };
  let angle = 0;
  for (let i = 0; i < 24; i++) { const next = advanceSpin(spin, 1 / 60); if (next === null) break; assert.ok(next >= angle); angle = next; }
  assert.equal(advanceSpin(spin, 0.5), null, 'a spin ends, so the explorer lands upright');
}

// Execute actual jump component handlers with shallow controlled hooks.
const slots = [], effects = [];
let cursor = 0, frame, modal = false;
const listeners = new Map();
const events = {
  addEventListener(name, fn) { if (!listeners.has(name)) listeners.set(name, new Set()); listeners.get(name).add(fn); },
  removeEventListener(name, fn) { listeners.get(name)?.delete(fn); },
};
class Element { constructor(interactive = false) { this.interactive = interactive; } closest() { return this.interactive; } }
const hooks = {
  useState(value) { return [value, () => {}]; },
  useRef(value) { const i = cursor++; return slots[i] ??= { current: value }; },
  useEffect(fn, deps) {
    const i = cursor++, old = slots[i];
    if (!old || !deps || deps.some((d, j) => d !== old.deps[j])) {
      effects.push(() => { old?.cleanup?.(); slots[i] = { deps, cleanup: fn() }; });
    }
  },
};
const code = ts.transpileModule(fs.readFileSync('components/world3d/WorldAvatarJump.tsx', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
}).outputText;
const module = { exports: {} };
new Function('require', 'module', 'exports', 'window', 'document', 'HTMLElement', code)(name => {
  if (name === 'react') return hooks;
  if (name === 'react/jsx-runtime') return { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }) };
  if (name === '@react-three/fiber') return { useFrame: fn => { frame = fn; } };
  if (name === '@/lib/world3d/avatar-jump') return jump;
  if (name === '@react-three/drei') return { Html: () => null };
  if (name === '@/lib/audio/play-sfx') return { playSfx: { boing() {}, perfect() {}, whoosh() {} } };
  throw Error(`Unexpected import: ${name}`);
}, module, module.exports, events, { ...events, querySelector: () => modal }, Element);
const group = { position: { y: 0 } };
let props = { request: 0, enabled: true, resetKey: 0, children: null };
function render(update = {}) {
  props = { ...props, ...update }; cursor = 0;
  const tree = module.exports.default(props);
  tree.props.ref.current = group;
  effects.splice(0).forEach(fn => fn());
}
function key(overrides = {}) {
  const e = { code: 'Space', repeat: false, defaultPrevented: false, target: new Element(), preventDefault() { this.defaultPrevented = true; }, ...overrides };
  listeners.get('keydown').forEach(fn => fn(e));
  frame(null, 1 / 60);
  return e;
}
function settle() { for (let i = 0; i < 60; i++) frame(null, 1 / 60); assert.equal(group.position.y, 0); }
render();
assert.equal(key().defaultPrevented, true); assert.ok(group.position.y > 0); settle();
for (const overrides of [{ repeat: true }, { code: 'Enter' }, { target: new Element(true) }, { defaultPrevented: true }, { isComposing: true }, { ctrlKey: true }, { altKey: true }, { metaKey: true }]) {
  key(overrides); assert.equal(group.position.y, 0);
}
modal = true; key(); assert.equal(group.position.y, 0); modal = false;
render({ request: 1 }); frame(null, 1 / 60); assert.ok(group.position.y > 0);
render({ enabled: false }); assert.equal(group.position.y, 0); key(); assert.equal(group.position.y, 0);
render({ request: 2 }); render({ enabled: true }); frame(null, 1 / 60); assert.equal(group.position.y, 0, 'Do not queue requests made while paused');
key(); assert.ok(group.position.y > 0); render({ resetKey: 1 }); assert.equal(group.position.y, 0);
for (const name of ['blur', 'visibilitychange']) {
  key(); assert.ok(group.position.y > 0); listeners.get(name).forEach(fn => fn()); assert.equal(group.position.y, 0);
}
// On a trampoline the explorer bounces without a press, and taps in the air never break the bounce.
{
  globalThis.performance ??= { now: () => Date.now() };
  render({ bounce: () => 2 });
  frame(null, 1 / 60); assert.ok(group.position.y > 0, 'a trampoline bounces on its own');
  let peak = 0;
  for (let i = 0; i < 200; i++) { if (i % 7 === 0) key(); frame(null, 1 / 60); peak = Math.max(peak, group.position.y); }
  assert.ok(peak <= jump.MAX_BOUNCE_HEIGHT + 1e-9, 'tapping away never bounces past the cap');
  render({ bounce: undefined }); settle();
}
console.log('PASS avatar jump: frame-rate-independent hop, exact landing, no double-jump/queue, Space, touch requests, UI focus, dialogs, pause, respawn and background reset, trampoline perfects, flips, spins and the height cap.');
