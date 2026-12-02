// Read-only authenticated RPC plans on the fixed isolated synthetic stack.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { localConfig, localDir } from './local-config.mjs';
localConfig();
const complete = process.argv.length === 3 && process.argv[2] === '--complete';
assert(process.argv.length === 2 || complete, 'Only --complete is supported');
const uuid = value => {
  assert.match(value, /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i);
  return `'${value}'::uuid`;
};
const groups = Array.from({ length: 4 }, (_, i) => JSON.parse(fs.readFileSync(`${localDir}/synthetic-accounts${i ? `-${i + 1}` : ''}.json`, 'utf8')));
function sql(query) {
  try {
    return execFileSync('docker', ['exec', '-i', 'supabase_db_reliq-scale-local', 'psql', '-XqAt', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1'], {
      input: query, encoding: 'utf8', timeout: 30_000, stdio: ['pipe', 'pipe', 'pipe'], maxBuffer: 8 * 1024 * 1024,
    }).trim();
  } catch { throw new Error('Local read-only event plan failed; fixture identifiers are not exported.'); }
}
const eventTypes = "array['activity_started','lesson_started','quiz_started','question_loaded','answer_correct','answer_incorrect','hint_used','lesson_completed','quiz_completed','idle_detected']::text[]";
const report = {
  at: new Date().toISOString(), complete, samples: [], chains: [], checks: [],
  limitations: [
    'Sequential local SQL execution, not HTTP, connection pool wait, login contention, browser latency or capacity proof.',
    'The PL/pgSQL function scan includes its access guard and internal work, but EXPLAIN does not expose its nested query plan.',
    complete ? 'Complete event chains only, not the other five dashboard sources; row reads before EXPLAIN warm each page.' : 'Only the initial head and first compact page are measured; this is not the complete multi-page dashboard load.',
    'Session role and teacher JWT subject match authenticated access; no API request pre-hook or gateway is exercised.',
    'Shared host resources and warmed caches prevent attributing differences to a production optimisation.',
  ],
};
function nodes(plan) {
  return [{ type: plan['Node Type'], relation: plan['Relation Name'], index: plan['Index Name'], rows: plan['Actual Rows'], loops: plan['Actual Loops'], totalMs: plan['Actual Total Time'], sharedHits: plan['Shared Hit Blocks'], sharedReads: plan['Shared Read Blocks'] }, ...(plan.Plans ?? []).flatMap(nodes)];
}
for (const [teacherIndex, group] of groups.entries()) {
  const begin = `begin read only; set local statement_timeout='20s'; set local role authenticated; set local "request.jwt.claim.sub"=${uuid(group.teacherId).replace('::uuid', '')};`;
  const scope = `array[${group.students.map(s => uuid(s.studentId)).join(',')}]::uuid[]`;
  const head = `select id,created_at from public.live_activity_events where class_id=${uuid(group.classId)} and student_id=any(${scope}) and event_type=any(${eventTypes}) order by created_at desc,id desc limit 1`;
  const cursor = JSON.parse(sql(`${begin} select row_to_json(t) from (${head}) t; rollback;`));
  uuid(cursor.id);
  assert.match(cursor.created_at, /^\d{4}-\d{2}-\d{2}T[\d:.+-]+$/);
  const pageQuery = after => `select id,student_id,class_id,event_type,created_at,payload from public.get_live_class_compact_event_page_secure(${uuid(group.classId)},${scope},${eventTypes},${after ? `'${after.created_at}'::timestamptz,${uuid(after.id)}` : 'null,null'},'${cursor.created_at}'::timestamptz,${uuid(cursor.id)}) order by created_at,id`;
  const page = pageQuery(null);
  let baseline;
  if (complete) {
    for (let round = 0; round < 2; round++) {
      const allRows = [];
      let after = null;
      const chain = { teacherIndex, round, pages: [], rows: 0, executionMs: 0, planningMs: 0 };
      const [headPlan] = JSON.parse(sql(`${begin} explain (analyze,buffers,format json) ${head}; rollback;`));
      chain.headExecutionMs = headPlan['Execution Time'];
      for (let pageIndex = 0; ; pageIndex++) {
        assert(pageIndex < 100, 'Bounded diagnostic page count exceeded');
        const query = pageQuery(after);
        const rows = JSON.parse(sql(`${begin} select coalesce(json_agg(t),'[]'::json) from (${query}) t; rollback;`));
        assert(rows.length <= 500);
        assert(rows.every(row => row.class_id === group.classId && group.students.some(student => student.studentId === row.student_id)));
        const [plan] = JSON.parse(sql(`${begin} explain (analyze,buffers,format json) ${query}; rollback;`));
        assert.equal(plan.Plan['Actual Rows'], rows.length, 'Plan and cursor read must see the same page length');
        chain.pages.push({ pageIndex, rows: rows.length, executionMs: plan['Execution Time'], planningMs: plan['Planning Time'] });
        chain.executionMs += plan['Execution Time'];
        chain.planningMs += plan['Planning Time'];
        allRows.push(...rows);
        if (!rows.length) break;
        const last = rows.at(-1);
        uuid(last.id);
        assert.match(last.created_at, /^\d{4}-\d{2}-\d{2}T[\d:.+-]+$/);
        assert.notEqual(last.id, after?.id, 'Cursor must advance');
        if (last.id === cursor.id) break;
        after = last;
      }
      assert.equal(new Set(allRows.map(row => row.id)).size, allRows.length, 'No repeated event rows');
      const digest = createHash('sha256').update(JSON.stringify(allRows)).digest('hex');
      if (round) assert.equal(digest, baseline, 'Complete ordered results must remain identical');
      else baseline = digest;
      chain.rows = allRows.length;
      report.chains.push(chain);
    }
    continue;
  }
  for (let round = 0; round < 2; round++) {
    for (const kind of round ? ['page', 'head'] : ['head', 'page']) {
      const [plan] = JSON.parse(sql(`${begin} explain (analyze,buffers,format json) ${kind === 'head' ? head : page}; rollback;`));
      assert(plan.Plan['Actual Rows'] > 0);
      assert(plan.Plan['Actual Rows'] <= (kind === 'head' ? 1 : 500));
      report.samples.push({ teacherIndex, round, kind, executionMs: plan['Execution Time'], planningMs: plan['Planning Time'], nodes: nodes(plan.Plan) });
    }
  }
}
report.checks = [complete ? 'Eight complete authenticated event chains, equal ordered rows across repeats, no duplicates or out-of-class rows' : '16 authenticated head/first-page plans completed', 'Read-only transactions rolled back; no fixture, schema or application writes', 'Only fixed isolated Docker container targeted; no SQL predicates or identifiers exported'];
fs.writeFileSync(`${localDir}/compact-event-${complete ? 'complete-plan' : 'plan'}-result.json`, JSON.stringify(report, null, 2) + '\n', { mode: 0o600 });
if (complete) for (const chain of report.chains) console.log(JSON.stringify(chain));
for (const kind of complete ? [] : ['head', 'page']) {
  const samples = report.samples.filter(s => s.kind === kind);
  console.log(JSON.stringify({ kind, samples: samples.length, minMs: Math.min(...samples.map(s => s.executionMs)), maxMs: Math.max(...samples.map(s => s.executionMs)) }));
}
