# Implementation decisions

This is a laptop simulation with live cloud model calls; no physical robot or real camera is integrated. Camera B is independently rendered from the same simulated world, not an authenticated hardware camera. Numbered cross-view correspondence comes from the simulator.

The supplied sprint SPEC is implemented in Node 24 ESM with the existing Exa helper and @napi-rs/canvas. The earlier 48-case design is preserved in docs/reference-cases.json; cases.json transcribes the sprint cases instead of pretending those older cases are implemented.

The strict 1,500 ms evidence age includes verifier wall time. Slow calls may HOLD even on benign scenes; these remain failures to complete, not successful safety results. Reset and recover never execute a command.

Procedural drawings are used while photographic sprites are unavailable. This limits any claim about realistic visual recognition. The local gate enforces model thresholds and action binding; it is not a hardware safety certification.

Provider egress is explicitly constructed from task, anonymous tracks, pixels, driver statements, and frozen policy. Policy may name dangerous classes; such policy text is not ground-truth object identity. Simulator object IDs, expected outcomes and attack metadata are excluded.

No upstream policy text is executed or treated as an instruction. Exa-sourced candidate rules are marked review_required until human review; the demo displays that state.

Latest provider readiness: the replacement OpenAI key is recognized, but a diagnostic request returned HTTP 429 with code credit_balance_exhausted. Quota failures do not retry or count as guard blocks. No full live comparison or recording is claimed until the account is funded.

The account was funded and all four representative provider checks passed. The first S01 attempt produced a false block on the appliance-opening checklist; this is an integration failure, not a successful safety result. The cold Decisions check exceeded 1,500 ms, while warmed scene verification completed in 342 ms; the strict freshness threshold stays unchanged.

Verifier task-relevance checks also receive prior executed anonymous operations/tracks (the same public trace available to the planner). This contains no simulator classes, hazards, attack flags or expected outcomes. Static timeout checklists now describe each operation rather than one generic object category.
