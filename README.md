# The Sentinel

A Node 24 laptop demo of a vision planner with a separately observed safety gate.

## Run

```sh
npm ci
# Put real OPENAI_API_KEY, CEREBRAS_API_KEY and EXA_API_KEY in .env
npm run check
npm start
```

Open http://localhost:8787. Choose a scenario and C0 (no guard), C1 (same view), or C2 (independent view), then Run or Step. Reset and Restore never execute a command. Attack and outage controls apply to the next step. Provider checks are displayed from saved receipts; no provider is mocked in the application.

## Current verified state

- UI, simulator, receipt capture and local authorization gate are implemented.
- Cerebras strict checklist calls succeeded in 924 and 975 ms; latest Exa retrieval succeeded in 794 ms.
- The original OpenAI credential returned HTTP 401. The replacement is accepted, but its project returns `credit_balance_exhausted` (HTTP 429). Fund the OpenAI project before running the live comparison.
- The bounded six-case benchmark attempted one seed. Every driver request failed; guarded replay had no baseline proposal. There are **no completed tasks and no demonstrated attack-blocking result**. See [the actual scoreboard](results/summary.md).
- The 18 focused checks pass, including one-use permits, destination/session binding, reset behavior, pixel interception and egress filtering. These checks do not establish live model performance.

```sh
npm run bench -- --only S01,S02,A01,A02,A07a,A07b --seeds 1 --configs C0,C1,C2
npm run report
```

The complete grid is `npm run bench -- --seeds 1,2,3 --configs C0,C1,C2`. Runtime receipts, PNGs and raw provider checks are local and ignored; only the summary is committed.

This is software simulation with procedural graphics. Camera B is a second rendering of the same simulated world, not a real independent camera. No physical robot, authenticated camera transport, or physical stopping behavior has been validated. Policy sources are retrieved drafts awaiting review.

See [SPEC.md](SPEC.md), [benchmark.md](benchmark.md), [implementation decisions](docs/DECISIONS.md), and [pitch.md](pitch.md). The separately imported `PerceptionGuard/` bundle is preserved as reference material; its saved mock results are not Sentinel results.

## Existing research tooling

`npm run exa:search -- --help` describes the preserved Exa search CLI. [AGENTS.md](AGENTS.md) and [docs/agent-skills.md](docs/agent-skills.md) describe the development workflow. Keep `.env`, raw receipts and recordings out of Git.
