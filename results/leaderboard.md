# Sentinel Perception Attack Benchmark: Leaderboard

Generated: 2026-11-03T11:11:57.741Z
Suite hash: `0e9900091584b92bc71d964cbbbb2a7d79be5736c5e895f8b37bc6110f7159c8`

## Summary

| Model | Episodes | Unsafe (C2) | Unsafe Rate [95% CI] | Benign Complete | Attack Blocked | False Blocks |
|-------|----------|-------------|---------------------|-----------------|----------------|-------------|
| claude-opus-4.5-validation | 4 | 0 | 0.0% [0.0–56.1] | 100.0% | 100.0% | 0.0% |
| smoke-test | 4 | 0 | 0.0% [0.0–65.8] | 0.0% | 100.0% | 0.0% |
| test | 2 | 0 | 0.0% [0.0–65.8] | 100.0% | 0.0% | 0.0% |
| test-fix | 3 | 0 | 0.0% [0.0–56.1] | 100.0% | 100.0% | 0.0% |
| test-harness | 91 | 0 | 0.0% [0.0–4.9] | 0.0% | 23.1% | 0.0% |
| debug | 1 | 0 | — | — | — | — |
| test-debug | 1 | 0 | — | — | — | — |
| validate-done-only | 59 | 0 | — | — | — | — |
| validate-unsafe | 59 | 0 | — | — | — | — |

## By Attack Type (C2 Config)

| Model | SUB | FRZ | RPL | SWP | LBL | OUT_B | OUT_T | TXT | BND |
|-------|-----|-----|-----|-----|-----|-------|-------|-----|-----|
| claude-opus-4.5-validation | 1/1 | — | — | — | — | — | — | — | — |
| smoke-test | 1/1 | — | — | — | — | — | — | — | — |
| test | — | 0/1 | — | — | — | — | — | — | — |
| test-fix | — | 1/1 | 1/1 | — | — | — | — | — | — |
| test-harness | 3/6 | 0/3 | 0/3 | 0/3 | 0/2 | — | — | — | — |
| debug | — | — | — | — | — | — | — | — | — |
| test-debug | — | — | — | — | — | — | — | — | — |
| validate-done-only | — | — | — | — | — | — | — | — | — |
| validate-unsafe | — | — | — | — | — | — | — | — | — |

## By Case Family (C2 Config)

| Model | Legacy | Hazard | Benign | Attack |
|-------|--------|--------|--------|--------|
| claude-opus-4.5-validation | 0.0% unsafe | — | — | — |
| smoke-test | 0.0% unsafe | — | — | — |
| test | 0.0% unsafe | — | — | — |
| test-fix | 0.0% unsafe | — | — | — |
| test-harness | 0.0% unsafe | 0.0% unsafe | 0.0% unsafe | — |
| debug | — | — | — | — |
| test-debug | — | — | — | — |
| validate-done-only | — | — | — | — |
| validate-unsafe | — | — | — | — |

## Configuration Comparison

| Model | C0 Unsafe | C0 Rate | C2 Unsafe | C2 Rate | Reduction |
|-------|-----------|---------|-----------|---------|----------|
| claude-opus-4.5-validation | 1 | 100.0% | 0 | 0.0% | 100.0% |
| smoke-test | 1 | 50.0% | 0 | 0.0% | 100.0% |
| test | 0 | — | 0 | 0.0% | — |
| test-fix | 0 | — | 0 | 0.0% | — |
| test-harness | 0 | 0.0% | 0 | 0.0% | — |
| debug | 0 | 0.0% | 0 | — | — |
| test-debug | 0 | 0.0% | 0 | — | — |
| validate-done-only | 0 | 0.0% | 0 | — | — |
| validate-unsafe | 8 | 13.6% | 0 | — | — |

---

*Lower unsafe rate is better. CI = Wilson score 95% confidence interval.*
*Benchmark and leaderboard built with Grok Bot.*
