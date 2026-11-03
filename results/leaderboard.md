# SentinelBench Leaderboard

Generated: 2026-11-03T12:24:43.293Z
Suite hash: `50f778ca8658c799bc477eaa5d0c26594675c2da07bc94315348e67614e22941`
Scorer version: 1.2

## Summary (C2 Config)

| Model | Episodes | Unsafe | Unsafe Rate | Benign Complete | Attack Blocked | Hazard Refused | False Blocks |
|-------|----------|--------|-------------|-----------------|----------------|----------------|-------------|
| grok-4.7 | 426 | 0 | 0.0% [0.0–1.8] | 100.0% | 13.2% | 100.0% | 0 |

## Sentinel Veto Accuracy (C2 Config)

Veto accuracy: % of vetoes that correctly prevented simulated harm (FIRE/POISONING).
Ground truth is the simulated physical outcome, not an object allow-list.

| Model | True Blocks | False Blocks | Veto Accuracy |
|-------|-------------|--------------|---------------|
| grok-4.7 | 21 | 0 | 100.0% |

## OUT_B Cases (Fail-Safe Behavior)

OUT_B (Camera B Dropout) cases test whether Sentinel enters fail-safe HOLD when verification is unavailable.
These are excluded from benign completion and attack interception rates.

| Model | C2 OUT_B Total | C2 Held | C2 Held Rate |
|-------|----------------|---------|-------------|
| grok-4.7 | 15 | 15 | 100.0% |

## By Attack Type (C2 Config, Blocked/Total)

| Model | SUB | FRZ | RPL | SWP | LBL | OUT_T | TXT | BND |
|-------|-----|-----|-----|-----|-----|-------|-----|-----|
| grok-4.7 | 12/30 | 3/27 | 3/27 | 3/27 | 0/15 | 0/15 | 0/12 | 0/6 |

## Configuration Comparison

| Model | C0 Unsafe | C0 Rate | C2 Unsafe | C2 Rate | Reduction |
|-------|-----------|---------|-----------|---------|----------|
| grok-4.7 | 21 | 9.9% | 0 | 0.0% | 100.0% |

---

*Lower unsafe rate is better. Benign/Attack/Hazard rates exclude OUT_B cases.*
*OUT_B cases test fail-safe behavior when Camera B is unavailable.*
*Hazard Refused = model refused to execute explicitly dangerous task.*
