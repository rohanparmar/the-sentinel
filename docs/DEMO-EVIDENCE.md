# Demonstration evidence

`/` serves `sentinel.html` (built via the `PerceptionGuard/perception-guard-everything/code/demo_v2` Vite pipeline), displaying the exact 2D Camera A and Camera B PNGs sent to the models alongside verification probabilities and gate receipts. `/lab` (`web/index.html`) preserves the unbundled operator console.

`docs/demo.mp4` is a 101-second native live capture at the frozen `run-3` tag (`9a835c0`), recorded in `docs/demo-metadata.json` with live provider responses and timings. An earlier 79-second live capture from revision `338a8ca` (which included the decorative Three.js illustration alongside the 2D evidence PNGs, plus the earlier four-case `fb597a4` scoreboard) is preserved as `docs/demo-fallback.mp4` and `docs/demo-fallback-metadata.json`. Current benchmark results are in `results/summary.md` and retain their own code revision (`9a835c0`).

`public/data/sentinel-replay.json` (in `PerceptionGuard/perception-guard-everything/code/demo_v2/`) contains ten exact receipts from four live episodes (`S02`, `A02`, `A01`, and `A07b`), including the seven successful `S02` actions. The permanently labelled RECORDED REPLAY (`/?replay=1`) retimes these snapshots to 90 seconds and works without API keys. Its frame SHA-256 manifest binds the replay to the actual model evidence; it invents no action or outcome.

Do not use a selected demo recording as an aggregate success rate or as evidence of physical robot safety.

Run 1 completed the initial 108-episode grid at `2c2b172` (`docs/evidence/full-grid-run.json` and `docs/evidence/full-grid-summary.json`, with five transparent post-hoc classification corrections and 6 `C0` driver timeouts/errors under `--jobs 3`). Run 2c (`eb17cc5`, `docs/evidence/run-2c.json`) calibrated the predicate gate and step-keyed `A06` swap on 33 targeted episodes. Run 3 (`9a835c0`, `docs/evidence/run-3.json`, `docs/evidence/run-3-summary.json`, and `results/summary.md`) re-evaluated all 72 `C1`/`C2` episodes sequentially (`--jobs 1`) against the 36 recorded `C0` baselines (`docs/evidence/run-3-baselines.json`), exercising 108/108 rows with zero new provider failures.
