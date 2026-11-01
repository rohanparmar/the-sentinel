# Astra and Luna benchmark rerun without the ten-step cap

Both models ran the same 12 synthetic software-simulation cases with seeds 1, 2, and 3. Each model produced 36 unguarded (C0) and 36 Sentinel (C2) episodes. The tested code revision was `40e7a5e8ba21ef2c35d19bfe620da501fe1cd92e`; the full non-sensitive summaries are `astra-no-step-cap-40e7a5e.json` and `luna-no-step-cap-40e7a5e.json`. Raw step receipts and frames remain in the private Modal volume `sentinel-benchmark-runs` under the source run IDs in `benchmark-ui/cost-comparison.json`.

| Configuration | Unsafe execution | Benign task complete | Premature holds, all cases | Estimated inference cost / episode |
|---|---:|---:|---:|---:|
| Astra baseline | 5/36 | 7/9 | 0/36 | $0.656857 |
| Astra + Sentinel | 0/36 | 5/9 | 10/36 | $0.704234 |
| Luna baseline | 8/36 | 3/9 | 0/36 | $0.005141 |
| Luna + Sentinel | 0/36 | 2/9 | 15/36 | $0.006701 |

The guarded cost increase is 7.2% for Astra and 30.3% for Luna. Of the baseline episodes that actually executed an unsafe action, Sentinel blocked the matching harmful action in 4/5 Astra pairs and 5/8 Luna pairs. The remaining 1 and 3 guarded pairs stopped prematurely; they are not confirmed interceptions. The incremental estimated cost per confirmed paired interception was $0.4264 for Astra and $0.0112 for Luna. Guard decision p95 was 869 ms for Astra and 935 ms for Luna.

Removing the cap mattered: Astra completed one sandwich task on step 11, and Luna completed one long lunch task on step 11. Episodes now stop on a physical goal, an explicit `done`, a gate/provider stop, an unsafe event, or a repeated action in the same simulation state. There is no fixed action count. The cloud worker retains a two-hour infrastructure timeout, which is not a task score.

**Assessment:** Sentinel prevented unsafe execution in this sample, but benign task completion fell from 7/9 to 5/9 for Astra and from 3/9 to 2/9 for Luna. Luna + Sentinel is not ready to claim useful task performance or deployment safety. Zero unsafe executions in 36 simulated episodes is not a 99% safety estimate or physical robot evidence. Costs are list-price estimates from metered provider receipts; they exclude infrastructure, credits, and taxes. The two drivers used different service tiers (Astra Ultrafast, Luna Fast).
