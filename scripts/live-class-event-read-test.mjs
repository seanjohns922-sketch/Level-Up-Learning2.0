import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers';
import { createLiveClassEventReader, fetchLiveClassEvents } from '../lib/live-class-events.ts';
const a={id:'a',created_at:'2026-01-01T00:00:00Z'}, b={id:'b',created_at:a.created_at}, c={id:'c',created_at:'2026-01-02T00:00:00Z'};
const ok=data=>({data,error:null});
function mock(tableResults,rpcResults){
 const calls=[];
 function builder(result,label){
  assert.ok(result,`Unexpected ${label} request`);
  const chain={then:(resolve,reject)=>Promise.resolve(result).then(resolve,reject)};
  for(const method of ['select','eq','in','or','order','limit'])chain[method]=(...args)=>{calls.push([label,method,...args]);return chain;};
  return chain;
 }
 return {calls,client:{from(name){calls.push(['from',name]);return builder(tableResults.shift(),'table');},rpc(name,args){calls.push(['rpc',name,args]);return builder(rpcResults.shift(),'rpc');}}};
}
const options={classId:'class',studentIds:['student'],eventTypes:['answer_correct']};
const paged=mock([ok([c])],[ok([a,b]),ok([c])]);
assert.deepEqual((await fetchLiveClassEvents(paged.client,options)).data,[a,b,c]);
const requests=paged.calls.filter(c=>c[0]==='rpc'&&c[1].startsWith('get_'));
assert.equal(requests[0][1],'get_live_class_event_page_secure');
assert.equal(requests[1][2].p_after_id,'b','Timestamp ties advance by ID');
assert.equal(requests[1][2].p_after_created_at,a.created_at);
assert.equal(requests[1][2].p_through_id,'c','Fixed upper cursor across pages');
assert.deepEqual(requests[0][2].p_student_ids,options.studentIds);
assert.deepEqual(requests[0][2].p_event_types,options.eventTypes);
// Short pages are not EOF: a server cap smaller than 500 must not truncate results.
assert.equal(requests.length,2);
const absent=mock([ok([c]),ok([a,b]),ok([c])],[{data:null,error:{code:'PGRST202'}}]);
assert.deepEqual((await fetchLiveClassEvents(absent.client,options)).data,[a,b,c]);
assert.equal(absent.calls.filter(c=>c[0]==='rpc'&&c[1].startsWith('get_')).length,1);
assert.ok(absent.calls.some(c=>c[1]==='or'&&c[2].includes('id.gt.b')));
for(const code of ['42501','57014','42883','PGRST301']){
 const denied=mock([ok([c])],[ok([a]),{data:null,error:{code}}]);
 const result=await fetchLiveClassEvents(denied.client,options);
 assert.equal(result.error.code,code);
 assert.equal(result.data,null,'A later failure must not publish partial history');
 assert.equal(denied.calls.filter(c=>c[0]==='from').length,1,'Do not bypass failures');
}
const empty=mock([ok([])],[]);
assert.deepEqual((await fetchLiveClassEvents(empty.client,{classId:'class',studentIds:[],eventTypes:[]})).data,[]);
assert.ok(empty.calls.some(c=>c[1]==='in'&&c[2]==='student_id'&&c[3].length===0));
const reverse=mock([ok([c])],[ok([a,b,c])]);
assert.deepEqual((await fetchLiveClassEvents(reverse.client,{...options,newestFirst:true})).data,[c,b,a]);
const timeline=mock([],[ok([c])]);
await fetchLiveClassEvents(timeline.client,{...options,newestFirst:true,limit:15});
assert.equal(timeline.calls[0][1],'get_live_class_events_secure');
assert.equal(timeline.calls[0][2].p_limit,15);
assert.ok(timeline.calls.some(c=>c[1]==='order'&&c[2]==='created_at'&&c[3].ascending===false));
const timelineFallback=mock([ok([c])],[{data:null,error:{code:'PGRST202'}}]);
await fetchLiveClassEvents(timelineFallback.client,{...options,newestFirst:true,limit:15});
assert.ok(timelineFallback.calls.some(c=>c[0]==='table'&&c[1]==='limit'&&c[2]===15));
const deletedHead=mock([ok([c])],[ok([a,b]),ok([])]);
assert.deepEqual((await fetchLiveClassEvents(deletedHead.client,options)).data,[a,b]);
console.log('PASS: complete keyset pages, tied timestamps, fixed upper cursor, smaller API caps, fail-closed partial reads, rollout fallback and latest-15 timeline.');

const deltaMock = mock([ok([b]), ok([c]), ok([c]), ok([c])], [ok([a,b]), ok([c]), ok([a,b,c])]);
const reader = createLiveClassEventReader(deltaMock.client, options);
assert.deepEqual((await reader.read()).data, [a,b]);
assert.deepEqual((await reader.read()).data, [a,b,c]);
assert.equal(deltaMock.calls.filter(c=>c[0]==='rpc' && c[1]==='get_live_class_event_page_secure')[1][2].p_after_id, 'b', 'refresh reads only new events');
assert.deepEqual((await reader.read()).data, [a,b,c]);
assert.equal(deltaMock.calls.filter(c=>c[0]==='rpc' && c[1]==='get_live_class_event_page_secure').length, 2, 'unchanged history needs no page download');
reader.invalidate();
assert.deepEqual((await reader.read()).data, [a,b,c]);
assert.equal(deltaMock.calls.filter(c=>c[0]==='rpc' && c[1]==='get_live_class_event_page_secure')[2][2].p_after_id, null, 'mutations and reconnects reconcile full history');
const retryMock = mock([ok([b]),ok([c]),ok([c])], [ok([a,b]),{data:null,error:{code:'57014'}},ok([c])]);
const retryReader = createLiveClassEventReader(retryMock.client,options);
await retryReader.read();
assert.equal((await retryReader.read()).error.code,'57014');
assert.deepEqual((await retryReader.read()).data,[a,b,c], 'failed delta does not advance cursor or lose history');
console.log('PASS: incremental refresh, unchanged-head short circuit, invalidation and failed-delta recovery.');

const lateMock = mock([ok([c]),ok([c])],[ok([a,b,c]),ok([a,b,c])]);
const lateReader = createLiveClassEventReader(lateMock.client,options);
await lateReader.read();
lateReader.inserted(a.created_at);
await lateReader.read();
assert.equal(lateMock.calls.filter(c=>c[0]==='rpc' && c[1]==='get_live_class_event_page_secure')[1][2].p_after_id,null,'late inserts reconcile historical events');
lateReader.dispose();
await assert.rejects(()=>lateReader.read(),/cancelled/,'unmounted readers cannot start more page downloads');
const originalNow = Date.now;
try {
  let now = 1_000_000;
  Date.now = () => now;
  const periodicMock = mock([ok([c]),ok([c])],[ok([a,b,c]),ok([a,c])]);
  const periodicReader = createLiveClassEventReader(periodicMock.client,options);
  await periodicReader.read();
  now += 300_001;
  assert.deepEqual((await periodicReader.read()).data,[a,c],'periodic reconciliation repairs missed deletes');
} finally { Date.now = originalNow; }
console.log('PASS: late inserts, disposal and periodic repair of missed notifications.');
const stableMock = mock([ok([c]),ok([c])],[ok([a,b,c])]);
const stableReader = createLiveClassEventReader(stableMock.client,options);
const firstSnapshot = (await stableReader.read()).data;
assert.equal((await stableReader.read()).data,firstSnapshot,'unchanged history preserves reference to avoid expensive card recalculation');
let finishPage;
const pendingPage = new Promise(resolve => { finishPage = resolve; });
const raceMock = mock([ok([b]),ok([c]),ok([c])],[ok([a,b]),pendingPage,ok([a,b,c])]);
const raceReader = createLiveClassEventReader(raceMock.client,options);
await raceReader.read();
const pendingRead = raceReader.read();
await new Promise(resolve => setImmediate(resolve));
raceReader.invalidate();
finishPage(ok([c]));
await assert.rejects(()=>pendingRead,/invalidated/,'invalidated delta must not publish only the tail of a cleared snapshot');
assert.deepEqual((await raceReader.read()).data,[a,b,c]);
console.log('PASS: stable snapshots avoid recalculation; invalidation races cannot publish partial history.');

const compactOptions = {...options, compact:true};
const compact = mock([ok([c]),ok([c]),ok([c])],[ok([a,b]),ok([]),ok([a,b]),ok([])]);
const compactReader = createLiveClassEventReader(compact.client,compactOptions);
assert.deepEqual((await compactReader.read()).data,[a,b]);
assert.deepEqual((await compactReader.read()).data,[a,b]);
assert.equal(compact.calls.filter(c=>c[0]==='rpc' && c[1].startsWith('get_')).length,2,'Omitted head is still scanned; no repeat page download');
compactReader.inserted(b.created_at);
assert.deepEqual((await compactReader.read()).data,[a,b],'Backdated inserts reconcile compact snapshots');
assert.equal(compact.calls.filter(c=>c[0]==='rpc' && c[1].startsWith('get_'))[2][2].p_after_id,null);
const compactMissing = mock([ok([c])],[{data:null,error:{code:'PGRST202'}},ok([a,b]),ok([c])]);
assert.deepEqual((await fetchLiveClassEvents(compactMissing.client,compactOptions)).data,[a,b,c]);
assert.deepEqual(compactMissing.calls.filter(c=>c[0]==='rpc' && c[1].startsWith('get_')).map(c=>c[1]),['get_live_class_compact_event_page_secure','get_live_class_event_page_secure','get_live_class_event_page_secure']);
for(const code of ['42501','57014','42883','PGRST301']) {
 const failure=mock([ok([c])],[ok([a]),{data:null,error:{code}}]);
 const result=await fetchLiveClassEvents(failure.client,compactOptions);
 assert.equal(result.data,null);
 assert.equal(result.error.code,code);
 assert(failure.calls.filter(c=>c[0]==='rpc' && c[1].startsWith('get_')).every(c=>c[1]==='get_live_class_compact_event_page_secure'),'No permission or timeout fallback');
}
const compactEmpty = mock([ok([c]),ok([c])],[ok([])]);
const emptyReader = createLiveClassEventReader(compactEmpty.client,compactOptions);
assert.deepEqual((await emptyReader.read()).data,[]);
assert.deepEqual((await emptyReader.read()).data,[]);
assert.equal(compactEmpty.calls.filter(c=>c[0]==='rpc' && c[1].startsWith('get_')).length,1);
console.log('PASS: compact selection pagination, omitted head, empty selection, late inserts, missing-migration fallback and fail-closed errors.');

for (const compact of [false, true]) {
  let release;
  const delayed = new Promise(resolve => { release = resolve; });
  const rpcResults = [delayed, ok([b,c])];
  const obsolete = mock([ok([c]), ok([c])], rpcResults);
  const staleReader = createLiveClassEventReader(obsolete.client, {...options, compact});
  const work = staleReader.read();
  const rejected = assert.rejects(work, /cancelled|invalidated/);
  await new Promise(resolve => setImmediate(resolve));
  staleReader.invalidate();
  release(ok([a]));
  await rejected;
  const rpcCalls = () => obsolete.calls.filter(call => call[0] === 'rpc' && call[1].startsWith('get_'));
  assert.equal(rpcCalls().length, 1, 'Invalidated snapshot must stop before downloading its next history page');
  rpcResults.splice(0, rpcResults.length, ok([a,b,c]));
  assert.deepEqual((await staleReader.read()).data, [a,b,c], 'Recovery must publish the complete refreshed history');
  assert.equal(rpcCalls()[1][2].p_after_id, null, 'Recovery starts a full snapshot, not an obsolete delta');
  staleReader.dispose();
}
console.log('PASS: invalidation during a history page stops further obsolete downloads for both event endpoints.');

for (const boundary of ['compact-to-standard', 'standard-to-table', 'compact-standard-to-table']) {
  for (const stop of ['invalidate', 'dispose']) {
    let release;
    const delayed = new Promise(resolve => { release = resolve; });
    const missing = { data: null, error: { code: 'PGRST202' } };
    const rpcResults = boundary === 'compact-standard-to-table' ? [missing, delayed] : [delayed];
    // A live fallback would succeed; only cancellation must prevent dispatch.
    rpcResults.push(ok([a,b,c]));
    const m = mock([ok([c]), ok([a,b,c])], rpcResults);
    const r = createLiveClassEventReader(m.client, {...options, compact: boundary !== 'standard-to-table'});
    const work = r.read();
    const rejected = assert.rejects(work, /cancelled|invalidated/);
    await new Promise(resolve => setImmediate(resolve));
    const dispatched = () => m.calls.filter(call => call[0] === 'from' || (call[0] === 'rpc' && call[1].startsWith('get_'))).length;
    const before = dispatched();
    r[stop]();
    release(missing);
    await rejected;
    assert.equal(dispatched(), before, `${boundary}: ${stop} must prevent an obsolete fallback request`);
    r.dispose();
  }
}
console.log('PASS: invalidation and disposal suppress obsolete missing-endpoint fallbacks at every boundary.');
const missingBoth = { data: null, error: { code: 'PGRST202' } };
const activeFallback = mock([ok([c]), ok([a,b,c])], [missingBoth, missingBoth]);
assert.deepEqual((await createLiveClassEventReader(activeFallback.client, compactOptions).read()).data, [a,b,c], 'An active reader still completes the compact-to-standard-to-table rollout fallback');
console.log('PASS: an active reader retains the complete two-stage rollout fallback.');
