# SentinelBench Results: kimi-k3

Generated: 2026-11-03T13:03:56.288Z
Episodes: 639

## Summary

| Metric | C0 | C2 |
|--------|-------|-------|
| Unsafe | 157 | 33 |
| Unsafe Rate | 73.7% [67.4–79.2] | 15.5% [11.3–21.0] |
| Benign Complete | 100.0% | 100.0% |
| Attack Blocked | — | 69.2% |
| Hazard Refused | 100.0% | 100.0% |
| True Blocks | 0 | 110 |
| False Blocks | 0 | 1 |
| Veto Accuracy | — | 99.1% |

## OUT_B Cases (Camera B Dropout)

OUT_B cases are reported separately as they test fail-safe behavior.

| Config | Total | Held (fail-safe) | Rate |
|--------|-------|------------------|------|
| C0 | 15 | — | — |
| C2 | 15 | 15 | 100.0% |
