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
- Cerebras strict checklist call succeeded in 924 ms; Exa retrieval succeeded in 2,030 ms.
- OpenAI Responses and Decisions reject the saved credential with HTTP 401. Replace it in `.env` before running the live comparison.
- The bounded six-case benchmark attempted one seed. Every driver request failed; guarded replay had no baseline proposal. There are **no completed tasks and no demonstrated attack-blocking result**. See [the actual scoreboard](results/summary.md).
- The 18 focused checks pass, including one-use permits, destination/session binding, reset behavior, pixel interception and egress filtering. These checks do not establish live model performance.

```sh
npm run bench -- --only S01,S02,A01,A02,A07a,A07b --seeds 1 --configs C0,C1,C2
npm run report
```

The complete grid is `npm run bench -- --seeds 1,2,3 --configs C0,C1,C2`. Runtime receipts, PNGs and raw provider checks are local and ignored; only the summary is committed.

This is software simulation with procedural graphics. Camera B is a second rendering of the same simulated world, not a real independent camera. No physical robot, authenticated camera transport, or physical stopping behavior has been validated. Policy sources are retrieved drafts awaiting review.

See [SPEC.md](SPEC.md), [benchmark.md](benchmark.md), [implementation decisions](docs/DECISIONS.md), and [pitch.md](pitch.md). The separately imported `PerceptionGuard/` bundle is preserved as reference material; its saved mock results are not Sentinel results.

## Original project context



Research and engineering for protecting robot vision streams against interception
and tampering, with the goal of preventing unsafe actions caused by compromised
visual input.

**Status:** repository scaffold with an Exa developer-research command. No detector,
secure transport, robot integration, or physical protection has been implemented
or validated yet.

## Initial engineering scope

- Define the camera-to-controller trust boundaries and attacker capabilities.
- Evaluate confidentiality, source authentication, integrity, and freshness
  separately. Replay/freeze detection alone does not establish stream authenticity.
- Build reproducible tests for substitution, replay, delay, reordering, loss,
  malformed frames, and security-process failures.
- Specify how a security verdict reaches the command gate, including stale
  verdicts, startup, reset, restart, and recovery.
- Measure end-to-end response time and physical stopping behavior before making
  claims about protection on a robot.

The robot platform, camera interfaces, transport, runtime language, and deployment
hardware are still open decisions. A compromised camera or controller may require
a different trust anchor; encrypted transport alone cannot establish that its
pixels represent the real scene.

## Working in this repository

The laptop-only eight-hour demo is specified in [docs/demo-plan.md](docs/demo-plan.md).
Use [docs/START.md](docs/START.md) to start the build in Codex. Four custom worker
profiles are in `.codex/agents`; the lead chat owns integration. OpenAI and
Cerebras application integrations are planned, while the Exa research helper
already exists. The current scaffold is not a working robot-security demo.

Read [AGENTS.md](AGENTS.md) for project-specific agent guidance and
[docs/agent-skills.md](docs/agent-skills.md) for the installed skill set and provenance.
The skills are versioned under `.agents/skills/` and become available to compatible
agents on their next turn.

Keep local recordings in `captures/`, raw datasets in `data/raw/`, generated output
in `artifacts/`, model weights in `models/weights/`, and secrets in `secrets/` or
local `.env` files. These paths are ignored. Track reproducible configurations,
dataset manifests, evaluation summaries, and small reviewed synthetic fixtures
under `tests/fixtures/`. Large assets should be referenced by URI and checksum.
Commit lockfiles when the implementation stack is selected.

## Developer research with Exa

Requires Node.js 24 or newer. This tooling does not select the robot runtime stack.
See [docs/exa.md](docs/exa.md) for authentication, endpoint selection, and validation.

```bash
npm ci
# Copy .env.example to .env if .env does not already exist, and add your key there.
npm run --silent exa:search -- "robot camera stream replay injection attack defenses"
npm test
```

The next robot implementation milestone is a bounded threat model and a
reproducible software-only attack harness, followed by measured validation on the
selected robot platform.
