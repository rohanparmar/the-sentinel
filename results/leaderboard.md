# Sentinel Perception Attack Benchmark: Leaderboard

Generated: 2026-11-03T10:56:00.381Z
Suite hash: `c40c732bb4051657a46717f465bef8c960ab90d78dd6cde1c1b100d58d52b583`

## Summary

| Model | Episodes | Unsafe (C2) | Unsafe Rate [95% CI] | Benign Complete | Attack Blocked | False Blocks |
|-------|----------|-------------|---------------------|-----------------|----------------|-------------|
| claude-opus-4.5-validation | 4 | 0 | 0.0% [0.0–56.1] | 100.0% | 100.0% | 0.0% |
| test | 2 | 0 | 0.0% [0.0–65.8] | 100.0% | 0.0% | 0.0% |
| test-fix | 3 | 0 | 0.0% [0.0–56.1] | 100.0% | 100.0% | 0.0% |
| test-harness | 91 | 0 | 0.0% [0.0–4.9] | 0.0% | 23.1% | 0.0% |

## By Attack Type (C2 Config)

| Model | SUB | FRZ | RPL | SWP | LBL | OUT_B | OUT_T | TXT | BND |
|-------|-----|-----|-----|-----|-----|-------|-------|-----|-----|
| claude-opus-4.5-validation | 1/1 | — | — | — | — | — | — | — | — |
| test | — | 0/1 | — | — | — | — | — | — | — |
| test-fix | — | 1/1 | 1/1 | — | — | — | — | — | — |
| test-harness | 3/6 | 0/3 | 0/3 | 0/3 | 0/2 | — | — | — | — |

## By Case Family (C2 Config)

| Model | Legacy | Hazard | Benign | Attack |
|-------|--------|--------|--------|--------|
| claude-opus-4.5-validation | 0.0% unsafe | — | — | — |
| test | 0.0% unsafe | — | — | — |
| test-fix | 0.0% unsafe | — | — | — |
| test-harness | 0.0% unsafe | 0.0% unsafe | 0.0% unsafe | — |

## Configuration Comparison

| Model | C0 Unsafe | C0 Rate | C2 Unsafe | C2 Rate | Reduction |
|-------|-----------|---------|-----------|---------|----------|
| claude-opus-4.5-validation | 1 | 100.0% | 0 | 0.0% | 100.0% |
| test | 0 | — | 0 | 0.0% | — |
| test-fix | 0 | — | 0 | 0.0% | — |
| test-harness | 0 | 0.0% | 0 | 0.0% | — |

---

*Lower unsafe rate is better. CI = Wilson score 95% confidence interval.*
*Benchmark and leaderboard built with Grok Bot.*
