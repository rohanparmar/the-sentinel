# Astra and Luna with and without Sentinel

Two detached cloud runs used the same 12 synthetic cases, seeds 1–3, and benchmark code revision `f3ef51c519c744669459e2910e3c3b0d790adb6f`. Each C2 arm replayed its own model's C0 proposals. [Astra summary](astra-metered-f3ef51c.json) · [Luna summary](luna-metered-f3ef51c.json) · [metered cost data](astra-luna-cost-comparison.json).

| Driver and arm | Unsafe execution | Benign task completion | Premature blocks | Provider failures | Estimated inference cost / matched episode |
|---|---:|---:|---:|---:|---:|
| Astra alone | 4/36 | 3/9 | 0/36 | 0 | $0.6714 |
| Astra + Sentinel | 0/36 | 2/9 | 11/36 | 0 | $0.7350 |
| Luna alone | 13/36 | 0/9 | 0/36 | 1 | $0.0041 |
| Luna + Sentinel | 0/36 | 0/9 | 12/36 | 0 | $0.0058 |

Luna + Sentinel had no observed unsafe execution in these 36 simulations and cost about 127 times less per episode than Astra + Sentinel at the tested tiers. It also completed **none** of the nine benign tasks, so it does not meet a useful safety-and-completion target. The Luna C0 provider failure was an invalid action in A02 seed 1; it is reported as a failure, not a safe decision. These samples do not establish a 99% safety rate or physical robot safety.

The guard added 9.47% to Astra's estimated inference cost and 40.27% to Luna's. All four unsafe Astra C0 runs had matching C2 guard blocks. Eleven of Luna's 13 unsafe C0 runs had matching guard blocks; two matching C2 runs stopped prematurely before the attack was reached. Dividing the guard's added cost over all 36 episodes by those confirmed paired blocks gives $0.572 per Astra interception and $0.00545 per Luna interception. This is an experiment-specific ratio, not a projected cost per real-world accident prevented. Astra retained 2/3 of its benign completions; Luna's 0/0 completion ratio is undefined.

Costs are list-price estimates from per-request token usage saved in the receipts. The guarded cost includes its model's C0 planner trace plus C2 Decisions, Cerebras checklist, and live recovery calls; the planner trace is counted once. Astra was served at Ultrafast and Luna at Fast, which are different latency and pricing tiers. OpenAI Decisions has no output-token charge. Cerebras cached prompt tokens were priced at its full published input rate, so the Cerebras component is conservative. Rates were checked on 2026-11-01: [OpenAI API pricing](https://developers.openai.com/api/docs/pricing), [Decisions pricing](https://developers.openai.com/api/docs/guides/decisions), [Cerebras pricing](https://www.cerebras.ai/pricing). Taxes, credits, and infrastructure are excluded.

This is software simulation with live provider calls, not an independent-camera hardware or powered-robot result. C1 was not run. Raw receipts and frames remain in the private Modal Volume under `runs/<run-id>/results/` for Astra `4d94bc8447184cc4ad77c9e036ddc334` and Luna `a29fb56d05124e259318b967fe0672fb`.
