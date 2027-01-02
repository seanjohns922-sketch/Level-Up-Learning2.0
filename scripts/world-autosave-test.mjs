// Run with Node 24. No database connection or student records.
import assert from "node:assert/strict";
import {mock} from "node:test";
globalThis.window = {};
const storage = new Map();
globalThis.localStorage = {
  getItem: k => storage.get(k) ?? null,
  setItem: (k,v) => storage.set(k,v),
};
let online = true;
Object.defineProperty(globalThis.navigator,"onLine",{get:()=>online});
mock.timers.enable({apis:["setTimeout"]});
const owner = "a74813dd-163b-473f-9c14-bf8119ab1e57";
const actor = "51ee66a1-87ce-45f9-9745-213f584093af";
const mod = await import("../lib/world3d/world-autosave.ts");
const q = mod.worldQueue(owner);
const build = i => ({placements:[i], groundTiles:[i]});
const sent = [];
let finish;
mod.connectWorldSender((scope,d) => new Promise(resolve => {sent.push({...d});finish=resolve;}));
assert.equal(mod.worldQueue("demo-preview"),undefined);
assert.equal(mod.worldQueue("guest"),undefined);
assert.equal(mod.worldQueue("visit:"+owner),undefined);
assert.deepEqual(mod.worldIds("visit:"+owner+":"+actor),{actor,owner});
assert.notEqual(mod.worldQueue("visit:"+owner+":"+actor),q);
q.accept(4);
q.edit(build(1));
for (let i=2;i<=5;i++) { mock.timers.tick(100);q.edit(build(i)); }
mock.timers.tick(50);
assert.equal(sent.length,1);
assert.deepEqual(sent[0],{...build(5),base:4});
assert.equal(q.accept(4),false);
q.edit(build(6));
await q.flush();
assert.equal(sent.length,1);
finish({revision:5});
await Promise.resolve();
assert.equal(q.draft.base,5);
assert.deepEqual(q.draft.placements,[6]);
const send=q.flush();
finish({revision:6});
await send;
assert.equal(q.draft,undefined);
assert(!q.accept(5));
online=false;
q.edit(build(7));
await q.flush();
assert.equal(q.status,"offline");
// Fresh module with the previous browser storage.
const next=await import("../lib/world3d/world-autosave.ts?reopen");
const r=next.worldQueue(owner);
assert.deepEqual(r.draft,{...build(7),base:6});
assert(!r.accept(9));
online=true;
let tries=0;
next.connectWorldSender(async()=>{if(++tries===1)throw Error("connection dropped");return {revision:7}});
await r.flush();
assert.equal(r.status,"offline");
mock.timers.tick(1000);
await Promise.resolve();
assert.equal(r.status,"saved");
assert.equal(tries,2);
next.connectWorldSender(async()=>({...build(10),revision:8,conflict:true}));
r.edit(build(8));
await r.flush();
assert.equal(r.status,"conflict");
let shown;
r.choose(false,b=>shown=b);
assert.deepEqual(shown.placements,[10]);
assert.deepEqual(r.backup.placements,[8]);
r.restore(shown,b=>shown=b);
assert.deepEqual(shown.placements,[8]);
assert.equal(r.draft.base,8);
next.connectWorldSender(async()=>({...build(12),revision:9,conflict:true}));
await r.flush();
r.choose(true,()=>assert.fail());
assert.deepEqual(r.backup.placements,[12]);
assert.equal(r.draft.base,9);
next.connectWorldSender(async()=>{throw {code:"42501"}});
await r.flush();
assert.equal(r.status,"blocked");
assert(r.draft);
globalThis.localStorage.setItem=()=>{throw Error("quota")};
r.edit(build(13));
assert.equal(r.status,"storage");
next.connectWorldSender(async()=>({revision:10}));
await r.flush();
assert.equal(r.status,"saved");
globalThis.localStorage.setItem=(k,v)=>storage.set(k,v);

// Visiting a friend: a refused save (42501: the visit ended or BUILD was switched off) drops the
// visitor's edits instead of keeping them, so they can never stand in for the friend's world.
const visit="visit:"+owner+":"+actor;
const v=next.worldQueue(visit);
next.connectWorldSender(async()=>{throw {code:"42501"}});
v.edit(build(20));
await v.flush();
assert.equal(v.status,"blocked");
assert.equal(v.draft,undefined,"a refused visitor draft is dropped");
assert(v.accept(3),"the friend's world loads straight after");
// The owner's own refused draft is still kept (above: r.draft after 42501).

// An unsent visitor draft from an earlier visit is never restored in a new tab.
online=false;
v.edit(build(21));
await v.flush();
assert(v.draft);
const reopened=await import("../lib/world3d/world-autosave.ts?visit");
const w=reopened.worldQueue(visit);
assert.equal(w.draft,undefined,"a stale visitor draft is not restored");
assert(w.accept(5),"so the friend's real world replaces it");
// ...nor kept in this tab when the next visit starts.
w.edit(build(22));
reopened.startVisitWorld(visit);
assert.equal(w.draft,undefined,"starting a visit drops leftover edits");
const mine=reopened.worldQueue(owner);
mine.edit(build(30));
reopened.startVisitWorld(owner);
assert.deepEqual(mine.draft?.placements,[30],"starting a visit never touches the owner's own queue");
mine.discard();

// Go home: an edit already being sent finishes before the visit ends, then nothing is left behind.
online=true;
mock.timers.reset();
let release;
const order=[];
reopened.connectWorldSender(()=>new Promise(resolve=>{release=()=>{order.push("saved");resolve({revision:6});};}));
w.edit(build(23));
const sending=w.flush();
assert(w.busy);
const leaving=reopened.leaveVisitWorld(visit,4000).then(()=>order.push("left"));
await new Promise(resolve=>setTimeout(resolve,20));
assert.deepEqual(order,[],"leaving waits for the save in flight");
release();
await sending;
await leaving;
assert.deepEqual(order,["saved","left"]);
assert.equal(w.draft,undefined);
assert.equal(w.revision,6);
// An edit that can't be sent (offline) is dropped on leaving once the wait runs out.
online=false;
w.edit(build(24));
await reopened.leaveVisitWorld(visit,150);
assert.equal(w.draft,undefined,"unsent visitor edits are dropped on leaving");
assert.equal(JSON.parse(storage.get("reliq:autosave:1:"+visit)).draft,undefined,"and forgotten in storage");
online=true;
console.log("PASS autosave deadlines, serialisation, stale loads, offline restart, retry, version choice, backup, permissions, storage, scope isolation and visitor drafts");
