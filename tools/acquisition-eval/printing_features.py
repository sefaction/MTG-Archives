"""Optional, local, public-reference SIFT data. Never deserialize Python objects.

The fixed format is [32-byte identity][32-byte checksum][N float32 xy pairs]
[N rows of 128 bytes]. Only .pt and descriptor order are used by register().
The caller still verifies and decodes each reference before consulting this store.
"""
import hashlib
import io
import json
import os
from pathlib import Path
import shutil
import tempfile
import time

import cv2
import numpy as np
from PIL import Image, ImageOps, __version__ as pillow_version

from catalog_references import MAX_IMAGE_BYTES, sha256, writer_lock
import printing_evidence as evidence

DIRECTORY = 'printing-sift-v1'
VISUAL_DIRECTORY = 'visual-sift-v1'
# SIFT may exceed nfeatures on ties. Unrepresentable entries use normal inference.
MAX_POINTS = 4096
MAX_BYTES = 64 + MAX_POINTS * 136
EXTRACTOR = hashlib.sha256(json.dumps([
    DIRECTORY, sha256(Path(__file__)), sha256(Path(evidence.__file__)),
    cv2.__version__, cv2.getBuildInformation(), cv2.getCPUFeaturesLine(),
    np.__version__, pillow_version, evidence.SIZE
]).encode()).hexdigest()


def identity(face, digest):
    return hashlib.sha256(json.dumps([EXTRACTOR, face, digest]).encode()).digest()


VISUAL_VERSION = sha256(Path(__file__).with_name('visual_compare.py')).encode()


def visual_identity(face, digest):
    # Visual search uses the original aspect ratio and 1,000 features.
    return hashlib.sha256(identity(face, digest) + VISUAL_VERSION).digest()


def encoded(key, features):
    _, _, points, descriptors = features
    if len(points) > MAX_POINTS:
        return None
    payload = b''
    if len(points):
        xy = (np.asarray(points, dtype='<f4') if isinstance(points, np.ndarray) else
              np.array([point.pt for point in points], dtype='<f4'))
        if xy.shape != (len(points), 2):
            return None
        if descriptors is None or descriptors.shape != (len(points), 128):
            return None
        compact = descriptors.astype(np.uint8)
        if not np.array_equal(compact, descriptors):
            return None
        payload = xy.tobytes() + compact.tobytes()
    return key + hashlib.sha256(key + payload).digest() + payload


def read_entry(root, key, bounds=evidence.SIZE):
    path = root / key.hex()
    if root.is_symlink() or path.is_symlink() or not path.is_file():
        return None
    with path.open('rb') as stream:
        raw = stream.read(MAX_BYTES + 1)
    if not 64 <= len(raw) <= MAX_BYTES or (len(raw) - 64) % 136 or raw[:32] != key:
        return None
    if hashlib.sha256(key + raw[64:]).digest() != raw[32:64]:
        return None
    count = (len(raw) - 64) // 136
    xy = np.frombuffer(raw, '<f4', 2 * count, 64).reshape(count, 2)
    if not np.isfinite(xy).all() or np.any(xy < 0) or np.any(xy >= bounds):
        return None
    return xy, np.frombuffer(raw, np.uint8, count * 128, 64 + count * 8).reshape(count, 128)


def load(root, key, image):
    try:
        entry = read_entry(root, key)
        if entry is None:
            return None
        xy, descriptors = entry
        points = tuple(cv2.KeyPoint(float(x), float(y), 1) for x, y in xy)
        return (cv2.resize(image, evidence.SIZE), 1., points,
                descriptors.astype(np.float32) if points else None)
    except (OSError, ValueError, cv2.error):
        return None


def visual_features(root, row, image, extract):
    try:
        key = visual_identity(row['referenceId'], row['sha256'])
        entry = read_entry(root, key, (1400, 1400))
        if entry is not None:
            xy, descriptors = entry
            if len(xy):
                return xy.copy(), descriptors.astype(np.float32)
            return np.empty(0, dtype=np.float32), None
    except (OSError, ValueError):
        pass
    return extract(image, 1000)


def decode(data):
    with Image.open(io.BytesIO(data)) as source:
        if source.width * source.height > 36_000_000:
            raise ValueError('Reference image exceeds bound')
        return cv2.cvtColor(np.asarray(ImageOps.exif_transpose(source).convert('RGB')), cv2.COLOR_RGB2BGR)


def prepare(root, references, records, budget, reserve=1024**3, *, visual=False):
    """Serialized, resumable, atomic per face. No live index writes or eviction."""
    started = time.monotonic()
    root.mkdir(exist_ok=True)
    if root.is_symlink() or (root / 'writer.lock').is_symlink():
        raise ValueError('Invalid feature directory')
    references = references.resolve()
    built = reused = skipped = 0
    with writer_lock(root):
        # Only this writer's unpublished scratch files can be retired.
        for file in root.glob('sift-*.partial'):
            if file.is_file() and not file.is_symlink():
                file.unlink()
        used = sum(file.stat().st_size for file in root.iterdir() if not file.is_symlink())
        for row in records:
            key = (visual_identity if visual else identity)(row['referenceId'], row['sha256'])
            if read_entry(root, key, (1400, 1400) if visual else evidence.SIZE) is not None:
                reused += 1
                continue
            if used + MAX_BYTES > budget or shutil.disk_usage(root).free < reserve + MAX_BYTES:
                break
            path = (references / row['file']).resolve()
            if not path.is_relative_to(references):
                raise ValueError('Invalid reference path')
            with path.open('rb') as stream:
                data = stream.read(MAX_IMAGE_BYTES + 1)
            if len(data) > MAX_IMAGE_BYTES or hashlib.sha256(data).hexdigest() != row['sha256']:
                raise ValueError('Reference integrity changed')
            if visual:
                from visual_compare import features
                blob = encoded(key, (None, None, *features(decode(data), 1000)))
            else:
                blob = encoded(key, evidence.registration_features(decode(data), True))
            if blob is None:
                skipped += 1
                continue
            fd, temp = tempfile.mkstemp(prefix='sift-', suffix='.partial', dir=root)
            try:
                with os.fdopen(fd, 'wb') as stream:
                    stream.write(blob)
                    stream.flush()
                    os.fsync(stream.fileno())
                Path(temp).chmod(0o644)
                os.replace(temp, root / key.hex())
            finally:
                Path(temp).unlink(missing_ok=True)
            used += len(blob)
            built += 1
    return dict(event='visual-features' if visual else 'printing-features', built=built, reused=reused, skipped=skipped,
                remaining=len(records)-built-reused-skipped, accountedBytes=used,
                seconds=round(time.monotonic() - started, 3))


def prepare_published(index, references, budget, *, visual=False):
    with writer_lock(index):
        manifest = json.loads((index / 'index.json').read_text())
        entry = manifest['files']['references.json']
        file = (index / entry['path']).resolve()
        if not file.is_relative_to(index.resolve()) or sha256(file) != entry['sha256']:
            raise ValueError('Reference manifest integrity changed')
        records = json.loads(file.read_text(encoding='utf8'))
        if len(records) != manifest['referenceCount'] or not manifest.get('downloadComplete'):
            raise ValueError('Incomplete public catalog')
        return prepare(index / (VISUAL_DIRECTORY if visual else DIRECTORY), references, records, budget, visual=visual)
