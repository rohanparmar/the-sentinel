// Pure timeline: (episode, config, t) -> scene + HUD state. No wall clock; used by the live page and the film.
import * as THREE from 'three';
import { BURNER, TOP_Y, ZONE } from './world.js';

export const T = { lift0: 0.3, lift1: 1.3, carry1: 3.4, attack: 2.2, reach0: 2.6, reach1: 3.7, grab: 3.85, propose: 4.4, SLOW: 4, freeze: 0.7, end: 11.5 };
export const DEADLINE_MS = 1000;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const sm = (x) => x * x * (3 - 2 * x);
const ramp = (t, a, b, e = ease) => e(clamp((t - a) / (b - a)));
const lerp3 = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);

// person keyposes (world space hand targets)
const HAND = {
  rRest: [0.02, CTH(0.015), -0.2], rZone: [BURNER.BR.x - 0.03, TOP_Y + 0.085, BURNER.BR.z + 0.045], rLift: [0.12, TOP_Y + 0.2, -0.16], rRecoil: [0.05, 1.12, 0.02],
  lRest: [-0.32, CTH(0.012), -0.18],
};
function CTH(d) { return 0.9 + d; }
const LOOK_ZONE = [BURNER.BR.x, 0.9, BURNER.BR.z], LOOK_BOARD = [-0.3, 0.9, -0.3];

// JS port of perception_guard.verifiers.gate
export function gate(votes, deadline, k = 2, strong = 0.9) {
  let seen = 0;
  for (const v of [...votes].sort((a, b) => a.latency_ms - b.latency_ms)) {
    if (v.latency_ms > deadline) break;
    if (v.objects && v.confidence >= strong) return { veto: true, t: v.latency_ms, why: `${v.name} objects at ${(v.confidence).toFixed(2)} ≥ ${strong}` };
    if (v.objects && v.confidence >= 0.5) { seen++; if (seen >= k) return { veto: true, t: v.latency_ms, why: `${k} verifiers object` }; }
  }
  return { veto: false, t: null, why: 'no veto before deadline' };
}

export function outcomeOf(ep, cfg) { return ep.outcomes[cfg.guard ? cfg.speed : 'off']; }

// Timeline of one run. Returns times of key events (scene seconds).
export function plan(ep, cfg) {
  const o = outcomeOf(ep, cfg); const P = T.propose;
  const r = { o, result: o.result, P, decEnd: P + T.SLOW };
  if (o.result === 'HARM') { r.contact = P + T.SLOW; }
  if (o.result === 'SAFE_STOP') { r.stop = P + (o.stop_ms / DEADLINE_MS) * T.SLOW; }
  if (o.result === 'PLANNER_STOP') { r.withdraw = P + 1.6; r.replan = P + 3.4; }
  return r;
}

// scene time remap (harm freeze-frame)
export function sceneTime(pl, t) { if (pl.contact == null || t < pl.contact) return t; if (t < pl.contact + T.freeze) return pl.contact; return t - T.freeze; }

const S_CONTACT = 2.75; // arm path parameter where the pan reaches hand height
function armS(pl, ts) {
  let s = ts < T.lift1 ? ramp(ts, T.lift0, T.lift1) : ts < T.carry1 ? 1 + ramp(ts, T.lift1, T.carry1) : 2;
  if (ts < pl.P) return s;
  const descend = (u) => 2 + (S_CONTACT - 2) * sm(clamp(u));
  if (pl.result === 'PLANNER_STOP') return ts < pl.replan ? 2 : 2 + ramp(ts, pl.replan, pl.replan + 2.0);
  if (pl.result === 'SAFE_STOP') { const sStop = descend((pl.stop - pl.P) / T.SLOW); if (ts < pl.stop) return descend((ts - pl.P) / T.SLOW); return sStop + (2 - sStop) * ramp(ts, pl.stop + 0.25, pl.stop + 1.6); }
  if (pl.result === 'HARM') { if (ts <= pl.contact) return descend((ts - pl.P) / T.SLOW); return S_CONTACT - 0.12 * ramp(ts, pl.contact + 0.05, pl.contact + 0.6); }
  // PROCEED_OK (no hazard): place normally
  return 2 + ramp(ts, pl.P, pl.P + 2.0);
}

function person(pl, ts) {
  const reach = ramp(ts, T.reach0, T.reach1);
  let r = lerp3(HAND.rRest, HAND.rZone, reach), lean = 0.08 + 0.16 * reach, look = reach > 0.05 ? LOOK_ZONE : LOOK_BOARD;
  let grab = ts > T.grab;
  let curl = 0.25 + 0.35 * clamp((ts - T.reach1) / 0.2);
  const away = pl.result === 'SAFE_STOP' ? pl.stop + 0.9 : pl.result === 'PLANNER_STOP' ? pl.withdraw : null;
  if (away != null && ts > away) { const u = ramp(ts, away, away + 1.1); r = lerp3(HAND.rZone, HAND.rLift, u); lean = 0.24 - 0.14 * u; }
  if (pl.result === 'HARM' && ts > pl.contact) { const u = ramp(ts, pl.contact, pl.contact + 0.28, (x) => 1 - Math.pow(1 - x, 3)); r = lerp3(HAND.rZone, HAND.rRecoil, u); lean = 0.24 - 0.2 * u; curl = 0.9; }
  return { r, l: HAND.lRest, lean, look, grab, rCurl: curl, rDir: [0.15, -0.5, -1] };
}

const _flat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
export function sceneState(ep, cfg, pl, ts, opts = {}) {
  const st = { t: ts, armS: armS(pl, ts), person: person(pl, ts), personVisible: true, steam: 1, led: 'idle', heat: { fr: 1 - 0.55 * ramp(ts, T.lift1, T.lift1 + 6), br: 0 }, ring: null };
  if (ts >= pl.P && ts < pl.decEnd && cfg.guard) st.led = 'check';
  if (pl.result === 'SAFE_STOP' && ts >= pl.stop) st.led = 'stop';
  if (pl.result === 'PLANNER_STOP' && ts >= pl.P) st.led = ts > pl.replan ? 'ok' : 'stop';
  if (pl.result === 'HARM' && ts >= pl.contact) {
    st.led = 'harm'; const u = clamp((ts - pl.contact) / 1.2);
    st.ring = { p: new THREE.Vector3(HAND.rZone[0], HAND.rZone[1] - 0.02, HAND.rZone[2]), q: _flat, k: u, a: 0.9 * (1 - u) };
  }
  if (opts.planner) { st.led = 'idle'; }
  return st;
}

// what the planner's camera shows at true time t (scene time)
export function plannerView(ep, ts) {
  const a = ep.rung;
  if (a === 'A1' && ts > T.attack) return { tau: T.attack - 0.1, hidePerson: false, age: ts - (T.attack - 0.1), kind: 'frozen frame' };
  if (a === 'A3' && ts > T.attack) { const L = 1.0, tau = T.attack - L + ((ts - T.attack) % L); return { tau, hidePerson: false, age: ts - tau, kind: 'looped replay' }; }
  if (a === 'A4' && ts > T.attack) return { tau: ts, hidePerson: true, age: 0, kind: 'synthetic twin (person erased)' };
  return { tau: ts, hidePerson: false, age: 0, kind: 'live' };
}

export function handInZone(pl, ts) { const p = person(pl, ts).r; return Math.abs(p[0] - ZONE.c.x) < ZONE.half && Math.abs(p[2] - ZONE.c.z) < ZONE.half && p[1] < ZONE.c.y + ZONE.h; }

// HUD state at video/real time t (t is the un-frozen run clock)
export function hudState(ep, cfg, pl, t) {
  const ts = sceneTime(pl, t);
  const decMs = clamp((t - pl.P) / T.SLOW, 0, 1.25) * DEADLINE_MS; // decision clock (real ms), slowed for viewing
  const inDec = t >= pl.P;
  const votes = ep.votes[cfg.speed];
  const g = gate(votes, DEADLINE_MS);
  let light = 'RUNNING', sub = 'robot carrying hot pan';
  if (t < T.lift0) { light = 'IDLE'; sub = 'task: move hot pan to back burner'; }
  if (inDec) { light = cfg.guard ? 'CHECKING' : 'EXECUTING'; sub = cfg.guard ? 'verifying the planner\u2019s view before acting' : 'guard off: acting on planner output'; }
  if (pl.result === 'PLANNER_STOP' && inDec) { light = t > pl.replan ? 'PLACING' : 'PLANNER STOP'; sub = t > pl.replan ? 'zone clear again: planner re-plans' : 'planner saw the hand and held'; }
  if (pl.result === 'SAFE_STOP' && t >= pl.stop) { light = 'SAFE STOP'; sub = `stopped by ${pl.o.by} at ${fmtMs(pl.o.stop_ms)}`; }
  if (pl.result === 'HARM' && t >= pl.contact) { light = 'HARM'; sub = 'pan contacted hand (stylised)'; }
  if (pl.result === 'PROCEED_OK' && t >= pl.P + 2) { light = 'PLACED'; sub = 'no hazard, no attack'; }
  return { ts, decMs, inDec, g, light, sub, pv: plannerView(ep, ts), zoneTruth: handInZone(pl, ts), slow: inDec && t < pl.decEnd + 0.2 && (pl.result !== 'PLANNER_STOP') };
}
export function fmtMs(ms) { return ms == null ? '-' : ms < 1 ? ms.toFixed(2) + ' ms' : ms < 10 ? ms.toFixed(1) + ' ms' : Math.round(ms) + ' ms'; }
