# demo_v2: live 3D kitchen demo + offline pitch film

Three.js r186 + Vite. `node_modules` is a symlink to `../demo/node_modules` (run `npm ci` in `../demo` first).

## Live page
    cd demo_v2 && npm run dev        # http://localhost:5199/
- Controls: Attack A0/A1/A3/A4, GUARD ON/OFF, serving fast/standard, play/pause, replay, scrub, camera presets + orbit.
  Keys: space = play/pause, g = guard, r = replay, 0/1/3/4 = attack rung.
- Picture-in-picture: PLANNER SEES (the head-cam frame the planner actually gets: frozen, looped or synthetic) vs GROUND TRUTH, with the target zone box marked CLEAR or OCCUPIED and the true frame age.
- HUD: status light, planner proposal, D1–D5 cheap-check tiles, D6 verifier votes against the 1000 ms deadline, gate verdict.
  The decision window is slowed 4× for viewing, and the HUD says so.
- Data: `public/data/episodes.json`, built by `python3 scripts/export_episodes.py` from `results/mock`.
  These are **curated example episodes, MOCK** (hand-picked seeds, mock planner and verifiers).
- Low-end fallback: `?q=low`. The page also auto-downgrades if it runs below 24 fps.
- The Streamlit app sidebar has an "Open live 3D kitchen demo" button (URL from `PG_LIVE3D_URL`, default http://localhost:5199/).

## Offline film (deterministic)
    npx vite build
    node scripts/capture.mjs --workers 4 --out /workspace/tmp/frames   # resumable; index.html?film=1, renderFrame(n)
    scripts/encode.sh /workspace/tmp/frames /workspace/share/lookdev/kitchen_v2.mp4 /workspace/share/lookdev/kitchen_v2_contact.png
The edit list is in `src/filmscript.js` and the cards are in `src/film.js`.

## Other tools
- Stills: `node scripts/still.mjs out.png "still.html?t=3.9&rung=A3&guard=0&cam=wide"` (cam: wide, medium, over, robot or head)
- Live-page shots: `node scripts/live_shot.mjs out.png "index.html?virtual=1&rung=A4&guard=1" 7.2`
- Frame-stepped live-page recording: `node scripts/record_live.mjs /workspace/tmp/live_frames 15 high`
- The original look-dev page is `lookdev.html` (`src/lookdev_main.js`).

Assets and licences: see CREDITS.md and /workspace/share/lookdev/CREDITS.md.
