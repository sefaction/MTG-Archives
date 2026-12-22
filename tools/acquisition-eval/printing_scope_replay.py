"""Negative controls for reducing final comparison scope, never a live policy.

A rank after comparison is privileged information. Even a cap that could use
this later ranking would lose correct candidates. Passing this control cannot
qualify a new rule. The two development reports share samples.
"""
from collections import Counter
import json
from pathlib import Path


def replay(root):
    baseline = json.loads((root / 'scan-batch-printing-results.json').read_text())
    ordered = json.loads((root / 'candidate-ordering-results.json').read_text())
    if (baseline['labelsSha256'] != ordered['provenance']['labels'] or
            baseline['descriptor'] != ordered['provenance']['printingDescriptor'] or
            baseline['split'] != ordered['split'] or baseline['split'] != 'development-only'):
        raise ValueError('Mismatched development evidence')
    left = baseline['results']
    right = ordered['results']
    if (len(left) != len(right) or len(right) != baseline['inputSamples'] or
            any((a['sha256'], a['labelStatus']) != (b['sha256'], b['labelStatus'])
                for a, b in zip(left, right))):
        raise ValueError('Unpaired or missing results')
    result = {}
    for label, rows in [('original', left), ('reordered', right)]:
        known = [r for r in rows if r['labelStatus'] == 'IDENTIFIED']
        ranks = Counter(r['rank'] for r in known)
        if not all(type(rank) is int and 1 <= rank <= 12 for rank in ranks):
            raise ValueError('Unexpected labeled rank')
        result[label] = dict(
            identified=len(known), unresolved=len(rows) - len(known), first=ranks[1],
            lostByCap={cap: sum(n for rank, n in ranks.items() if rank > cap)
                       for cap in (1, 2, 3, 6, 11, 12)},
            # Neither conflicts nor the stamp observation is available before
            # registration. This optimistic policy is a negative control only.
            readableStampFirstLosses=sum(1 for r in known if not r['conflicts'] and
                                         r['observedStamp'] in ('PRESENT', 'ABSENT') and r['rank'] > 1))
    return result


if __name__ == '__main__':
    print(json.dumps(replay(Path(__file__).resolve().parent), indent=2))
