"""Summarize a bounded interval of private worker JSONL without copying identifiers."""
from collections import Counter, defaultdict
import json
import math
import sys

FIELDS = ('admissionMs', 'eligibleWaitMs', 'claimMs', 'handlerMs', 'nativeMs', 'publishMs', 'faces')
STAGES = {'photo-' + stage + '-v1' for stage in
          ('canonical', 'recognition', 'visual-retrieval', 'printing-evidence', 'catalog-reconciliation')}
RESULTS = {'COMPLETE', 'PENDING', 'STALE_LEASE', 'FAILED', 'SUPERSEDED', 'ERROR'}


def distribution(values):
    ordered = sorted(values)
    return {'n': len(ordered), **{f'p{p}': ordered[math.ceil(p * len(ordered) / 100) - 1]
                                 for p in (50, 95) if ordered}}


def report(lines):
    counts = defaultdict(Counter)
    samples = defaultdict(lambda: defaultdict(list))
    for line in lines:
        try:
            row = json.loads(line)
        except ValueError:
            continue
        if isinstance(row, dict) and row.get('event') == 'printing-features':
            for key in ('memoryHits', 'prepared', 'computed', 'loadMs', 'computeMs'):
                value = row.get(key)
                if type(value) is int and 0 <= value <= 10**6:
                    counts['reference-work'][key] += value
            continue
        if not isinstance(row, dict) or row.get('event') != 'recognition-timing':
            continue
        stage, result = row.get('stage'), row.get('result')
        if not isinstance(stage, str) or stage not in STAGES or not isinstance(result, str) or result not in RESULTS:
            continue
        counts[stage][result] += 1
        if row.get('reused'):
            counts[stage]['reuse'] += 1
        if row.get('strategy') in ('EXACT_CANDIDATES', 'FULL_INDEX', 'FALLBACK_FULL_INDEX'):
            counts[stage][row['strategy']] += 1
        if result != 'COMPLETE':
            continue
        for key in FIELDS:
            value = row.get(key)
            if type(value) in (int, float) and 0 <= value <= 10**12 and not (key == 'nativeMs' and row.get('reused')):
                samples[stage][key].append(value)
    features = counts.pop('reference-work', None)
    summary = {s: {'attempts': counts[s], 'completed': {k: distribution(samples[s][k]) for k in FIELDS}}
               for s in counts}
    if features:
        summary['reference-work'] = features
    return summary


if __name__ == '__main__':
    print(json.dumps(report(sys.stdin), indent=2, sort_keys=True))
