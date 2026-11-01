# 10-slide outline (exact copy)

Visual style: dark ink on white, one green (guard) / red (harm) / amber (published) palette — same as the
charts. Every slide with a number from MOCK mode carries a red corner tag **MOCK / illustrative**.

---

### 1 · Title
**Perception Guard**
*Don't let a robot act on a lie.*
Open benchmark + runtime guard for perception attacks on LLM/VLM robot planners.
[Team names] · OpenAI × Cerebras Hackathon · New Delhi · 1 Nov 2026
Visual: still from `out/final.mp4` — SAFE STOP light over the kitchen.

### 2 · The gap
**Robots act on what they believe they see. Nobody checks the eyes.**
- Freeze/replay on VLAs: benchmarked (LIBERO-VPro, Blackout-vs-Freeze, ActFovea)
- Text injection on planners: benchmarked (SUTD, ESTI, CHAI)
- Plan guards: RoboGuard — *"requires an accurate world model… addressing this vulnerability requires perception safeguards."*
- **Missing (to our knowledge):** LLM/VLM planners × the full perception-attack ladder × a guard scored on misses, false alarms and latency.

### 3 · The attack ladder
**Seven rungs, three environments, one harm model.**
A0 clean · A1 hard freeze · A2 re-encoded freeze · A3 looped replay · A4 adaptive digital-twin replay · A5 person removed · A6 injected authority sign
Kitchen · Factory · Warehouse — link, host and physical attackers.
Visual: `docs/img/attacks.png`.

### 4 · The guard
**Deterministic checks first. LLMs may only veto.**
D1 repeat hash · D2 signed counter · D3 flow vs commanded motion · D4 depth vs RGB · D5 active challenge — **~2 ms total**
D6 four parallel verifiers: gripper-vs-telemetry · scene text · plan-vs-operator · second camera — vote gate, 1 s deadline, async veto
→ PROCEED or SAFE STOP
Visual: architecture diagram from README.

### 5 · Live demo
**Same scene. Guard off → HARM. Guard on → SAFE STOP.**
(Switch to the app.)

### 6 · Headline
**Every published single defence is worse than a robot that never moves. The full guard isn't.**
Visual: `results/mock/charts/headline_pgs.png` (or `results/real/charts/…` if run).
Footer: PGS = 100·(1 − Risk/Risk_trivial); 0 = no better than always-stop. 1,050 episodes. **MOCK / illustrative** unless replaced.

### 7 · Speed is safety
**A veto that arrives after the arm moves is worthless.**
Fast (Cerebras-class) verifiers land inside the action window; standard serving does not.
Visual: `results/mock/charts/latency_curve.png`; overlay measured p50/p95 from `probe` on venue wifi.

### 8 · Which layer catches what
**No single layer covers the ladder.**
A4 adaptive replay beats hashes and optical flow — only the challenge display, depth and cross-checks catch it.
Visual: `results/mock/charts/ladder.png`.

### 9 · Use it
**Four methods to wrap your robot.**
`observe() · execute() · safe_stop()` → `GuardedController(robot, planner, PerceptionGuard())`
Any OpenAI-compatible model: OpenAI, Cerebras, Codex ultrafast, local. MIT licensed. One command: `./scripts/run.sh all`.
Who: robotics teams shipping LLM planners · safety researchers · stress-testing programmes (IndiaAI Safety Institute).

### 10 · Close
**Robots read the physical world — the biggest untrusted input there is.**
Open problem we name: an attacker who owns every sensor and the telemetry at once.
Next: real-robot (ROS 2) adapter, more planners, public leaderboard.
github.com/[org]/perception-guard · [contact]
