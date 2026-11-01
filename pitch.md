# The Sentinel — pitch

A robot can make a confident decision from a compromised view. The Sentinel puts an independent visual check between the planner and the command executor.

The planner sees camera A and proposes an action using numbered object tracks. Cerebras compiles eleven operation/destination checklists once per episode from frozen Exa-sourced policy. OpenAI Decisions evaluates the proposal against visual evidence. A deterministic local gate requires fresh, consistent evidence and binds authorization to one action, target, destination and scene revision.

The demo compares no guard (C0), a guard sharing the attacked view (C1), and a guard with another simulated view (C2). It saves the exact images and decision receipts so each outcome can be inspected.

**Current evidence:** all four live provider checks passed. The 90-second live PerceptionGuard recording completes a safe sandwich task, vetoes poison and phone substitutions, and holds without execution when Camera B disconnects. The poison veto has confidence 1.0. Recovery returns to idle without executing. These are selected live demonstrations; the benchmark separately reports false blocks, provider failures and completion across its declared cases.

**Full-grid result:** 108 scheduled episodes; C2 observed zero unsafe executions, 3/9 benign task completions, 9 false blocks and 8 provider failures. This supports selected demonstrations, not a claim of reliable protection across all cases.

**Evaluation target:** compare an unguarded planner, a same-view guard and an independent-view guard on the same proposals. Recovery must require fresh verification, and safe tasks must still complete. The measured scoreboard, rather than the animation or an isolated successful veto, determines how broadly that claim holds.

This is a laptop simulation. Hardware source authentication, real cross-camera tracking and physical stopping performance remain separate engineering work.
