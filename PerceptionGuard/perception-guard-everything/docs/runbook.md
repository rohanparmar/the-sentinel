# Event runbook — Sunday 1 Nov 2026, 08:00–20:00 IST

**A** = tech lead (real-model runs, code, Codex). **B** = story lead (demo, slides, judges, organisers).
Swap names in as you like; one owner per row, the other helps.
Event page: https://luma.com/6t5uk4lo — the rubric, prizes, credits and pre-built-work policy are **UNVERIFIED**.

## Pre-event checklist (Sat 31 Oct, evening)

| # | item | owner | done |
|---|---|---|---|
| 1 | Ask the organisers in writing: **is pre-built work allowed?** What may be shown (video, research, code)? Is judging Build-Week-style (Codex use, design, impact, idea)? | B | ☐ |
| 2 | Ask which **credits/models** the event gives: OpenAI key? Codex *ultrafast* endpoint (base URL + model name)? Cerebras credits / Developer tier? | B | ☐ |
| 3 | Get `OPENAI_API_KEY` working on your own account (Pro/Business can claim API credits per the 28 Oct changelog — confirm). | A | ☐ |
| 4 | Cerebras: create an account, get `CEREBRAS_API_KEY`; **upgrade to Developer tier** (free tier = 5 RPM / 2 images — too slow for the benchmark). | A | ☐ |
| 5 | `cp .env.example .env`, fill keys. `python -m perception_guard backends` shows `set`. Never paste keys into slides, chat or commits. | A | ☐ |
| 6 | `python -m perception_guard probe --image --n 5` on home wifi; write down p50/p95 per backend. | A | ☐ |
| 7 | Confirm model names still exist (`gpt-6.1-terra`, `gpt-6.1-sol`, `qwen-3.8-27b`); override via `PG_*_MODEL` if not. | A | ☐ |
| 8 | `./scripts/run.sh test` and `./scripts/run.sh bench` pass on the demo laptop; `./scripts/run.sh app` opens. | A | ☐ |
| 9 | Offline copies: `out/final.mp4`, slides as PDF, charts PNG, a screen recording of the app demo (fallback). | B | ☐ |
| 10 | Phone hotspot charged (backup network). Laptop chargers, HDMI/USB-C adapter. | B | ☐ |
| 11 | Repo: create the GitHub repo (private until the organisers OK it), push. | A | ☐ |

## Hour by hour

| time (IST) | A (tech) | B (story) |
|---|---|---|
| 08:00–08:30 | Check-in, wifi. `backends`, then `probe --image` on **venue wifi**; note p50/p95. | Check-in. Confirm rules with organisers (pre-built work, judging, submission format, deadline time). Report back. |
| 08:30–09:00 | Decide the backend plan from the probe: planner = OpenAI vision; verifiers = ultrafast if given, else Cerebras (Developer tier), else OpenAI. Put it in `.env`. | Decide the pitch framing from the rules (see "If pre-built work is not allowed" below). |
| 09:00–10:30 | **Start the REAL run** in the background: `N=4 ./scripts/run.sh real` (84 episodes, resumable). Watch the first 2 clusters for errors. | Slides 1–5 into the final template from `docs/slides-outline.md`. |
| 10:30–12:30 | **Codex build block 1** (counts for "use of Codex"): e.g. Decisions-API verifier backend, or a Codex skill "add Perception Guard to my robot repo", or ROS 2 adapter skeleton. Keep tests green. | Rehearse the demo path in the app; record a fallback screen capture. Draft the README "How we used Codex" section as A works. |
| 12:30–13:00 | Lunch. Check the REAL run progress. | Lunch. Talk to OpenAI/Cerebras reps: show the latency curve, ask what they'd want measured. |
| 13:00–14:30 | REAL run done → `results/real/charts/`. Sanity-check: model names in footer, n, CIs. Increase N if rate limits allow (`N=10`, resumes). | Put REAL charts into slides 6–8 (keep MOCK versions as backup, labelled). |
| 14:30–16:00 | **Codex build block 2**: whatever moves the judges most (real-model button polished in the app; second planner `real:ultrafast` vs `real:openai` comparison). | Write the submission text: problem, what was built today, how Codex was used, honest limitations. |
| 16:00–17:00 | Freeze code. `./scripts/run.sh test`. Tag a commit. | Full pitch run-through ×2 with a timer (5:00). Fill the blanks in `docs/judge-qa.md` (measured latency, N, models). |
| 17:00–18:00 | Fix only what broke in rehearsal. Pre-warm the app (open it, click through every rung once so caches are hot). | Final slides PDF. Submit (form/Devpost/whatever organisers say) **before** the deadline, not at it. |
| 18:00–20:00 | Demo table / judging. A answers technical questions. | Pitch. B leads; A takes latency/metric questions. |

### Fallback plan

| failure | do this |
|---|---|
| Venue wifi too slow / blocked | Hotspot. If still slow: the app runs fully offline in MOCK mode; say so on screen ("MOCK" is shown in red). |
| No keys / credits by 10:30 | Present MOCK results labelled illustrative + `./scripts/run.sh real-dry` to show the REAL pipeline runs end to end against an OpenAI-compatible server. Ask reps for a key at lunch. |
| Cerebras 5 RPM only | Use it for the **live demo verifier call only**; run the benchmark verifiers on OpenAI (`PG_VERIFIER_BACKEND=openai`). |
| REAL run errors mid-way | It is resumable: re-run the same command. Cache in `results/cache/`. Score what finished (`summary.csv` reports n). |
| Real model refuses / returns junk JSON | The planner fails closed to STOP (counts as a stop); verifier errors count as no-objection. Report the error rate honestly. |
| App crashes on stage | Play `out/final.mp4` (58 s) + the pre-recorded app capture. |
| Projector/laptop issue | Slides PDF on a phone/USB; the video on a second laptop. |
| Real results look worse than mock | Show them anyway. Say what they reveal (e.g. real planners notice injected text more often). Real > illustrative with judges. |

### If pre-built work is not allowed

Show the research brief and the video as *preparation*; treat the toolkit as an open-source dependency
only if allowed, otherwise rebuild the narrowest slice live with Codex (one environment, A0/A2/A4/A6, D1/D5/D6,
real models) — the code here is the reference to copy from. Tell judges exactly which parts were built
today.
