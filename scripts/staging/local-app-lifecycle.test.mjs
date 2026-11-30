import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import test from 'node:test';
import { runLocalApp } from './local-app-lifecycle.mjs';

async function scenario(production, outcomes) {
  const commands = [];
  const children = [];
  const code = await runLocalApp({
    production,
    launch(command) {
      commands.push(command);
      const child = new EventEmitter();
      const outcome = outcomes.shift();
      Promise.resolve().then(() => outcome instanceof Error ? child.emit('error', outcome) : child.emit('exit', outcome));
      return child;
    },
    setChild(child) { children.push(child); },
  });
  assert.equal(children.length, commands.length, 'Every launched child is tracked for signal forwarding');
  return {code, commands};
}
test('production builds before serving and returns server status', async () => {
  assert.deepEqual(await scenario(true, [0, 7]), {code: 7, commands: ['build', 'start']});
});
test('failed or terminated builds never serve old output', async () => {
  assert.deepEqual(await scenario(true, [2]), {code: 2, commands: ['build']});
  assert.deepEqual(await scenario(true, [null]), {code: 1, commands: ['build']});
});
test('development preserves the existing one-command workflow', async () => {
  assert.deepEqual(await scenario(false, [0]), {code: 0, commands: ['dev']});
});
test('spawn errors fail instead of launching the next stage', async () => {
  await assert.rejects(scenario(true, [Error('Synthetic build spawn failure')]), /Synthetic build spawn failure/);
});
