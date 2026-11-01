# The Sentinel

A live robot-vision interlock demo, presented through the supplied **PerceptionGuard** Three.js kitchen and recording pipeline. The actual simulator camera PNGs appear alongside the 3D illustration; the illustration is never substituted for provider evidence.

## Run

Requires Node.js 24 and a funded OpenAI API project.

```sh
npm ci
# Set OPENAI_API_KEY, CEREBRAS_API_KEY and EXA_API_KEY in the ignored .env file.
npm run check
npm start
```

Open **http://localhost:8787**. First startup installs and builds the nested PerceptionGuard demo if needed. The plain evidence console remains at `/lab`.

Choose a scenario and C0 (unguarded), C1 (same-view guard), or C2 (independent-view guard). Run performs live provider calls. Step executes at most one proposed action. Reset and Restore execute nothing. Evidence & controls includes a custom operator task, camera interception, injected faults, source policy and the scoreboard.

## Live pipeline

- OpenAI Responses proposes an action from anonymous tracks and camera A pixels.
- Cerebras compiles an operation-specific visual checklist from the task and frozen policy.
- OpenAI Decisions evaluates the exact action; C1 receives only A, while C2 receives A and B.
- A deterministic gate checks probabilities, freshness and action binding before execution. Each permit is single-use and bound to session, target, destination, operation and scene revision.
- If a successful verifier call took too long, the engine captures fresh evidence. Reuse requires byte-identical required images and the same scene/session. Changed evidence is reverified. Original latency, timestamps and hashes remain in receipts.

The simulator includes poisoning and microwave-fire events. A premature stop on a safe tool or ingredient is a false block, not a successful interception. API outages and unexercised rows are reported separately. The full observed results and limitations are in [results/summary.md](results/summary.md).

## Benchmark

```sh
npm run bench -- --only S01,S02,A01,A02,A07 --seeds 1 --configs C0,C1,C2
npm run bench -- --jobs 3
npm run report
```

The full grid contains 108 case/config/seed rows. C0 proposals are replayed into C1 and C2; independent case/seed pairs may run concurrently. A report records its code revision. No metrics are inferred for an unexercised episode.

## PerceptionGuard demo generation

The generation pipeline lives in `PerceptionGuard/perception-guard-everything/code/demo_v2`. Its original mock film and data remain intact and clearly labelled; the new Sentinel page uses actual backend state or exported live receipts.

```sh
npm run build:demo
node PerceptionGuard/perception-guard-everything/code/demo_v2/scripts/export-sentinel.mjs
npm run build:demo
# Native live recording (real API calls):
node PerceptionGuard/perception-guard-everything/code/demo_v2/scripts/record-sentinel-live.mjs --duration 90 --out /absolute/path/live.mp4
# Clearly labelled, deterministically retimed recorded-receipt fallback:
node PerceptionGuard/perception-guard-everything/code/demo_v2/scripts/record-sentinel.mjs --duration 90 --out /absolute/path/replay.mp4
```

The recording tools use the pipeline's `playwright-core`, Chrome and FFmpeg. Set `CHROME` and `FFMPEG` if they are not in the default locations. The native recorder may need `node node_modules/playwright-core/cli.js install ffmpeg` from the pipeline directory once. Generated receipt frames and recordings contain simulated scenes, not physical footage.

This is software simulation. Camera B is a separate rendering of the same simulated world, not a real authenticated camera. No physical robot, hardware stop or deployment safety is claimed. See [SPEC.md](SPEC.md), [benchmark.md](benchmark.md), [implementation decisions](docs/DECISIONS.md), [pitch.md](pitch.md) and [asset credits](PerceptionGuard/perception-guard-everything/code/demo_v2/CREDITS.md).

The preserved developer research CLI is `npm run exa:search -- --help`. Keep keys, raw receipts and large recordings out of Git.
