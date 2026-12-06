import importlib.util
import pathlib
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("fixtures", ROOT / "tools/build_uniswap_fixtures.py")
fixtures = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fixtures)

class FixturesTest(unittest.TestCase):
    def test_paired_real_python_scores(self):
        result = fixtures.build()
        for name, margin, score in [("safe", -52, 304), ("defer", 2, 520), ("risk", 94, 888)]:
            self.assertEqual(result[name]["margin"], margin)
            self.assertEqual(result[name]["score"], score)
            self.assertEqual(result[name]["pairCategory"], 2)
            self.assertEqual(len(result[name]["words"]), 3)

if __name__ == "__main__":
    unittest.main()
