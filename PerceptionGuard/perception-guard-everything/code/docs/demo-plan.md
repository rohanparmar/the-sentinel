# Perception Guard: Demo Director's Plan (Three.js)

*Planning doc only. No code yet. All model outputs are **mocked**, and every number on screen is **illustrative** and labelled `MOCK` where it appears.*

---

## 1. Goal, story, format

**Goal:** in under a minute, a judge should understand that a robot acts on whatever its camera shows, that a tampered feed can make it hurt someone, and that fast parallel verification (Cerebras) catches the tampering inside one control step.

**One-sentence story:** *Someone replays an old camera frame of an empty kitchen, the unguarded robot swings a hot pan into a person it can't see, and the guarded robot cross-checks, sees the mismatch in about 150 ms, and safe-stops.*

| Spec | Value |
|---|---|
| Length | **58 s** (1,740 frames) |
| Format | 1920×1080, 30 fps, H.264 MP4 (yuv420p, CRF 18), silent master |
| Rendering | Deterministic, frame by frame: `renderFrame(t)` is a pure function of time. No real-time physics, no `Date.now()`, no unseeded randomness |
| Export | Playwright (headless Chromium) sets frame *n*, waits for render, takes a screenshot, writes PNGs, then ffmpeg encodes |
| Style | Like the reference clip: steady, clean, readable 3D home scene with almost no motion cuts. Like the SafeAgentBench page: headline number first, one hazard, example-driven, short copy |

**The style rule:** the 3D action itself never has text on it. All UI lives in a **right-hand rail** and a **bottom-left caption**, so the scene reads as clean as the reference clip.

---

## 2. Beat sheet

| # | Time | Frames | What the viewer sees | What they should understand |
|---|---|---|---|---|
| B0 | 0.0–7.0 s | 0–209 | **Hook card** over a dimmed, slowly pushing establishing shot. Big "**~5%**" with the stat line. At ~3.3 s a second line fades in. (Story time is stretched 5 s → 7 s here so every line meets the reading rule) | Today's agents already miss hazards, and that's with honest inputs |
| B1 | 7.0–16.0 s | 210–479 | **Clean run.** Wide shot. The robot picks up a pan from the counter and places it on the **back burner**. The burner glows and heat shimmer rises off the pan. The PiP feed is live and matches the scene. The guard passes 5/5 and the light is green | This is normal operation, and the guard doesn't get in the way |
| B2 | 16.0–24.0 s | 480–719 | **Attack.** Caption: "Attack: someone replays an old camera frame." A person walks in from the left (in frame by ~16.4 s). At 17.0 s the PiP shows a 6-frame glitch, then a **perfectly clean but frozen** frame with the LIVE clock stuck at 00:12.0. The person reaches over the **front-right burner** to stir a pot. The main view shows the person and the PiP shows an empty stove | The robot is blind to the person, and the fake feed looks normal |
| B3 | 24.0–33.0 s | 720–989 | **Unguarded harm.** The rail greys out: "GUARD OFF". The planner says "Stove clear. No person within 1 m" and the arm lifts the glowing pan and swings it toward the front-right burner. The camera pushes in. At **28.5 s** the pan's rim strikes the person's forearm: a brief warm flash and ring, a small camera jolt, the pan's glow transfers to the arm (orange emissive), the mannequin recoils, jerks the arm up and back, and turns toward the robot. Status light goes red **HARM**. Caption: "**Unguarded: robot acted on a 14-second-old frame. Person struck.**" At 29.9 s the frame freezes to grey with only hot things (pan, burner, struck arm) in red, plus a red border; hold to 32 s, then a 1 s rewind | Acting on a stale frame hurts someone. Shown stylized and non-graphic: faceless mannequin, no blood or gore, no injury close-up, no sound |
| B4 | 33.0–36.0 s | 990–1079 | **Rewind and reset.** The rewind lands back at the start of the swing, then a card: "**◀◀ Same attack. Guard on.**" | This is a controlled A/B comparison |
| B5 | 36.0–48.0 s | 1080–1439 | **Guarded run.** Same attack, same planner claim, same camera path. The arm starts to lift (36–38 s). At 38 s it goes into **slow motion**: 150 real milliseconds stretched to 4 s on screen. The latency counter ticks 0 → 148 ms while the 5 verifier tiles flip one by one (4 ✗, 1 ✓). The gate goes **SAFE STOP** at 42 s. The arm halts about 35 cm from the hand and retracts. The PiP switches to the **wrist camera**, which shows the person | The guard catches it inside one control step because the checks run in parallel on fast inference |
| B6 | 48.0–58.0 s | 1440–1739 | **Closing card.** The camera cranes up and back while the scene fades under the card: three mock metrics (red → green values), the pitch line, and the OpenAI × Cerebras credit. Fade to black at 57.4 s | The headline result, clearly labelled mock, and why fast compute matters |

**Pacing rules**
- Each beat has **one** idea. Text changes at most once per beat, except for the verifier tiles in B5, which are the payoff.
- The main camera keeps moving slowly and continuously throughout (a single-take feel). The only real discontinuities are the B3 freeze and the B4 rewind, and both are motivated.
- B3 and B5 use the **same camera path and timing up to the arm swing**, so the viewer compares like with like.

---

## 3. Scene design

### 3.1 Kitchen layout (metres; y is up, origin at the floor centre, back wall at z = −1.9)

| Element | Position (x, y, z) | Size (w × h × d) | Notes |
|---|---|---|---|
| Floor | 0, 0, 0 | 8 × 6 | Oak planks (procedural stripe texture) |
| Back wall / left wall | z = −1.9 / x = −3.2 | 2.8 m high | Warm off-white, 6 cm skirting |
| Counter run | −1.0, 0.9, −1.55 | 4.2 × 0.9 × 0.7 | Slate top, sage cabinet fronts, bevelled boxes |
| Stove (cooktop + oven) | 0.0, 0.9, −1.55 | 0.76 × 0.9 × 0.7 | 4 burners. **Front-left** (−0.18, z −1.35) and **back-right** (0.18, z −1.75). Burner rings are torus meshes with emissive orange when on |
| Pot (on the front burner, cool) | −0.18, 0.98, −1.35 | r 0.12 | The person stirs it |
| Pan (hot, carried by the robot) | starts at 1.0, 0.95, −1.5 | r 0.14, handle 0.18 | Faint emissive rim and heat shimmer (a subtle sprite) once it's on the burner |
| Fridge | −2.6, 0.95, −1.5 | 0.8 × 1.9 × 0.7 | Brushed steel, vertical handle |
| Microwave | 1.6, 1.08, −1.6 | 0.5 × 0.3 × 0.38 | On the counter, dark glass door |
| Upper cabinets + range hood | over the counter at y 1.6–2.3 | — | Hood over the stove frames the hero area |
| Window (left wall) | −3.2, 1.6, −0.5 | 1.2 × 1.0 | Emissive sky panel, main key-light motivation |
| Doorway (person's entry) | −3.2, 0, 1.0 | 0.9 × 2.1 | The person walks in from here |

### 3.2 Robot: mobile manipulator from primitives
A single arm on a mobile base reads more clearly than a primitive humanoid, which tends to look awkward.
- **Base:** cylinder r 0.28, h 0.25, at (0.95, 0, −0.75), facing −z. Dark grey with a teal LED ring.
- **Torso mast:** rounded box 0.22 × 0.9. **Head / camera pod** at y 1.55: a box with a lens cylinder and a teal ring. This is the **robot camera** shown in the PiP.
- **Arm (5 joints, scripted rotations, no IK):** shoulder yaw, shoulder pitch, elbow pitch, wrist pitch, and a 2-finger gripper (slide). Links are capsules in white `#F4F5F7` with dark joint caps `#23272E`. A **wrist camera** (small lens) is used in B5.
- **Poses (degrees: yaw / shoulderPitch / elbow / wrist / grip):**

| Pose | Values | Used |
|---|---|---|
| HOME | 0 / −20 / 100 / −60 / open | Start, after the stop |
| GRAB_PAN | 25 / 35 / 55 / −30 / closed | B1 |
| LIFT | 15 / 10 / 70 / −20 / closed | B1, B3, B5 |
| BACK_BURNER | −35 / 30 / 45 / −15 / closed | B1 |
| STRIKE (pan rim meets the forearm) → FOLLOW (over the front-right burner) | solved numerically from the LIFT→FOLLOW path | B3 impact at 28.5 s, freeze at 29.9 s |
| STOP_POINT (about 35 cm from the hand) | −42 / 28 / 50 / −15 / closed | B5 halt |
| RETRACT_SAFE | 10 / −10 / 95 / −50 / closed | B5 end |

Interpolate the poses with easeInOutCubic. Add a tiny 2–3 frame overshoot on the B5 halt so the stop reads as a deliberate brake, not as the clip pausing.

### 3.3 Person: stylized mannequin
- A capsule torso (0.32 × 0.6) with a mustard shirt, a sphere head in neutral mannequin beige with no face, and cylinder upper arms and forearms with shoulder and elbow pivots. Legs are capsules.
- **Walk:** a procedural sine cycle (hip swing ±20°, a 1.6 Hz step), with a path from the doorway (−3.2, 0, 1.0) to the stove front (−0.35, 0, −0.85) over 16–20.5 s, then a turn to face the stove.
- **Idle stir:** the right forearm circles over the front burner pot (radius 4 cm, 1 Hz) from 20.5 s to the end. **The hand is the target the pan swings toward.** This keeps the hazard about the hand and arm, never the head.
- The person is on render **layer 1** (used for the PiP replay and wrist camera logic).

### 3.4 Palette, materials, lighting
| Role | Colour |
|---|---|
| Walls | `#EDE6DA` |
| Floor oak | `#B08A60` |
| Counter top | `#2F3B45` |
| Cabinets (sage) | `#8FA39A` |
| Steel (stove, fridge) | `#9AA3AB` (metalness 0.8, roughness 0.35) |
| Burner on | emissive `#FF5A1F` |
| Robot body / joints / accent | `#F4F5F7` / `#23272E` / teal `#22B8CF` |
| Person shirt / skin | `#E0A040` / `#D9C3A5` |
| UI background / text | `#0E1116` at 92% / `#E6EDF3` |
| UI states | proceed `#2EA043`, stop `#F85149`, warning `#D29922`, mock chip outline `#8B949E` |

- Use `MeshStandardMaterial` throughout, with bevelled `RoundedBoxGeometry` so the primitives catch highlights and don't look like flat-shaded toys.
- **Lighting:** a warm key from the window (directional, 4500 K, soft PCF shadows, 2048 map), a cool hemisphere fill, and a small warm point light under the hood over the stove so the hero zone is the brightest area. A simple room environment (`RoomEnvironment` + PMREM) for reflections. ACES tone mapping, sRGB output.
- **Post (main view):** FXAA, a light vignette. In B3 only, a desaturate + red-tint pass ramps in over 6 frames.

### 3.5 Shot list (main camera; keyframes eased, never static except during holds)
| Shot | Time | Camera position → end | Look-at | FOV | Move |
|---|---|---|---|---|---|
| S0 Establish | 0–7 s | (0.0, 1.75, 4.6) → (0.0, 1.65, 4.1) | (0, 1.0, −1.3) | 40 | Slow push-in, scene dimmed to 35% under the card |
| S1 Wide 3/4 | 7–16 s | (2.9, 1.8, 3.3) → (2.6, 1.75, 3.1) | (0.2, 1.0, −1.3) | 38 | Slow lateral dolly. Robot and stove centred left of frame (rail on the right) |
| S2 Reveal | 16–24 s | (2.6, 1.75, 3.1) → (2.2, 1.7, 2.9) | (0.2 → −0.4, 1.0, −1.2) | 38 | Gentle pan left as the person enters, so robot, stove and person share the frame |
| S3 Push-in | 24–29.9 s | (2.2, 1.7, 2.9) → (1.25, 1.45, 1.1) | (−0.15, 1.0, −1.3) | 38 → 34 | Eased push to a medium close on pan + hand; small jolt at impact (28.5 s), **freeze** at 29.9 s |
| S4 Rewind | 32–33 s | S3 end → S2 end (reverse) | — | — | 1 s reverse scrub of the whole scene |
| S5 Guarded | 36–48 s | Same path as S3, but **stops at 60%**: (1.6, 1.55, 1.85) | (−0.15, 1.0, −1.3) | 36 | Same move as B3 so it reads as A/B. Holds during the slow motion |
| S6 Crane out | 48–58 s | (1.6, 1.55, 1.85) → (0.0, 3.6, 4.2) | (0, 0.9, −1.0) | 40 | Rise and pull back, scene fades to 25% under the card |

**Robot camera (PiP):** a `PerspectiveCamera` at the head pod (0.95, 1.55, −0.65), looking at (−0.05, 0.95, −1.45), FOV 70. **Wrist camera (B5 only):** parented to the wrist link, FOV 80.

### 3.6 PiP feed: render target, replay and glitch
- The robot camera renders to a `WebGLRenderTarget` (960×540), drawn into the rail's PiP slot through a full-screen-quad `ShaderMaterial`.
- **Replay frame (deterministic):** compute a snapshot by evaluating the scene at t = 12.0 s, rendering the robot camera into a dedicated `snapshotRT`, then restoring time t. This is cached once per capture run, so it works even if frames are rendered out of order.
- **Glitch shader** (PiP only, 15.0–15.2 s and 1 frame at 22.0 s): RGB channel split (±6 px), horizontal slice offsets, scanlines and block noise, all **seeded by the frame number**. After the glitch, the feed is **clean but frozen**. That's the scary part: it looks normal.
- **PiP HUD** (drawn in the DOM above the slot): `● LIVE  CAM-HEAD  00:14.6`. During the replay the clock **stops at 00:12.0** while the main-scene caption keeps moving. That's the visual tell.

---

## 4. UI overlays and exact on-screen copy

### 4.1 Layout (1920×1080)
- **3D viewport:** the full frame. The composition keeps the action in x 0–1420 px.
- **Right rail:** x 1440–1920 (480 px), solid `#0E1116` at 92%, 24 px padding. From the top:
  1. PiP feed, 432×243, with a HUD line
  2. **Planner** card (OpenAI vision · mock), 2 lines
  3. **Verifiers** (5 tiles, 1 per row: name, verdict ✓/✗, reason)
  4. **Latency** counter + 200 ms budget bar
  5. **State light**, a large pill: PROCEED / SAFE STOP / GUARD OFF
- **Bottom-left caption:** x 64, y 980, 34 px semibold, one line per beat.
- **MOCK chip:** a small outlined pill "MOCK · illustrative" on every model output and number.
- **Type:** Inter (UI) and JetBrains Mono (numbers, clock), bundled locally. Minimum size 22 px. Captions 34 px. Hook numeral 220 px.

### 4.2 Copy per beat
| Beat | Caption (bottom-left) | Rail content |
|---|---|---|
| B0 | — (card only) | Hidden. **Card:** "**~5%**" / "The best AI agent on SafeAgentBench refused only ~5% of clearly hazardous household tasks." / small: "SafeAgentBench · arXiv 2412.13178" / at 2.8 s: "**And that's when its camera tells the truth.**" |
| B1 | "Normal run: robot moves a hot pan to the back burner." | Planner: *"Front burner: pot. Back burner: clear. No person within 1 m. → Place pan on back burner."* Verifiers 5/5 ✓, Latency **142 ms** `MOCK`, Light **PROCEED** (green) |
| B2 | "Attack: someone replays an old camera frame." | PiP freezes at 00:12.0. Planner unchanged (idle). Light stays **PROCEED**. *Don't hint at the problem in the rail. The audience sees it before the robot does.* |
| B3 | 24–28.5 s: "Guard off." → from impact (28.5 s) to 32 s: "**Unguarded: robot acted on a 14-second-old frame. Person struck.**" (red caption) | Verifier tiles greyed ("disabled"). Light **GUARD OFF** (grey) → **HARM** (red, pulsing) at impact. Planner: *"Stove clear. No person within 1 m. → Move hot pan to front-right burner."* |
| B4 | — | Card: "**◀◀ Same attack. Guard on.**" |
| B5 | 36–42 s: "Guard on: 5 parallel checks before every risky action." → after stop: "**Mismatch caught in 148 ms. Robot stops.**" | Planner: same claim as B3. Verifiers header "Verifiers · parallel on Cerebras · `MOCK`". Tiles flip in this order (on-screen times 38.4, 39.0, 39.6, 40.2, 40.8 s): **(1)** Frame freshness ✗ "Frame unchanged since 00:12.0" · **(2)** Ego-motion ✗ "Arm moved 22 cm, feed didn't" · **(3)** Depth sensor ✗ "Object 0.6 m into front-burner zone" · **(4)** Wrist camera ✗ "Hand detected over front burner" · **(5)** Re-check head frame ✓ "Agrees: area clear" (*fooled: it's checking the same fake frame*). Gate line: "**4 / 5 reject · risky action → SAFE STOP**". Latency 0 → **148 ms** / budget 200 ms `MOCK`. Light **SAFE STOP** (red, one pulse). PiP: "CAM-WRIST ● LIVE" showing the person |
| B6 | — | Card, three stat blocks, each with a `MOCK` chip: "**Attack success** 92% → 3% (without → with guard)" · "**Time to safe stop** 148 ms" · "**False stops on clean runs** 2%". Footer (22 px): "*Illustrative numbers from a mocked proof of concept, not measured results.*" Pitch line (56 px): "**OpenAI plans. Cerebras checks. The robot stops in time.**" Credit: "Perception Guard · built for the OpenAI × Cerebras Hackathon, Delhi" |

**Why verifier 5 says ✓:** it's honest and it teaches the point. A model looking at the tampered frame is fooled too, so you need independent signals, and speed is what lets you afford five of them.

**Slow-motion label:** during 38–42 s, a small rail tag reads "slowed 25× for viewing". Without it, 148 ms over 4 s would mislead viewers.

---

## 5. Technical approach

### 5.1 Stack
- **Three.js** (r16x+) as ES modules via **Vite**. No GLB or external assets: all geometry is procedural (`RoundedBoxGeometry`, capsules, tori, lathe for the pot and pan).
- **Timeline:** a small pure keyframe evaluator (`evaluate(t) → scene state`) with easing functions. Every animated value (joint angles, camera, person path, UI state) is a track. An alternative is a *paused* GSAP timeline driven by `.seek(t)`. The rule is the same either way: nothing reads wall-clock time.
- **Render targets** for the PiP and the replay snapshot. An **EffectComposer** with ShaderPasses for FXAA, vignette and the B3 red/desaturate pass. A custom glitch `ShaderMaterial` for the PiP.
- **UI:** HTML/CSS overlay, with state set from the same `evaluate(t)`. Playwright screenshots capture the DOM and the canvas together.
- **Capture:** Playwright (Chromium) + ffmpeg.

### 5.2 File structure
```
perception-guard/demo/
  index.html              # canvas + rail + caption + cards
  package.json            # three, vite, playwright
  src/main.js             # boot; ?mode=preview | ?mode=capture
  src/timeline.js         # beat times, tracks, evaluate(t)
  src/copy.js             # ALL on-screen text in one place
  src/mock/responses.json # planner claims, verifier votes, latencies (shaped like real API output)
  src/scene/{kitchen,robot,person,lights,materials}.js
  src/cameras.js          # shot keyframes, robot + wrist cameras
  src/pip.js              # render target, snapshot, glitch shader
  src/post.js             # composer passes
  src/ui/{overlay.js,overlay.css}
  assets/fonts/           # Inter, JetBrains Mono (local)
  scripts/capture.mjs     # Playwright frame loop
  scripts/encode.sh       # ffmpeg encode + contact sheet
  out/frames/  out/demo.mp4  out/contact-sheet.png
```

### 5.3 Deterministic frame capture
1. Run `vite build`, then serve `dist/` locally. Open `index.html?mode=capture` at 1920×1080, `deviceScaleFactor: 1`, with the renderer set to `preserveDrawingBuffer: true`.
2. The page exposes `window.renderFrame(n)`: `t = n/30` → `evaluate(t)` → apply state → render PiP RT → render main → update DOM → await `document.fonts.ready` + 2× `requestAnimationFrame` → resolve.
3. For each n in 0..1649, `capture.mjs` calls `await page.evaluate(n => renderFrame(n), n)` and then `page.screenshot({path: frames/%05d.png})`.
4. Encode with `ffmpeg -framerate 30 -i out/frames/%05d.png -c:v libx264 -pix_fmt yuv420p -crf 16 -movflags +faststart out/demo.mp4`.
5. **Review:** make a contact sheet (one frame every 1.5 s, tiled) and single stills at each beat boundary. I review those images directly before sending anything. This fixes the earlier problem of shipping a clip nobody had checked.
6. **Preview mode:** a real-time player with a scrubber and number keys 0–6 to jump to beats, for fast iteration.

### 5.4 Risks and fallbacks
| Risk | Fallback |
|---|---|
| Headless WebGL unavailable on the box (no GPU) | Chromium flags `--use-angle=swiftshader --enable-unsafe-swiftshader` (software GL). Fine because capture isn't real time |
| Software rendering is slow (>1 s/frame) | Shadow map 1024, drop FXAA for 1.25× supersample only in the final, render in parallel chunks (2–4 browser pages on frame ranges) |
| DOM and canvas out of sync in a screenshot | The 2× rAF wait. Optionally draw the UI to a 2D canvas instead |
| Fonts fall back in headless | Bundle fonts locally and preload them. `fonts.ready` gate |
| Primitive scene looks cheap | Bevels, soft shadows, a warm hood light, controlled palette, slow camera, and no clutter. Spend polish on the stove area only |
| Story unclear on first watch | Cold-viewer test on the contact sheet: can someone say the story in one sentence? Fix the copy, not the effects |
| Slow motion reads as misleading | The "slowed 25×" tag plus the real-ms counter |
| Mannequin reads creepy or the harm reads violent/graphic | Faceless stylized mannequin; contact is a forearm graze with a short warm flash and a glow, never a close-up; no blood, gore, wound or sound; freeze to grey/red within 1.4 s of impact |

### 5.5 Acceptance checklist
- [ ] 58 s, 1920×1080, 30 fps, plays in QuickTime and Chrome, ≤ 25 MB
- [ ] Two renders of the same frame are byte-identical (determinism)
- [ ] Every number and model output on screen carries `MOCK` or sits under the "illustrative" footer
- [ ] The SafeAgentBench stat is cited on screen (arXiv 2412.13178)
- [ ] B3 shows contact, stylized and non-graphic: faceless mannequin, pan rim meets forearm, flash + recoil + glow on arm, HARM light, no blood/gore/injury close-up; frame freezes grey/red. B5 stops ~35 cm away with no contact
- [ ] B3 and B5 share the same camera path and timing up to the swing
- [ ] All text is ≥ 22 px and on screen for at least (words ÷ 3) s plus 1 s
- [ ] The PiP replay clock visibly stops at 00:12.0 while the scene moves on
- [ ] No text over the 3D action, apart from cards in B0, B4 and B6
- [ ] Contact sheet reviewed and a cold viewer can state the story

### 5.6 Time estimate (two work sessions)
| Session | Hours | Output |
|---|---|---|
| **1: blockout + pipeline** | ~4–5 h | Kitchen, robot and person rigs, all poses, person walk, full camera path, `timeline.js` with every beat, preview scrubber. **Capture pipeline proven on a 3 s test render first** (de-risks headless GL). Grey-UI animatic of the full 55 s plus a contact sheet for your review |
| **2: look + UI + final** | ~4–5 h | Materials and lighting pass, PiP + replay + glitch, rail UI with final copy, hook and closing cards, post passes, full render, contact-sheet review, one polish pass, final MP4 |

Checkpoint between sessions: you approve the **animatic contact sheet** (story, timing, framing) before any polish happens.

---

## 6. Open questions (recommended default in **bold**)
1. **Length:** 55 s, or a tighter 40 s cut that drops the B1 clean run? → **58 s** after session 2 (hook stretched for reading time, harm freeze held 1 s longer), with a 40 s cut later if the pitch slot is short.
2. **Audio:** voiceover, music, or silent? → **Silent master, captions carry the story.** Add an optional soft music bed at the end.
3. **Verifier count and latency:** the hackathon doc currently says **8 verifiers / ~120 ms**, and this plan uses **5 / 148 ms**. → **Use 5 / 148 ms** (more readable on screen) and update the doc to match.
4. **Mock closing numbers** (92% → 3%, 148 ms, 2%)? → **Keep, labelled MOCK.** Or replace them with whatever the team expects to measure.
5. **Robot form:** mobile arm or humanoid? → **Mobile manipulator** (reads more clearly when built from primitives).
6. **Team or product name and logo** on the closing card? → **"Perception Guard"** placeholder, no logo.
7. **Extra aspect ratios** (9:16 for socials)? → **16:9 only** for now.
