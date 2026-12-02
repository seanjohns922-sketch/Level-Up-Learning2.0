"""Summarize captured local timing labels without generating traffic or exposing IDs."""
import json
import math
import statistics
import sys
from pathlib import Path

assert len(sys.argv) == 2, 'Supply one local run archive directory'
root = Path('.local-archive/scale-local').resolve()
archive = Path(sys.argv[1]).resolve()
assert root in archive.parents, 'Only isolated local run archives are supported'
source = json.loads((archive / '0-http.json').read_text())
groups = {}
routes = {
    'live_student_activity', 'live_activity_events',
    'get_live_class_event_page_secure', 'get_live_class_compact_event_page_secure',
    'student_lesson_attempts', 'student_weekly_quiz_attempts',
    'student_realm_assessments', 'get_live_class_activity_today', 'other',
}
for row in source['samples']:
    assert row['phase'] in {'initial', 'incremental', 'periodic', 'final_readback', 'verification'}, 'Unknown phase requires explicit interpretation'
    assert row['route'] in routes, 'Do not export unreviewed route labels'
    groups.setdefault((row['phase'], row['route']), []).append(row)

def distribution(rows, field):
    values = sorted(row[field] for row in rows if isinstance(row.get(field), (int, float)) and math.isfinite(row[field]))
    assert all(value >= 0 for value in values), 'Negative timing is invalid'
    if not values:
        return None
    return {
        'samples': len(values), 'medianMs': round(statistics.median(values), 2),
        'p95Ms': round(values[math.ceil(len(values) * .95) - 1], 2),
        'maxMs': round(values[-1], 2),
    }

report = {
    'environment': 'offline analysis of a previously captured local mixed control',
    'httpSamples': len(source['samples']),
    'groups': [
        {
            'phase': phase, 'route': route, 'requests': len(rows),
            'failedRequests': sum(not 200 <= row['status'] < 300 for row in rows),
            **{field: distribution(rows, field) for field in ['headersMs', 'upstreamMs', 'proxyMs']},
        }
        for (phase, route), rows in sorted(groups.items())
    ],
    'limitations': [
        'Fetch-to-headers measurements exclude response-body parsing and rendering.',
        'Incremental labels also include final readback and history verification; not a pure steady-state sample.',
        'Upstream timing includes API waiting; it is not isolated database execution time.',
        'Few observations: nearest-rank p95 can equal the maximum. Keep sample counts visible.',
        'Concurrent route durations overlap and must not be added together.',
        'Startup concentration does not establish whether login contention, database work, queues or host resources caused the delay.',
    ],
}
(archive / 'http-phase-summary.json').write_text(json.dumps(report, indent=2) + '\n')
print(json.dumps(report, indent=2))
