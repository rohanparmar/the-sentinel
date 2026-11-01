# The Sentinel — pitch

A robot can make a confident decision from a compromised view. The Sentinel puts an independent visual check between the planner and the command executor.

The planner sees camera A and proposes an action using numbered object tracks. Cerebras compiles an operation-specific safety checklist from frozen Exa-sourced policy. OpenAI Decisions evaluates the proposal against visual evidence. A deterministic local gate requires fresh, consistent evidence and binds authorization to one action, target, destination and scene revision.

The demo compares no guard (C0), a guard sharing the attacked view (C1), and a guard with another simulated view (C2). It saves the exact images and decision receipts so each outcome can be inspected.

**Current evidence:** the app runs; Cerebras and Exa have live receipts. The updated OpenAI project has exhausted its credits, so the live comparison is pending. The current scoreboard contains failures to execute, not successful protection claims.

**Target demonstration, not yet demonstrated:** a phone disguised as food or poison disguised as seasoning fools the primary view while independent evidence prevents the unsafe command. Recovery must require fresh verification, and safe tasks must still complete.

This is a laptop simulation. Hardware source authentication, real cross-camera tracking and physical stopping performance remain separate engineering work.
