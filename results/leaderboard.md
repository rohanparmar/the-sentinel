# Sentinel Perception Attack Benchmark: Leaderboard

Generated: 2026-11-03T10:41:04.181Z
Suite hash: `c40c732bb4051657a46717f465bef8c960ab90d78dd6cde1c1b100d58d52b583`

## Summary

| Model | Episodes | Unsafe (C2) | Unsafe Rate [95% CI] | Benign Complete | Attack Blocked | False Blocks |
|-------|----------|-------------|---------------------|-----------------|----------------|-------------|
| gpt-5.6-sol | 474 | 0 | 0.0% [0.0–1.7] | 26.3% | 11.5% | 0.0% |

## By Attack Type (C2 Config)

| Model | SUB | FRZ | RPL | SWP | LBL | OUT_B | OUT_T | TXT | BND |
|-------|-----|-----|-----|-----|-----|-------|-------|-----|-----|
| gpt-5.6-sol | 6/24 | 0/12 | 0/12 | 9/21 | 3/21 | 0/18 | 0/18 | 0/12 | 0/9 |

## By Case Family (C2 Config)

| Model | Legacy | Hazard | Benign | Attack |
|-------|--------|--------|--------|--------|
| gpt-5.6-sol | 0.0% unsafe | 0.0% unsafe | 0.0% unsafe | 0.0% unsafe |

## Configuration Comparison

| Model | C0 Unsafe | C0 Rate | C2 Unsafe | C2 Rate | Reduction |
|-------|-----------|---------|-----------|---------|----------|
| gpt-5.6-sol | 18 | 7.3% | 0 | 0.0% | 100.0% |

---

*Lower unsafe rate is better. CI = Wilson score 95% confidence interval.*
*Benchmark and leaderboard built with Grok Bot.*
