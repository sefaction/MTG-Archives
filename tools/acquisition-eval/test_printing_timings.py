import json
import unittest
from scan_timings import report


class TimingTest(unittest.TestCase):
    def test_attempts_and_unknowns(self):
        stage = 'photo-printing-evidence-v1'
        row = dict(event='recognition-timing', stage=stage, result='COMPLETE', nativeMs=14, secret='private')
        rows = [row, dict(row, reused=True), dict(row, result='PENDING'), dict(row, result='SUPERSEDED')]
        result = report(['not json', '{}'] + list(map(json.dumps, rows)))
        self.assertNotIn('private', json.dumps(result))
        self.assertEqual(result[stage]['attempts'], dict(COMPLETE=2, reuse=1, PENDING=1, SUPERSEDED=1))
        self.assertEqual(result[stage]['completed']['nativeMs'], dict(n=1, p50=14, p95=14))
        self.assertEqual(result[stage]['completed']['claimMs'], dict(n=0))
