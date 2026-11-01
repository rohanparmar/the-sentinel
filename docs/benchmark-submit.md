# Run the Sentinel benchmark

The benchmark executes 12 synthetic cases at seeds 1, 2, and 3. Each case runs the selected OpenAI driver alone (C0), then replays that driver's exact proposals through Sentinel (C2). A detached Modal controller runs the work, records every episode and receipt in `sentinel-benchmark-runs`, and publishes `summary.json`. Closing the laptop does not stop the run.

One-time setup: use Modal environment `saurab` and its `sentinel-benchmark` Secret with `OPENAI_API_KEY` and `CEREBRAS_API_KEY`. Keep credentials out of Git.

```bash
# From this checkout; choose the model and an optional human-readable label.
python3 bench/cloud.py submit --model gpt-6-luna --label luna-comparison
python3 bench/cloud.py submit --model gpt-6-astra --label astra-comparison
```

The submit command prints a run ID. It only uploads the code snapshot and starts the cloud controller. To inspect a run:

```bash
python3 bench/cloud.py status RUN_ID
python3 bench/cloud.py fetch RUN_ID ./results/RUN_ID
npm run benchmark:ui
```

Open <http://127.0.0.1:5198> for the read-only charts, case outcomes, latency, and receipts. The viewer lists runs submitted from this checkout. It never starts a model run.

For a quick check, add `--only A01 --seeds 1`. The full run is the default. The report preserves the code revision, selected cases, seeds, provider errors, guard outcomes, and per-step receipts. C1 is outside this two-arm comparison and appears as incomplete in three-arm criteria. These are software simulations, not real camera or robot trials.
