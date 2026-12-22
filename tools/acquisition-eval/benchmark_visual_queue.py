"""Replay a FIFO burst through real visual ranking and geometric matching.

Synthetic deterministic embeddings isolate CPU-side retrieval. Four alternating
groups exceed the live 128-face memory cache. No database, torch or scanner.
"""
from argparse import ArgumentParser
import hashlib
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import time
from unittest.mock import patch

import cv2
import numpy as np

from printing_features import prepare, VISUAL_DIRECTORY
from scan_timings import distribution
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'acquisition-runtime'))
import visual


class FrozenEncoder:
    group = 0

    def embed(self, images):
        return np.repeat(np.eye(4, dtype=np.float32)[self.group:self.group+1], len(images), axis=0)


def run(root, jobs, width, repeats):
    rng = np.random.default_rng(1391)
    records, queries = [], []
    encoder = FrozenEncoder()
    matrix = np.repeat(np.eye(4, dtype=np.float32), 40, axis=0)
    for i in range(160):
        pixels = cv2.resize(rng.integers(0, 256, (90, 64, 3), np.uint8), (width, width * 39 // 28))
        data = cv2.imencode('.jpg', pixels)[1].tobytes()
        file = root / f'{i}.jpg'
        file.write_bytes(data)
        records.append(dict(file=file.name, sha256=hashlib.sha256(data).hexdigest(),
                            referenceId=f'{i}:0', cardId=str(i), name='fixture',
                            collectorNumber=str(i), setCode='syn'))
        if i % 40 == 0:
            queries.append(data)
    desc = dict(referenceCount=160, unavailableCount=0, digest='f'*64)
    summary = prepare(root / VISUAL_DIRECTORY, root, records, 128*1024**2, reserve=0, visual=True)
    if summary['built'] != 160:
        raise RuntimeError('Incomplete fixture')
    print(json.dumps(summary), flush=True)
    expected = {}
    with patch.object(visual, 'REFERENCES', root), \
         patch.object(visual, 'runtime', return_value=(encoder, records, matrix)), \
         patch.object(visual, 'geometry', return_value=(None, dict(status='NEEDS_CROP'))):
        for trial in range(repeats):
            for enabled in ([False, True] if trial % 2 == 0 else [True, False]):
                visual.INDEX = (root if enabled else root / 'absent') / 'index.json'
                visual._reference_features.clear()
                start, cpu = time.perf_counter(), time.process_time()
                elapsed, processing = [], []
                for i in range(jobs):
                    encoder.group = i % 4
                    result = visual.recognize(queries[encoder.group], desc)
                    elapsed.append(round((time.perf_counter()-start)*1000))
                    processing.append(result.pop('milliseconds'))
                    if result != expected.setdefault(encoder.group, result):
                        raise AssertionError('Visual ranking or observations changed')
                print(json.dumps(dict(prepared=enabled, trial=trial, jobs=jobs, width=width,
                                      cpuMs=round((time.process_time()-cpu)*1000),
                                      firstMs=elapsed[0], lastMs=elapsed[-1],
                                      processing=distribution(processing), completion=distribution(elapsed))),
                      flush=True)


if __name__ == '__main__':
    parser = ArgumentParser()
    parser.add_argument('--width', type=int, choices=[144, 672], default=144)
    parser.add_argument('--jobs', type=int, choices=range(4, 301), default=100)
    parser.add_argument('--repeats', type=int, choices=range(1, 11), default=3)
    args = parser.parse_args()
    cv2.setNumThreads(1)
    with TemporaryDirectory() as folder:
        run(Path(folder), args.jobs, args.width, args.repeats)
