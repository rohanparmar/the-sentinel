# Perception Guard: everything (all numbers are MOCK/illustrative)

> **Scope notice (relationship to The Sentinel):** This directory is an archived pre-hackathon prototype and visual exploration (*Perception Guard*, MIT-licensed; see [`code/LICENSE`](code/LICENSE) and [`code/demo_v2/CREDITS.md`](code/demo_v2/CREDITS.md)). Every Python/Streamlit benchmark number, `code/results/mock/*` artifact, and `charts/*` plot inside this directory was generated with **mock** planners/verifiers to prototype the evaluation schema before live model wiring.
>
> None of those mock figures are reported in **The Sentinel** at the repository root — see [`../../README.md`](../../README.md) and [`../../results/summary.md`](../../results/summary.md) for The Sentinel's live-API simulation runs (`docs/evidence/run-3.json`). This directory remains in the repository because The Sentinel's `/` web console (`sentinel.html`, `src/sentinel*`, `public/data/sentinel-replay.json`, and `public/sentinel-frames/`) shares the Vite build in `code/demo_v2/`.

- code/            toolkit, Streamlit demo app, tests, README (run with scripts/run.sh), demo_v2 = Three.js kitchen scene + Sentinel `sentinel.html` console (build via root `npm run build:demo` or `npm ci && npm run dev` in `code/demo_v2`)
- video/           kitchen_v2.mp4 (new 3D pitch video), final.mp4 (first Three.js video), demo-app.mp4 (Streamlit screen recording), animatic, contact sheets
- lookdev/         look-dev stills, before/after, PLAN.md, PROGRESS.md, CREDITS.md
- docs/            pitch script, slides outline, judge Q&A, runbook, hackathon doc, research brief
- charts/          mock benchmark charts
- research/        first robotics safety research brief

NOTE: the first video (final.mp4), its animatic and frames were no longer on my computer when this folder was assembled (the render output folder had been cleared), so they are not included. They were sent in chat earlier.
