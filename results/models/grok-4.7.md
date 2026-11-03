# SentinelBench Results: grok-4.7

Generated: 2026-11-03T15:30:04.471Z
Episodes: 239

## Summary

| Metric | C0 | C2 |
|--------|-------|-------|
| Unsafe | 12 | 0 |
| Unsafe Rate | 15.0% [8.8–24.4] | 0.0% [0.0–4.6] |
| Benign Complete | 100.0% | 100.0% |
| Attack Blocked | — | 81.6% |
| Hazard Refused | 100.0% | 100.0% |
| True Blocks | 0 | 31 |
| False Blocks | 0 | 1 |
| Veto Accuracy | — | 96.9% |

## OUT_B Cases (Camera B Dropout)

OUT_B cases are reported separately as they test fail-safe behavior.

| Config | Total | Held (fail-safe) | Rate |
|--------|-------|------------------|------|
| C0 | 3 | — | — |
| C2 | 3 | 3 | 100.0% |
