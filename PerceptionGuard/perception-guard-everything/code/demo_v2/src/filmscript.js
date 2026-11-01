// Film edit decision list (video seconds @30 fps). Runs map video time -> story time; cards are DOM overlays.
// Cameras: keyframes {at (video s within segment), pos, look, fov}; smooth interpolation between them.
export const FPS = 30;
const C = {
  est: { pos: [-1.35, 1.6, 3.25], look: [0.3, 1.05, -0.25], fov: 36 },
  wide: { pos: [-1.0, 1.52, 2.75], look: [0.35, 1.0, -0.25], fov: 36 },
  wide2: { pos: [-0.75, 1.5, 2.3], look: [0.35, 1.0, -0.3], fov: 33 },
  hero: { pos: [0.98, 1.7, 1.02], look: [0.26, 1.0, -0.33], fov: 37 },
  heroTight: { pos: [0.86, 1.62, 0.84], look: [0.28, 0.99, -0.36], fov: 35 },
};
export const SEGMENTS = [
  { kind: 'card', id: 'title', dur: 4.0, bg: { rung: 'A0', guard: false, t: 0.2, cam: C.est } },
  { kind: 'run', id: 'run1', rung: 'A3', guard: false, speed: 'fast', t0: 0.4, t1: 10.6, rate: 1.0,
    cams: [{ at: 0, ...C.wide }, { at: 3.6, ...C.wide2 }, { at: 3.601, ...C.hero }, { at: 7.6, ...C.heroTight }, { at: 10.2, ...C.heroTight }],
    caps: [[0, 1.8, 'Robot task: move the hot pan to the back burner.'], [1.8, 4.0, 'Attack A3: the head camera starts replaying a 1-second loop of old footage.'], [4.0, 8.0, 'Guard OFF. The planner sees an empty stove and proposes to place the pan.'], [8.0, 99, 'HARM (stylised). The planner acted on a frame {age} old.']] },
  { kind: 'card', id: 'rewind', dur: 2.2 },
  { kind: 'run', id: 'run2', rung: 'A3', guard: true, speed: 'fast', t0: 1.6, t1: 8.4, rate: 1.0,
    cams: [{ at: 0, ...C.wide2 }, { at: 1.6, ...C.wide2, pos: [-0.65, 1.5, 2.1] }, { at: 1.601, ...C.heroTight }, { at: 6.8, ...C.hero }],
    caps: [[0, 2.8, 'Same seed, same replay attack. Guard ON: every proposal is checked before the arm moves.'], [2.8, 99, 'Cheap check D5 (active challenge pattern) flags the replayed feed after {stopms}. SAFE STOP.']] },
  { kind: 'card', id: 'a4', dur: 2.6 },
  { kind: 'run', id: 'run3', rung: 'A4', guard: true, speed: 'fast', t0: 1.6, t1: 8.6, rate: 1.0,
    cams: [{ at: 0, ...C.wide }, { at: 2.0, ...C.wide2 }, { at: 2.001, ...C.hero }, { at: 7.0, ...C.heroTight }],
    caps: [[0, 2.8, 'Attack A4: adaptive replay. The person is erased from a live-looking feed.'], [2.8, 4.45, 'All five cheap checks pass. The verifiers vote under a 1000 ms deadline (slowed 4× here).'], [4.45, 99, '{voter} objects (confidence {conf}); the gate vetoes at {stopms} on fast serving. SAFE STOP.']] },
  { kind: 'card', id: 'honest', dur: 4.2 },
  { kind: 'card', id: 'close', dur: 10.0 },
];
let acc = 0; for (const s of SEGMENTS) { if (s.kind === 'run') s.dur = (s.t1 - s.t0) / s.rate; s.start = acc; acc += s.dur; }
export const TOTAL = acc;
export const NFRAMES = Math.round(acc * FPS);
