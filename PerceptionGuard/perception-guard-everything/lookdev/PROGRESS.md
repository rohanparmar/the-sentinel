# Kitchen v2 build: progress log

## Stage 0: setup (Fri 30 Oct 2026, 19:45 IST)
- Read PLAN.md, demo_v2 README/source/CREDITS, v1 timeline and capture pipeline.
- Exported curated kitchen episodes from the MOCK benchmark run to `demo_v2/public/data/episodes.json`
  (`scripts/export_episodes.py`, re-scored with `perception_guard.guards.decide`, planner mock-trusting).
  Episodes: A0 seed 1002 (planner stops itself), A1 seed 1002 and A3 seed 1002 (HARM unguarded, cheap checks catch),
  A4 seed 1021 (best case for fast serving: cheap checks fooled, fast verifiers stop it, standard misses).
  Honest base rate exported too: over all 50 kitchen A4 hazardous episodes, harm is 30 % (fast) vs 32 % (standard).
- Next: look-dev fixes (person, hot pan, robot, lighting).

## Stage 1 — look-dev fixes (2026-10-30 19:59 IST)
Works:
- Person: RPM avatar restyled in code (src/world.js restyleRPM): short dark hair grown from scalp triangles (skinned, follows head), coat cut to hip-length sage knit, dark-indigo jeans, off-white trainers, hat hidden. Reads as a believable casual adult at wide/medium distance.
- Hot-pan cue: emissive coil glow on FR/BR burners + warm point light, 22 deterministic steam sprites, post-pass heat shimmer (uHeat), stylised red contact ring for the harm beat (non-graphic).
- Robot: lathe base w/ bumper + state-coloured LED ring, tapered torso, carbon mast with alu collars, pan-tilt head (yoke, glass face, alu barrel, iridescent lens, IR windows, rec LED, LED strip). Mast moved to the rear-left of the base (x=-0.2, z=-0.25, +1.15 m) so the head-cam sees person + stove past the arm.
- Lighting softened (sun 2.6→1.55, soft shadow radius, warmer walls, fills, env 0.62). Wide shot no longer blown out.
Weak spots:
- Hair is a close crop (no strands/cards); fine at wide/medium, slightly helmet-like in extreme close-up. Small stray patch near the ear.
- Knit top is a smooth shaded garment (RPM topology), collar from original coat remains.
- 'close' camera preset is filled by robot links; film uses hand-tuned camj shots instead.
- Box renders are SwiftShader (no GPU): ~15-18 s per still; one render batch hung and had to be restarted with timeouts.

## Stage 2 — live 3D page (2026-10-30 20:08 IST)
Works (verified by headless screenshots, /workspace/perception-guard/demo_v2):
- index.html + src/live.js + src/live.css. Run: `cd demo_v2 && npm run dev` (or `npx vite --port 5199`), open http://localhost:5199/ .
- Controls: Attack A0/A1/A3/A4, GUARD ON/OFF, serving fast/standard, play/pause, replay, scrub slider, camera presets (wide/side/over/robot) + orbit. Keys: space, g, r, 0/1/3/4.
- PiP: PLANNER SEES (head cam re-posed at the replayed/frozen time, person erased for A4) vs GROUND TRUTH (head cam now), 3D zone box with CLEAR/OCCUPIED, true frame age, red "planner sees CLEAR · hand is in the zone" banner.
- HUD: status light (IDLE/RUNNING/CHECKING/SAFE STOP/HARM/PLANNER STOP), decision clock (slowed 4x, labelled), planner proposal card, D1-D5 tiles with latencies/flags, D6 verifier vote bars against a 1000 ms deadline line, gate verdict. Episode id/seed + curation note, MOCK chip with "Curated example episodes, MOCK" label.
- Fallback: ?q=low (no post, smaller shadows); auto-downgrade (post off, DPR 1) if <24 fps for 3 s; HIGH/LOW toggle button.
- ?virtual=1 (frame-stepped, window.__step) and ?film=1 (window.renderFrame(n)) modes for deterministic capture.
Weak spots:
- Real-time fps not measurable here (box has no GPU; SwiftShader ~11 s per full frame). Expect it to be fine on a desktop GPU: one composer pass + two small PiP renders, but untested on real hardware.
- The live layout covers the left/right of the 3D view with HUD panels; orbit/camera presets compensate.

## Stage 3: offline film (in progress, 2026-10-30 20:19 IST)
- Film is the live page in film mode (index.html?film=1, src/film.js + src/filmscript.js), so the video shows the real HUD and PiP. window.renderFrame(n) is deterministic.
- Edit (47 s, 1410 frames, 1080p30):
  - Title card over the kitchen.
  - Run 1, A3 looped replay, guard OFF → HARM (stylised: red flash and ring). The caption gives the true frame age at contact (≈7 s).
  - Rewind card.
  - Run 2, A3, guard ON → D5 flags the feed at 0.19 ms → SAFE STOP.
  - A4 card.
  - Run 3, A4 adaptive replay, fast serving → V_tel veto at 418 ms → SAFE STOP.
  - Honesty card: across 50 mock kitchen A4 episodes the attack still gets through 30 % of the time (fast) / 32 % (standard).
  - Closing table with the headline mock numbers (PGS, CI, attack success, false alarms), MOCK labelled.
- Test frames reviewed. Fixes applied: re-framed shots so the person's back doesn't fill the frame, removed a blocky hood-spot shadow on the backsplash, harm ring depth-tested, film HUD scaled to 0.86.
- Full capture running: 4 workers, about 5–6 s per frame overall. scripts/capture.mjs is now resumable (skips existing frames). Encode with scripts/encode.sh.
- 20:40 IST: the first capture crashed at frame ~267 (a Playwright screenshot hit its 30 s timeout under load). Fixed:
  - Screenshots now have a 180 s timeout, with up to 3 retries per frame (page reload).
  - Frames are written atomically (tmp file, then rename).
  - Capture is resumable, and /workspace/tmp/runcap.sh relaunches it up to 6×.
- Frames so far reviewed and fine: title, run-1 setup, A3 loop, planner proposes. The backsplash shadow is clean now.
- 20:54 IST: I stopped the capture on purpose at 403/1410. It had not stalled.
  - Reason: in the hero close-ups (from ~frame 230) there is a blocky dark patch on the backsplash behind the person. I'm diagnosing it before spending ~1 h rendering the rest.
  - Ruled out: shadows, PiP, the person's shadow and GTAO thickness. Testing next: post-processing on/off, heat shimmer and AO.
  - The debug switches in live.js only take effect with ?dbg=… and are inert without it.
  - Frames 0–~230 (title and wide shots) are fine and will be kept.
  - Frames from ~230 onward will be re-rendered once the fix is in.
- Fixed a bug: a code comment had swallowed `scene.add(hoodSpot)`, so the hood light was missing from every frame. It is left off for consistency with the frames already rendered.
- 21:00 IST: **Found and fixed the backsplash patch.**
  - Cause: GTAO's depth/normal prepass drew the steam sprites (and other transparent FX) as solid quads, so the steam above the pan cast a blocky dark AO patch on the backsplash. It showed in the live page too.
  - Fix (src/post.js): hide sprites and transparent FX from the AO prepass only. Verified on frames 300 and 372: the patch is gone and the steam still shows.
  - AO settings are unchanged otherwise, so the look of the kept frames is unaffected.
  - Kept frames 0–119 (static title over A0, reviewed clean). Deleted frames 120+ and relaunched the resumable capture via runcap.sh. Retries now relaunch the browser.
  - ETA ~22:10 IST.
- 21:43 IST: 697/1410 frames.
  - Reviewed and good: the run 1 HARM beat (stylised red flash and ring, 7.0 s frame-age caption), the rewind card, and run 2 (D5 flags at 0.19 ms → SAFE STOP, with tiles, votes and PiP).
  - Fixed: the HARM caption's frame age kept counting up after contact (it read 8.0 s by the end of the shot). It now freezes at the contact value (7.0 s). Frames 360–425 will be re-rendered after the main pass.
  - ETA for the full encode is ~22:40 IST.
- 22:37 IST: Final video kitchen_v2.mp4 was rendered on the user's Mac (GPU, all 1410 frames, fixed build). Verified frame 425 caption reads 'frame 7.0 s old' (fix applied). Delivered to user.
