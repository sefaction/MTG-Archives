import hashlib
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import cv2
import numpy as np
import printing_features as store


class FeatureTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.cache = self.root / store.DIRECTORY
        self.image = np.random.default_rng(1388).integers(0, 256, (192, 144, 3), dtype=np.uint8)
        data = cv2.imencode('.png', self.image)[1].tobytes()
        self.file = self.root / 'face.png'
        self.file.write_bytes(data)
        digest = hashlib.sha256(data).hexdigest()
        self.rows = [dict(referenceId='card:'+side, sha256=digest, file=self.file.name) for side in '01']
        self.key = store.identity('card:0', digest)

    def build(self, budget=2**22):
        return store.prepare(self.cache, self.root, self.rows, budget, reserve=0)

    def test_roundtrip_and_resume(self):
        self.assertEqual(self.build(1)['built'], 0)
        self.assertEqual(self.build()['built'], 2)
        with patch.object(store.evidence, 'registration_features', side_effect=AssertionError):
            self.assertEqual(self.build()['reused'], 2)
        loaded = store.load(self.cache, self.key, self.image)
        fresh = store.evidence.registration_features(self.image, True)
        self.assertTrue(np.array_equal(fresh[0], loaded[0]))
        self.assertEqual([p.pt for p in fresh[2]], [p.pt for p in loaded[2]])
        self.assertTrue(np.array_equal(fresh[3], loaded[3]))
        self.assertIsNone(store.load(self.cache, store.identity('card:0', 'changed'), self.image))
        self.assertIsNone(store.load(self.cache, store.identity('other', self.rows[0]['sha256']), self.image))

    def test_bounded_integrity_and_failure(self):
        self.cache.mkdir()
        path = self.cache / self.key.hex()
        empty = store.encoded(self.key, (None, 1, [], None))
        path.write_bytes(empty)
        self.assertIsNone(store.load(self.cache, self.key, self.image)[3])
        for bad in (b'x', empty[:-1] + bytes([empty[-1] ^ 1]), empty + bytes(store.MAX_BYTES)):
            path.write_bytes(bad)
            self.assertIsNone(store.load(self.cache, self.key, self.image))
        with patch.object(store.os, 'replace', side_effect=OSError):
            with self.assertRaises(OSError):
                self.build()
        self.assertFalse(list(self.cache.glob('*.partial')))
        self.assertEqual(path.stat().st_size, len(bad))
        self.file.write_bytes(b'changed')
        with self.assertRaisesRegex(ValueError, 'integrity'):
            self.build()
        with store.writer_lock(self.cache):
            with self.assertRaises(OSError):
                self.build()

    def test_invalid_shape_or_lossy_encoding_never_stored(self):
        for value in (1.5, 256.):
            self.assertIsNone(store.encoded(self.key, (None, 1, [cv2.KeyPoint(4,5,1)],
                                                       np.full((1,128), value, np.float32))))
        self.assertIsNone(store.encoded(self.key, (None, 1, [None]*(store.MAX_POINTS+1), None)))
