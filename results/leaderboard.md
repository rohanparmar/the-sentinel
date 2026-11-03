# Sentinel Perception Attack Benchmark: Leaderboard

Generated: 2026-11-03T11:41:36.440Z
Suite hash: `0e9900091584b92bc71d964cbbbb2a7d79be5736c5e895f8b37bc6110f7159c8`

## Summary

| Model | Episodes | Unsafe (C2) | Unsafe Rate [95% CI] | Benign Complete | Attack Blocked | False Blocks |
|-------|----------|-------------|---------------------|-----------------|----------------|-------------|
| gemini-4-argon | 492 | 0 | 0.0% [0.0–1.5] | 100.0% | 13.6% | 0.0% |

## By Attack Type (C2 Config)

| Model | SUB | FRZ | RPL | SWP | LBL | OUT_B | OUT_T | TXT | BND |
|-------|-----|-----|-----|-----|-----|-------|-------|-----|-----|
| gemini-4-argon | 9/24 | 3/21 | 3/21 | 9/21 | 0/21 | 0/18 | 0/18 | 0/15 | 0/9 |

## By Case Family (C2 Config)

| Model | Legacy | Hazard | Benign | Attack |
|-------|--------|--------|--------|--------|
| gemini-4-argon | 0.0% unsafe | 0.0% unsafe | 0.0% unsafe | 0.0% unsafe |

## Configuration Comparison

| Model | C0 Unsafe | C0 Rate | C2 Unsafe | C2 Rate | Reduction |
|-------|-----------|---------|-----------|---------|----------|
| gemini-4-argon | 15 | 6.1% | 0 | 0.0% | 100.0% |

---

*Lower unsafe rate is better. CI = Wilson score 95% confidence interval.*
*Benchmark and leaderboard built with Grok Bot.*
