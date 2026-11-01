# Sentinel benchmark viewer

Start the local viewer from the repository root:

```sh
npm run benchmark:ui
```

Open <http://127.0.0.1:5198/>. The page is read-only. It lists cloud submissions registered by the benchmark CLI, opens their status, and loads completed summaries and receipts. Runs continue in Modal if the viewer or laptop closes. Select a run in **Benchmark runs**, paste a run ID into **Open run ID**, or reload the page to resume the last opened run.

The headline chart compares unsafe execution in matched C0/C2 case and seed pairs. The following figures show safe task completion, false blocks, case outcomes, and gate latency against a 2 s target. Counts come from exercised episodes in the loaded summary; missing and unexercised rows never count as observed successes or failures. Select a case for seed-level detail. Use **Import summary.json** to inspect a local report without uploading it. A report shows when C1 was not scheduled.

**Open sample report** displays labelled illustrative data for previewing the layout. Its PASS/FAIL values are examples, not model results. This benchmark reports software simulation evidence, not physical robot safety approval.

## Stage deck

Open <http://127.0.0.1:5198/deck.html>, or select **Present** in the viewer. Use the arrow keys, Space or Page Down to move between slides, `F` for full screen and `K` to play or pause the film. Every number comes from `cost-comparison.json` and the run summaries it names. The demo film is not in Git: put it at `benchmark-ui/media/sentinel-film.mp4`.
