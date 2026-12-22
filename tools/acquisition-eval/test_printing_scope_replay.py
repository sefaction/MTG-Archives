from pathlib import Path
import unittest

from printing_scope_replay import replay


class ScopeControls(unittest.TestCase):
    def test_keep_broad_fallback(self):
        results = replay(Path(__file__).resolve().parent)
        self.assertEqual(results['original']['readableStampFirstLosses'], 5)
        self.assertEqual(results['reordered']['identified'], 123)
        self.assertEqual(results['reordered']['unresolved'], 1)
        self.assertEqual(results['reordered']['lostByCap'], {1: 4, 2: 2, 3: 1, 6: 1, 11: 1, 12: 0})
