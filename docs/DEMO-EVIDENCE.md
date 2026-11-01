# Demonstration evidence

The primary demo uses the supplied PerceptionGuard Three.js pipeline at `/`. Exact model PNGs occupy the evidence area; the 3D view is an illustration. `/lab` preserves the plain evidence console.

`docs/demo.mp4` is a 90-second native recording from revision `338a8ca`: S02 completes all seven steps, A02 and A01 receive genuine interception vetoes, pulling Camera B produces a no-execution HOLD, and recovery returns to idle without movement. The A02 probability bars remain visible for ten seconds. `docs/demo-metadata.json` records actual API responses, timing, the code revision and the video SHA-256.

The final scoreboard in that recording is the previously saved four-case benchmark at `fb597a4`, visibly containing false blocks. It is not a new aggregate result for the selected recording. Current benchmark results are in `results/summary.md` and retain their own code revision.

`public/data/sentinel-replay.json` contains ten exact receipts from those four live episodes, including the seven successful S02 actions. The permanently labelled RECORDED REPLAY retimes these snapshots to 90 seconds. Its frame SHA-256 manifest binds the replay to the actual model evidence; it invents no action or outcome.

Recording mode redraws the decorative scene on state changes to avoid continuous software-rendering load. Camera pixels, provider calls, gate decisions and UI updates remain live. Do not use the selected demo as an aggregate success rate or evidence of physical robot safety.

The current 108-episode grid is complete at `2c2b172`. `docs/evidence/full-grid-run.json` preserves its raw run manifest, and `full-grid-summary.json` records the analyzed outcomes and five transparent classification corrections. The video predates this grid; its final scoreboard remains explicitly identified as the earlier subset.
