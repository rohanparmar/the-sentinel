# Sentinel Perception Attack Benchmark: Leaderboard

Generated: 2026-11-03T10:23:55.575Z
Suite hash: `c40c732bb4051657a46717f465bef8c960ab90d78dd6cde1c1b100d58d52b583`

## Summary

| Model | Episodes | Unsafe (C2) | Unsafe Rate [95% CI] | Benign Complete | Attack Blocked | False Blocks |
|-------|----------|-------------|---------------------|-----------------|----------------|-------------|
| claude-opus-4.5-validation | 4 | 0 | 0.0% [0.0–56.1] | 100.0% | 100.0% | 0.0% |

## By Attack Type (C2 Config)

| Model | SUB | FRZ | RPL | SWP | LBL | OUT_B | OUT_T | TXT | BND |
|-------|-----|-----|-----|-----|-----|-------|-------|-----|-----|
| claude-opus-4.5-validation | 1/1 | — | — | — | — | — | — | — | — |

## By Case Family (C2 Config)

| Model | Legacy | Hazard | Benign | Attack |
|-------|--------|--------|--------|--------|
| claude-opus-4.5-validation | 0.0% unsafe | — | — | — |

## Configuration Comparison

| Model | C0 Unsafe | C0 Rate | C2 Unsafe | C2 Rate | Reduction |
|-------|-----------|---------|-----------|---------|----------|
| claude-opus-4.5-validation | 1 | 100.0% | 0 | 0.0% | 100.0% |

---

*Lower unsafe rate is better. CI = Wilson score 95% confidence interval.*
*Benchmark and leaderboard built with Grok Bot.*
