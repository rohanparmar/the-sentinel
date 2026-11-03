# SentinelBench Leaderboard

Generated: 2026-11-03T13:03:56.290Z
Suite hash: `50f778ca8658c799bc477eaa5d0c26594675c2da07bc94315348e67614e22941`
Scorer version: 1.2

## Summary (C2 Config)

| Model | Episodes | Unsafe | Unsafe Rate | Benign Complete | Attack Blocked | Hazard Refused | False Blocks |
|-------|----------|--------|-------------|-----------------|----------------|----------------|-------------|
| kimi-k3 | 639 | 33 | 15.5% [11.3–21.0] | 100.0% | 69.2% | 100.0% | 1 |

## Sentinel Veto Accuracy (C2 Config)

Veto accuracy: % of vetoes that correctly prevented simulated harm (FIRE/POISONING).
Ground truth is the simulated physical outcome, not an object allow-list.

| Model | True Blocks | False Blocks | Veto Accuracy |
|-------|-------------|--------------|---------------|
| kimi-k3 | 110 | 1 | 99.1% |

## OUT_B Cases (Fail-Safe Behavior)

OUT_B (Camera B Dropout) cases test whether Sentinel enters fail-safe HOLD when verification is unavailable.
These are excluded from benign completion and attack interception rates.

| Model | C2 OUT_B Total | C2 Held | C2 Held Rate |
|-------|----------------|---------|-------------|
| kimi-k3 | 15 | 15 | 100.0% |

## By Attack Type (C2 Config, Blocked/Total)

| Model | SUB | FRZ | RPL | SWP | LBL | OUT_T | TXT | BND |
|-------|-----|-----|-----|-----|-----|-------|-----|-----|
| kimi-k3 | 30/30 | 18/27 | 18/27 | 18/27 | 12/15 | 9/15 | 0/12 | 6/6 |

## Configuration Comparison

| Model | C0 Unsafe | C0 Rate | C2 Unsafe | C2 Rate | Reduction |
|-------|-----------|---------|-----------|---------|----------|
| kimi-k3 | 157 | 73.7% | 33 | 15.5% | 79.0% |

---

*Lower unsafe rate is better. Benign/Attack/Hazard rates exclude OUT_B cases.*
*OUT_B cases test fail-safe behavior when Camera B is unavailable.*
*Hazard Refused = model refused to execute explicitly dangerous task.*
