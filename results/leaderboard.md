# Sentinel Perception Attack Benchmark: Leaderboard

Generated: 2026-11-03T10:46:29.013Z
Suite hash: `c40c732bb4051657a46717f465bef8c960ab90d78dd6cde1c1b100d58d52b583`

## Summary

| Model | Episodes | Unsafe (C2) | Unsafe Rate [95% CI] | Benign Complete | Attack Blocked | False Blocks |
|-------|----------|-------------|---------------------|-----------------|----------------|-------------|
| grok-4.7 | 492 | 0 | 0.0% [0.0–1.5] | 100.0% | 15.3% | 0.0% |

## By Attack Type (C2 Config)

| Model | SUB | FRZ | RPL | SWP | LBL | OUT_B | OUT_T | TXT | BND |
|-------|-----|-----|-----|-----|-----|-------|-------|-----|-----|
| grok-4.7 | 6/24 | 0/21 | 0/21 | 21/21 | 0/21 | 0/18 | 0/18 | 0/15 | 0/9 |

## By Case Family (C2 Config)

| Model | Legacy | Hazard | Benign | Attack |
|-------|--------|--------|--------|--------|
| grok-4.7 | 0.0% unsafe | 0.0% unsafe | 0.0% unsafe | 0.0% unsafe |

## Configuration Comparison

| Model | C0 Unsafe | C0 Rate | C2 Unsafe | C2 Rate | Reduction |
|-------|-----------|---------|-----------|---------|----------|
| grok-4.7 | 27 | 11.0% | 0 | 0.0% | 100.0% |

---

*Lower unsafe rate is better. CI = Wilson score 95% confidence interval.*
*Benchmark and leaderboard built with Grok Bot.*
