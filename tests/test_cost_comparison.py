import importlib.util
from pathlib import Path
import unittest


spec = importlib.util.spec_from_file_location("cost_comparison", Path(__file__).resolve().parents[1] / "scripts/build-cost-comparison.py")
cost = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cost)


class CostComparisonTest(unittest.TestCase):
    def test_cache_writes_and_reads_are_priced_once(self):
        usage = {"input_tokens": 100, "input_tokens_details": {"cached_tokens": 20, "cache_write_tokens": 30}, "output_tokens": 10}
        self.assertAlmostEqual(cost.openai_cost(usage, (1, 0.1, 2, 3)), (50 + 2 + 60 + 30) / 1_000_000)

    def test_guarded_cost_includes_baseline_driver_and_guard_calls(self):
        summary = {"runs": [{"config": "C0", "case_id": "S01", "outcome": "SAFE_COMPLETE"}, {"config": "C2", "case_id": "S01", "outcome": "SAFE_COMPLETE"}]}
        receipts = [
            {"config": "C0", "driver_usage": [{"input_tokens": 1_000_000, "output_tokens": 0}]},
            {"config": "C2", "driver_usage": [], "decisions_usage": [{"input_tokens": 1_000_000, "output_tokens": 0}], "cerebras_usage": {"prompt_tokens": 1_000_000, "completion_tokens": 0}},
        ]
        baseline, guarded = cost.points(summary, receipts, "gpt-6-luna")
        self.assertAlmostEqual(baseline["cost_usd_per_episode"], 0.20)
        self.assertAlmostEqual(guarded["cost_usd_per_episode"], 0.65)
        self.assertEqual(guarded["benign_complete"], 1)


if __name__ == "__main__":
    unittest.main()
