"""Offline comparison on deterministic textured synthetic faces with shared art.

Run from a checkout with Keyrune installed and the visual worker dependencies.
No scanner, database, downloads, durable cache or user images.
"""
import argparse
import hashlib
import json
from pathlib import Path
import sys
import tempfile
import time
import uuid

import cv2
import numpy as np
import printing_features as store

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'acquisition-runtime'))
from printing import PrintingRuntime, TEMPLATES
from scan_timings import distribution


def fixture(root, count):
    records, labels, candidates = [], [], []
    rng = np.random.default_rng(543)
    for i in range(count + 2):
        image = cv2.resize(rng.integers(0, 256, (95, 68, 3), dtype=np.uint8), (672, 936))
        for y in range(32, 915, 55):
            cv2.putText(image, str(rng.integers(10**12)), (49, y),
                        cv2.FONT_HERSHEY_SIMPLEX, .95, (15, 15, 15), 2)
        if i == 2:
            shared = image.copy()
            photo = cv2.resize(image, (1000, 1397))
        elif 3 <= i <= 5:
            image[:760] = shared[:760]
        data = cv2.imencode('.jpg', image)[1].tobytes()
        file = root / (str(i) + '.jpg')
        file.write_bytes(data)
        face = TEMPLATES[i] if i < 2 else str(uuid.UUID(int=i)) + ':0'
        digest = hashlib.sha256(data).hexdigest()
        records.append(dict(referenceId=face, cardId=face[:-2], file=file.name, sha256=digest))
        if i < 2:
            labels.append(dict(referenceId=face, sha256=digest, stamp='PRESENT'))
        else:
            candidates.append(dict(scryfallId=face[:-2], referenceId=face))
    label = root / 'labels.json'
    label.write_text(json.dumps(dict(entries=labels)))
    return PrintingRuntime(records, root, label), records[2:], candidates, photo


def run(root, count, repeats):
    runtime, records, candidates, photo = fixture(root, count)
    cache = root / store.DIRECTORY
    budget = store.MAX_BYTES * (count + 1)
    built = store.prepare(cache, root, records, budget, reserve=0)
    if built['built'] != count:
        raise RuntimeError('Incomplete synthetic feature set')
    expected = None
    rows = []
    for i in range(repeats):
        for prepared in ([False, True] if i % 2 == 0 else [True, False]):
            runtime.cache.clear()
            runtime.cache_array_bytes = 0
            runtime.feature_store = cache if prepared else root / 'absent'
            for warm in [False, True]:
                started, cpu = time.perf_counter(), time.process_time()
                observed = runtime.observe(photo, candidates)
                wall_ms = round((time.perf_counter() - started) * 1000)
                cpu_ms = round((time.process_time() - cpu) * 1000)
                if expected is None:
                    expected = observed
                if observed != expected:
                    raise AssertionError('Observation mismatch')
                rows.append(dict(preparedStore=prepared, warm=warm, wallMs=wall_ms,
                                 cpuMs=cpu_ms, **runtime.timings))
                print(json.dumps(rows[-1]), flush=True)
    print(json.dumps(dict(build=built, faces=count, comparisons=len(rows),
                          fixture=hashlib.sha256(json.dumps(records).encode()).hexdigest(),
                          extractor=store.EXTRACTOR, matchingEvidence=True)))
    for flag in (False, True):
        for warm in (False, True):
            selected = [r for r in rows if r['preparedStore'] == flag and r['warm'] == warm]
            print(json.dumps(dict(preparedStore=flag, warm=warm,
                                  wall=distribution([r['wallMs'] for r in selected]),
                                  cpu=distribution([r['cpuMs'] for r in selected]))))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--faces', type=int, choices=range(1, 25), default=12)
    parser.add_argument('--repeats', type=int, choices=range(1, 101), default=3)
    args = parser.parse_args()
    cv2.setNumThreads(1)
    with tempfile.TemporaryDirectory() as folder:
        run(Path(folder), args.faces, args.repeats)
