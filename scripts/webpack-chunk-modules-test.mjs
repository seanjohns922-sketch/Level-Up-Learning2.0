import assert from 'node:assert/strict';
import { inspectChunkModules } from './webpack-chunk-modules.mjs';

const first = '12:(e,t,n)=>{throw new Error("must never execute 🦘")}';
const second = '"34":function(e){e.exports=1}';
const source = `(self.webpackChunk_N_E=self.webpackChunk_N_E||[]).push([[55],{${first},${second}}]);`;
const report = inspectChunkModules(source);
assert.equal(report.moduleCount, 2);
assert.equal(report.bytes, Buffer.byteLength(source));
assert.deepEqual(report.modules, [
  { id: '12', bytes: Buffer.byteLength(first) },
  { id: '34', bytes: Buffer.byteLength(second) },
]);
assert.equal(inspectChunkModules(source + source).moduleCount, 4);
assert.throws(() => inspectChunkModules('const broken = ;'), /Cannot parse/);
assert.throws(() => inspectChunkModules('items.push([1, {value: 2}])'), /No webpack/);
assert.throws(() => inspectChunkModules('items.push([[1], {value: 2}])'), /No webpack/);
console.log('webpack chunk module inspection passed: byte accuracy, factory forms, multiple registrations, malformed input, no execution');
