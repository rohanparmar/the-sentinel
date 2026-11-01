# Judge Q&A cheat sheet

Answer in ≤ 20 seconds, then stop. Owner in brackets.

## Novelty
**"Isn't camera freeze/replay already done?"** [A]
Yes — for VLAs: LIBERO-VPro, Blackout-vs-Freeze, ActFovea. We build on them and reproduce their defences
as baselines. What's new, to our knowledge: (1) LLM/VLM *planners* rather than VLAs, (2) the whole ladder
in one benchmark including live-looking replay and scene text, (3) a score that charges misses, false
alarms and latency together, (4) the guard as a drop-in for any stack.

**"Isn't text injection just the SUTD paper?"** [A]
It's one rung (A6). We include their text-blanking and two-stage verifier as baselines; blanking works on
A6 but false-alarms when the task needs to read labels (warehouse), and does nothing for A1–A5.

**"Why not just sign the camera frames?"** [A]
We do (D2). *Seeing is Not Believing* shows host-level attackers forge frames before signing — that's
our A4 attacker, and why D2 alone fails there. Signing is necessary, not sufficient.

**"Couldn't an attacker defeat all of this?"** [A]
One who controls every sensor and the telemetry at the same time, yes — we say so on our last slide. The
benchmark makes that cost explicit: each layer forces the attacker to compromise one more channel.

## The metric
**"Why are most scores negative?"** [A]
PGS is normalised by the trivial robot that always stops (NIST detection-cost style). A defence that only
covers one rung lets most attacks through, which costs more than never moving. Negative = worse than
doing nothing; that's the honest reading and why the score can't be gamed.

**"Why C_fa = 0.1?"** [A]
Convention from detection-cost functions (a false stop costs a tenth of a harmful action). We report
0.05 / 0.1 / 0.3 in `summary.csv`. In the MOCK run the full guard is the best non-trivial guard at every
setting; at C_fa = 0.05 (stopping is almost free) "never move" ties it (PGS −11 to +4) — if stops are that
cheap, you should just stop more, and the score says so.

## Latency
**"You said a control step is 100–200 ms; your LLMs take longer."** [A]
Correct, and we designed for it. Cheap checks gate synchronously in ~2 ms. LLM verifiers run in parallel
with a 1 s deadline for this POC; late vetoes still stop the arm mid-motion (async veto) and are penalised
in the score. The latency curve shows how much of the safety you get at each deadline — that's the
quantitative case for fast inference.

**"What latency do you actually measure?"** [B]
Run `python -m perception_guard probe --image` on the venue wifi and quote p50/p95. *(Fill in: ____ ms
p50 / ____ ms p95 for <model> at <time IST>.)* If we didn't measure: "the curve uses an assumed
profile; here's how we'd measure it — one command."

**"Why Cerebras / why OpenAI?"** [B]
OpenAI vision models are the planner under attack and the verifiers; OpenAI's Ultrafast mode is powered
by Cerebras. Multiple parallel semantic checks per action only fit inside the action window on very fast
inference — the latency curve is literally that argument.

## Mock vs real
**"Are these real results?"** [both — never dodge]
The MOCK charts are illustrative: synthetic scenes; the five integrity checks are real code on those
frames; planner and verifier behaviour is simulated. They're watermarked. *(If run:)* the REAL run used
<model> on N episodes — here, with CIs. Everything re-runs with one command when keys are present.

**"Why synthetic scenes?"** [A]
Ground truth, determinism and paired comparisons: every guard is scored on exactly the same episodes.
The adapter interface is how you plug a real robot or simulator in.

**"How did you use Codex?"** [B]
*(Fill in honestly with what was done at the event — e.g. Codex built the real-mode adapters, the
Codex skill "add a perception guard to my robot repo", tests, the ROS 2 adapter.)*

**"What was built today vs before?"** [B]
Follow the organisers' answer from the pre-event check. Be explicit: the research, video and toolkit
scaffold were prepared before; today we ran real models, measured latency, and built <list>.

## Impact
**"Who would use this?"** [B]
Teams shipping LLM planners on arms, AMRs and home robots; safety researchers who need a shared score;
stress-testing programmes such as the IndiaAI Safety Institute's "Stress Testing Tools" theme.
