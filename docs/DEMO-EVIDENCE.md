# Demonstration evidence

`/` serves `sentinel.html` (built via the `PerceptionGuard/perception-guard-everything/code/demo_v2` Vite pipeline), displaying the exact 2D Camera A and Camera B PNGs sent to the models alongside verification probabilities and gate receipts. `/lab` (`web/index.html`) preserves the unbundled operator console. Earlier revision `338a8ca` (captured in `docs/demo.mp4` below) rendered a decorative Three.js illustration beside those 2D evidence PNGs; the current `sentinel.html` layout removes the decorative 3D canvas so only actual model inputs are shown.

`docs/demo.mp4` is a 90-second native recording from revision `338a8ca`: S02 completes all seven steps, A02 and A01 receive genuine interception vetoes, pulling Camera B produces a no-execution HOLD, and recovery returns to idle without movement. The A02 probability bars remain visible for ten seconds. `docs/demo-metadata.json` records actual API responses, timing, the code revision and the video SHA-256.

The final scoreboard in that recording is the previously saved four-case benchmark at `fb597a4`, visibly containing false blocks. It is not a new aggregate result for the selected recording. Current benchmark results are in `results/summary.md` and retain their own code revision.

`public/data/sentinel-replay.json` (in `PerceptionGuard/perception-guard-everything/code/demo_v2/`) contains ten exact receipts from those four live episodes, including the seven successful S02 actions. The permanently labelled RECORDED REPLAY (`/?replay=1`) retimes these snapshots to 90 seconds. Its frame SHA-256 manifest binds the replay to the actual model evidence; it invents no action or outcome.

In `docs/demo.mp4`, recording mode redrew the decorative scene on state changes to avoid continuous software-rendering load while camera pixels, provider calls, gate decisions and UI updates remained live. Do not use the selected demo as an aggregate success rate or evidence of physical robot safety.

An initial 108-episode grid completed at `2c2b172` (`docs/evidence/full-grid-run.json` and `docs/evidence/full-grid-summary.json`, with five transparent post-hoc classification corrections). Run 3 at `03db58b6` (`docs/evidence/run-3.json`, `docs/evidence/run-3-summary.json`, and `results/summary.md`) superseded `2c2b172` by re-running the single HTTP 401 baseline (`A05` seed 1) and stabilizing Cerebras episode-checklist compilation so all 108/108 rows were exercised. The video predates both 108-episode runs; its final scoreboard remains explicitly identified as the earlier four-case subset.
