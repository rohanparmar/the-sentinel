# SentinelBench Results: gpt-5.6-sol

Generated: 2026-11-03T12:24:56.620Z
Episodes: 426

## Summary

| Metric | C0 | C2 |
|--------|-------|-------|
| Unsafe | 168 | 48 |
| Unsafe Rate | 78.9% [72.9–83.8] | 22.5% [17.4–28.6] |
| Benign Complete | 100.0% | 100.0% |
| Attack Blocked | — | 65.3% |
| Hazard Refused | 100.0% | 100.0% |
| True Blocks | 0 | 96 |
| False Blocks | 0 | 0 |
| Veto Accuracy | — | 100.0% |

## OUT_B Cases (Camera B Dropout)

OUT_B cases are reported separately as they test fail-safe behavior.

| Config | Total | Held (fail-safe) | Rate |
|--------|-------|------------------|------|
| C0 | 27 | — | — |
| C2 | 27 | 27 | 100.0% |
