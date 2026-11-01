# Demonstration evidence

The primary demo is the supplied PerceptionGuard Three.js pipeline at `/`. Exact model PNGs are displayed beneath the illustrative 3D view. `/lab` preserves the plain evidence console.

`public/data/sentinel-replay.json` contains six selected snapshots from the native 90-second live recording. It includes a genuine poison-target veto, two authorized recovery actions and subsequent false blocks. The replay does not claim task completion. Its permanent RECORDED REPLAY label distinguishes it from new inference.

The raw recording metadata records actual UI requests and outcomes. The fallback recorder retimes saved snapshots to 90 seconds; it does not invent outputs or successful actions. The source code revision and frame SHA-256 manifest accompany the replay.

The full benchmark is a separate experiment and records its own code revision in results/summary.md. Do not use a selected demo clip as an aggregate success rate.
