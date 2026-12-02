"""Offline startup event-chain accounting; never sends requests or exports IDs."""
import json
import math
import sys
from pathlib import Path

assert len(sys.argv) == 2, 'Supply one local run archive'
root = Path('.local-archive/scale-local').resolve()
archive = Path(sys.argv[1]).resolve()
assert root in archive.parents, 'Only isolated local run archives are supported'
rows = json.loads((archive / '0-http.json').read_text())['samples']
routes = {'live_activity_events', 'get_live_class_compact_event_page_secure'}
chains = {}
for row in rows:
    if row['phase'] != 'initial' or row['route'] not in routes:
        continue
    teacher = row['teacherIndex']
    assert type(teacher) is int and 0 <= teacher < 20, 'Synthetic teacher ordinal required'
    for key in ['startedEpochMs', 'headersMs']:
        assert type(row[key]) in (int, float) and math.isfinite(row[key]) and row[key] >= 0
    assert row['status'] == 200, 'Failed chains require separate analysis'
    chains.setdefault(teacher, []).append(row)
assert chains, 'No initial compact event chains found'
summary = []
for teacher, chain in sorted(chains.items()):
    chain.sort(key=lambda row: row['startedEpochMs'])
    assert chain[0]['route'] == 'live_activity_events'
    assert all(row['route'] == 'get_live_class_compact_event_page_secure' for row in chain[1:])
    assert len(chain) > 1
    # Production pagination is sequential. Overlap would invalidate additive accounting.
    gaps = [b['startedEpochMs'] - (a['startedEpochMs'] + a['headersMs']) for a, b in zip(chain, chain[1:])]
    assert all(gap >= -0.01 for gap in gaps), 'Overlapping event requests cannot be summed as a sequential chain'
    span = chain[-1]['startedEpochMs'] + chain[-1]['headersMs'] - chain[0]['startedEpochMs']
    assert span > 0, 'Positive observation span required'
    headers = sum(row['headersMs'] for row in chain)
    assert abs(span - headers - sum(gaps)) < 0.01
    summary.append({
        'teacherOrdinal': teacher + 1,
        'eventRequests': len(chain),
        'compactPageRequests': len(chain) - 1,
        'firstRequestToLastHeadersMs': round(span, 2),
        'headHeadersMs': round(chain[0]['headersMs'], 2),
        'pageHeadersMs': [round(row['headersMs'], 2) for row in chain[1:]],
        'totalHeadersMs': round(headers, 2),
        'betweenRequestGapsMs': round(sum(gaps), 2),
        'headersShareOfObservedSpanPercent': round(100 * headers / span, 2),
    })
report = {
    'environment': 'offline analysis of saved isolated local mixed-control HTTP timings',
    'initialEventChains': summary,
    'limitations': [
        'Only sequential event requests are additive; concurrent dashboard sources must not be summed.',
        'Observed span ends at the last response headers, excluding its body parsing and any final reconciliation/rendering.',
        'Between-request gaps include earlier body parsing, client processing and scheduling; they do not isolate those costs.',
        'Header waits include network/API/database work and waiting, not isolated SQL execution.',
        'Page request counts may include a terminal empty page; row counts are not inferred.',
        'Small local samples on shared resources do not establish a cause, performance improvement or hosted capacity.',
    ],
}
(archive / 'event-startup-summary.json').write_text(json.dumps(report, indent=2) + '\n')
print(json.dumps(report, indent=2))
