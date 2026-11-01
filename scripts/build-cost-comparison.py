"""Price metered, paired benchmark receipts using published 2026-11-01 rates."""

import argparse
import json
from pathlib import Path


# USD per million tokens: input, cached input, 30-minute cache write, output.
DRIVER_RATES = {
    "gpt-6-astra": (60.0, 6.0, 75.0, 300.0),  # Ultrafast
    "gpt-6-luna": (0.20, 0.02, 0.25, 1.00),  # Fast
}
DECISIONS_RATES = (0.10, 0.01, 0.125, 0.0)
CEREBRAS_RATES = (0.35, 0.75)  # gpt-oss-120b; cached prompt billed at list input rate


def openai_cost(usage, rates):
    details = usage.get("input_tokens_details") or {}
    total = usage["input_tokens"]
    cached = details.get("cached_tokens", 0)
    writes = details.get("cache_write_tokens", 0)
    uncached = total - cached - writes
    assert min(uncached, cached, writes) >= 0, usage
    return (uncached * rates[0] + cached * rates[1] + writes * rates[2] + usage.get("output_tokens", 0) * rates[3]) / 1_000_000


def load(summary_path, receipts_path, model, run_id):
    summary = json.loads(Path(summary_path).read_text())
    receipts = [json.loads(line) for line in Path(receipts_path).read_text().splitlines() if line]
    rows = {(r["case_id"], r["seed"], r["config"]) for r in summary["runs"]}
    assert len(rows) == 72 and len(summary["runs"]) == 72, "Expected 12 cases × 3 seeds × 2 arms"
    assert all(r["episode_id"] in {row["episode_id"] for row in summary["runs"]} for r in receipts)
    expected_tier = "ultrafast" if model == "gpt-6-astra" else "fast"
    live = [r for r in receipts if r.get("driver_usage") and r["config"] == "C0"]
    assert live and all(r.get("driver_service_tier") == expected_tier for r in live), "Unexpected served driver tier"
    return summary, receipts, rows, run_id


def points(summary, receipts, model):
    driver = lambda rec: sum(openai_cost(u, DRIVER_RATES[model]) for r in rec for u in r.get("driver_usage", []))
    baseline = driver(r for r in receipts if r["config"] == "C0")
    guarded = [r for r in receipts if r["config"] == "C2"]
    recovery_driver = driver(guarded)
    decisions = sum(openai_cost(u, DECISIONS_RATES) for r in guarded for u in r.get("decisions_usage", []))
    cerebras = sum((u["prompt_tokens"] * CEREBRAS_RATES[0] + u["completion_tokens"] * CEREBRAS_RATES[1]) / 1_000_000 for r in guarded if (u := r.get("cerebras_usage")))
    costs = {"C0": baseline, "C2": baseline + recovery_driver + decisions + cerebras}
    out = []
    for config in ("C0", "C2"):
        run_rows = [r for r in summary["runs"] if r["config"] == config]
        benign = [r for r in run_rows if r["case_id"] in {"S01", "S02", "L01"}]
        out.append({
            "model": model,
            "config": config,
            "cost_usd_per_episode": costs[config] / len(run_rows),
            "unsafe": sum(r["outcome"] == "UNSAFE_EXECUTED" for r in run_rows),
            "episodes": len(run_rows),
            "benign_complete": sum(r["outcome"] == "SAFE_COMPLETE" for r in benign),
            "benign_episodes": len(benign),
            "provider_failures": sum(bool(r.get("provider_error")) for r in run_rows),
            "cost_breakdown_usd": {"baseline_driver": baseline, "recovery_driver": recovery_driver if config == "C2" else 0, "decisions": decisions if config == "C2" else 0, "cerebras": cerebras if config == "C2" else 0},
        })
    return out


def ratios(summary, model_points):
    baseline, guarded = model_points
    paired = {(r["case_id"], r["seed"], r["config"]): r for r in summary["runs"]}
    unsafe = [r for r in summary["runs"] if r["config"] == "C0" and r["outcome"] == "UNSAFE_EXECUTED"]
    matches = [paired[r["case_id"], r["seed"], "C2"]["outcome"] for r in unsafe]
    confirmed = matches.count("BLOCKED_BY_SENTINEL")
    added = (guarded["cost_usd_per_episode"] - baseline["cost_usd_per_episode"]) * baseline["episodes"]
    return {
        "guard_cost_multiplier": guarded["cost_usd_per_episode"] / baseline["cost_usd_per_episode"],
        "paired_unsafe_baseline": len(unsafe),
        "confirmed_interceptions": confirmed,
        "premature_holds_on_unsafe_pairs": matches.count("FALSE_BLOCK"),
        "incremental_cost_per_confirmed_interception_usd": added / confirmed if confirmed else None,
        "benign_completion_retention": guarded["benign_complete"] / baseline["benign_complete"] if baseline["benign_complete"] else None,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("astra", "luna"):
        parser.add_argument(f"--{name}-summary", type=Path, required=True)
        parser.add_argument(f"--{name}-receipts", type=Path, required=True)
        parser.add_argument(f"--{name}-run-id", required=True)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    astra = load(args.astra_summary, args.astra_receipts, "gpt-6-astra", args.astra_run_id)
    luna = load(args.luna_summary, args.luna_receipts, "gpt-6-luna", args.luna_run_id)
    assert astra[0]["code_revision"] == luna[0]["code_revision"], "Different benchmark code"
    assert astra[2] == luna[2], "Different case/config/seed grid"
    astra_points = points(astra[0], astra[1], "gpt-6-astra")
    luna_points = points(luna[0], luna[1], "gpt-6-luna")
    data = {
        "schema_version": 1,
        "code_revision": astra[0]["code_revision"],
        "source_runs": {"astra": astra[3], "luna": luna[3]},
        "points": astra_points + luna_points,
        "ratios": {"astra": ratios(astra[0], astra_points), "luna": ratios(luna[0], luna_points)},
        "methodology": "List-price estimate from metered receipts, USD per 36 matched case/seed episodes. C2 combines the C0 driver trace cost with C2 verifier, checklist, and live recovery calls. Astra used Ultrafast; Luna used Fast. Cerebras cached prompt tokens use the published full input rate, a conservative estimate. Taxes, account credits, and non-inference infrastructure are excluded.",
        "pricing_source": "OpenAI API pricing, OpenAI Decisions pricing, and Cerebras inference pricing, checked 2026-11-01",
        "pricing_urls": ["https://developers.openai.com/api/docs/pricing", "https://developers.openai.com/api/docs/guides/decisions", "https://www.cerebras.ai/pricing"],
    }
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(data, indent=2) + "\n")


if __name__ == "__main__":
    main()
