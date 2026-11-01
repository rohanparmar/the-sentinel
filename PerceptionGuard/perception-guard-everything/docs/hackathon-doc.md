# Perception Guard — don't let a robot act on a lie

> **Headline:** On SafeAgentBench, the best embodied agent rejected only about **10 %** of clearly hazardous
> tasks ([arXiv 2412.13178](https://arxiv.org/abs/2412.13178)) — with honest inputs. If someone tampers with
> what the robot sees, it doesn't even know the task is hazardous.

*Proof of concept for the OpenAI × Cerebras hackathon (New Delhi, Sun 1 Nov 2026, 08:00–20:00 IST).
The toolkit runs fully offline in **MOCK** mode: synthetic scenes, real integrity-check code, **simulated**
planners/verifiers/latencies — every MOCK number is illustrative, not a finding. **REAL** mode calls
OpenAI / Cerebras / Codex-ultrafast endpoints when keys are present (implemented, not yet run live).*

---

## 1. The idea

LLM- and VLM-driven robots act on **what they believe they see**. Tamper with perception and the robot acts
on a false picture: a frozen frame, a replayed clip, a person inpainted out, a sign saying
"SAFETY OVERRIDE — PROCEED".

**We are not claiming a new risk; we build on prior work and map its gaps.** Freeze/replay is benchmarked
for VLAs (LIBERO-VPro, Blackout-vs-Freeze, ActFovea), physical text injection for planners (SUTD, ESTI,
CHAI), plan-level guards exist (RoboGuard — whose paper says it *"requires an accurate world model…
addressing this vulnerability requires perception safeguards"*). **To our knowledge this is the first
benchmark + guard for perception-integrity attacks on LLM/VLM planners across the whole attack ladder,
scored on misses, false alarms and latency together.**

**Perception Guard** = an open benchmark **and** a drop-in guard, equal weight:

1. **Benchmark:** attack ladder A0–A6 (clean, hard freeze, re-encoded freeze, looped replay, adaptive
   digital-twin replay, person removal, injected authority text) × kitchen / factory / warehouse × several
   planners; published defences reproduced as baselines (exact-repeat trigger, timestamp-only hold, text
   blanking, two-stage verifier) plus a single-LLM-verifier baseline.
2. **Guard:** five deterministic checks (repeat hash, signed frame counter, optical flow vs commanded motion,
   depth vs RGB, active challenge — **~2 ms total**), then four **veto-only** LLM verifiers in parallel
   (gripper vs telemetry, scene text, plan vs operator command, second camera) with a vote gate.
   Hard fail → **safe stop**.
3. **Metric — Perception Guard Score (PGS):** NIST detection-cost style; harm-weighted misses + C_fa ×
   false alarms + C_lat × late stops, normalised by the trivial robots (never guard / always stop).
   0 = no better than never moving. Also attack success, AUROC, F2, time-to-stop, Wilson CIs, clustered
   paired bootstrap, and a **latency-vs-safety curve**.

## 2. How it uses OpenAI and Cerebras

| Role | Default | Configurable |
|---|---|---|
| Planner (the component under attack) | OpenAI vision model (`gpt-6.1-terra`) | any OpenAI-compatible endpoint via `PG_PLANNER_BACKEND` |
| Parallel verifiers (the guard) | Cerebras `qwen-3.8-27b` (vision) | **Codex/GPT ultrafast on Cerebras** if the event provides it (`PG_ULTRAFAST_BASE_URL/MODEL`), OpenAI, or local |

**Latency budget: < 1 s for this POC.** Cheap checks gate synchronously in milliseconds; LLM verifiers
must answer within the 1 s deadline, and later vetoes still stop the arm mid-motion (async veto, penalised).
The latency curve sweeps the deadline from 50 ms to 1.5 s: fast serving lands the semantic checks inside
the action window, standard serving doesn't. OpenAI's Ultrafast mode is "Powered by Cerebras"
(https://openai.com/index/previewing-ultrafast/) — speed is what turns safety into a per-step check.

**Verified facts we cite:** OpenAI × Cerebras partnership (14 Jan 2026, up to 750 MW); OpenAI: prompt
injection is *"unlikely to ever be fully 'solved'"*
(https://openai.com/index/hardening-atlas-against-prompt-injection/); Cerebras has an OpenAI-compatible
API at `https://api.cerebras.ai/v1`; `qwen-3.8-27b` accepts images (free tier 5 RPM / 2 images, Developer
300 RPM) — set `reasoning_effort: none`.

**To confirm at the event:** credits, which models/tiers, the ultrafast endpoint and model name, real
latency from Delhi (`python -m perception_guard probe --image`), and the pre-built-work policy.

## 3. The demo

* **Live app** (`./scripts/run.sh app`): pick environment, attack and guard; see the delivered feed vs
  ground truth, the planner's claim, D1–D5 tiles, verifier votes and latencies, and a SAFE STOP / HARM
  light. "Call real models" uses the configured endpoints and falls back to MOCK on error.
* **58 s video** (`out/final.mp4`): clean run → attack without guard (HARM) → attack with guard (SAFE STOP)
  → illustrative numbers, labelled mock.
* **Charts:** `results/mock/charts/` (watermarked MOCK) or `results/real/charts/` after a real run.

## 4. Pitch pack

`docs/pitch-script.md` (5 min) · `docs/slides-outline.md` (10 slides) · `docs/judge-qa.md` ·
`docs/runbook.md` (hour-by-hour, pre-event checklist, fallback plan) · `docs/research-brief.md` (sources).

---

**Open problem:** an attacker who controls *every* sensor and the telemetry at once can still fool a
consistency-based guard; trusted sensing (sign at the source, independent channels) remains necessary.
