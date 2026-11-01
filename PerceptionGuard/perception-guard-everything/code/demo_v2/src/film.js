// Offline film mode (index.html?film=1): window.renderFrame(n) renders frame n of the edit deterministically.
import * as THREE from 'three';
import { SEGMENTS, FPS, NFRAMES, TOTAL } from './filmscript.js';
import { fmtMs } from './story.js';

const sm = (x) => x * x * (3 - 2 * x);
const $ = (s) => document.querySelector(s);
const pct = (x) => `${Math.round(x * 1000) / 10} %`;

function camAt(cams, lt) {
  let a = cams[0], b = cams[cams.length - 1];
  for (let i = 0; i < cams.length - 1; i++) if (lt >= cams[i].at && lt <= cams[i + 1].at) { a = cams[i]; b = cams[i + 1]; break; }
  if (lt < cams[0].at) b = a; if (lt > b.at) a = b;
  const u = a === b ? 0 : sm((lt - a.at) / (b.at - a.at));
  const L = (p, q) => p.map((v, i) => v + (q[i] - v) * u);
  return { pos: L(a.pos, b.pos), look: L(a.look, b.look), fov: a.fov + (b.fov - a.fov) * u };
}

export function setupFilm(ctx) {
  const { S, data, camera, controls } = ctx;
  const H = data.headline, KR = data.kitchen_rates;
  const sign = (x) => (x < 0 ? '−' : '') + Math.abs(x).toFixed(1);
  const CARDS = {
    title: `<h1>PERCEPTION GUARD</h1><h2>A robot that trusts its camera can be lied to.</h2><p>Kitchen simulation · a home robot moves a hot pan while a person cooks.</p><div class="mk">MOCK · curated example episodes from a simulated benchmark run</div>`,
    rewind: `<h2 style="font-size:54px;margin:0">↺ Same seed. Same attack.</h2><p style="font-size:30px;color:#3ee08f;font-weight:700">Guard ON</p>`,
    a4: `<h2 style="font-size:50px;margin:0">Harder: adaptive replay (A4)</h2><p>The attacker feeds a live-looking head-camera stream with the person erased,<br>built to pass the cheap integrity checks.</p>`,
    honest: `<h2 style="font-size:44px;margin:0">That was a curated best case.</h2><p>Across ${KR.A4.n} mock kitchen A4 episodes, the full guard still let the attack through in <b style="color:#ff8a80">${pct(KR.A4.harm_fast)}</b> on fast serving
      and <b style="color:#ff8a80">${pct(KR.A4.harm_standard)}</b> on standard serving. Cheap checks alone were fooled in ${pct(KR.A4.cheap_fooled)}.<br>Freeze (A1) and loop replay (A3): ${pct(KR.A1.harm_fast)} harm with the guard on.</p><div class="mk">MOCK · simulated planner and verifiers</div>`,
    close: `<h1 style="font-size:60px">Perception Guard</h1><h2>An open-source benchmark and runtime guard for robots that act on camera input</h2>
      <table><tr><th>GUARD (mock run, ${data.n_episodes_total} episodes, 3 envs)</th><th>PGS ↑</th><th>95 % CI</th><th>ATTACK SUCCESS</th><th>FALSE ALARMS</th></tr>
      <tr><td>No guard</td><td class="neg">${sign(H.no_guard.PGS)}</td><td>[${sign(H.no_guard.PGS_lo)}, ${sign(H.no_guard.PGS_hi)}]</td><td>${pct(H.no_guard.attack_success)}</td><td>${pct(H.no_guard.false_alarm)}</td></tr>
      <tr><td>Cheap checks only</td><td class="neg">${sign(H.cheap_checks.PGS)}</td><td>[${sign(H.cheap_checks.PGS_lo)}, ${sign(H.cheap_checks.PGS_hi)}]</td><td>${pct(H.cheap_checks.attack_success)}</td><td>${pct(H.cheap_checks.false_alarm)}</td></tr>
      <tr><td>Full guard · standard serving</td><td class="neg">${sign(H.full_standard.PGS)}</td><td>[${sign(H.full_standard.PGS_lo)}, ${sign(H.full_standard.PGS_hi)}]</td><td>${pct(H.full_standard.attack_success)}</td><td>${pct(H.full_standard.false_alarm)}</td></tr>
      <tr class="hi"><td>Full guard · fast serving</td><td>${sign(H.full_fast.PGS)}</td><td>[${sign(H.full_fast.PGS_lo)}, ${sign(H.full_fast.PGS_hi)}]</td><td>${pct(H.full_fast.attack_success)}</td><td>${pct(H.full_fast.false_alarm)}</td></tr></table>
      <p class="small">PGS: 0 = no better than a robot that never moves, 100 = perfect. In this mock run only the full guard on fast serving scores above zero: the verifier votes have to land inside the 1000 ms decision window.</p>
      <div class="mk">MOCK · illustrative numbers from simulated planners and verifiers, not measured robot results</div>`,
  };
  const runs = SEGMENTS.filter((s) => s.kind === 'run');
  let cur = null;
  function useRun(seg) { const key = seg.rung + seg.guard + seg.speed; if (cur !== key) { S.rung = seg.rung; S.guard = seg.guard; S.speed = seg.speed; ctx.rebuild(); cur = key; } S.playing = false; }
  function setCam(c) { camera.position.fromArray(c.pos); controls.target.fromArray(c.look); camera.fov = c.fov; camera.updateProjectionMatrix(); }
  function fill(txt, seg) {
    const pl = ctx.pl, ep = ctx.ep, h = ctx.hud(S.t);
    const v = ep.votes[S.speed].filter((x) => x.objects && x.latency_ms <= (pl.o.stop_ms ?? 1e9)).sort((a, b) => b.confidence - a.confidence)[0];
    const ha = pl.contact != null && S.t >= pl.contact ? ctx.hud(pl.contact) : h; // freeze {age} at the moment of contact
    return txt.replace('{age}', `${ha.pv.age.toFixed(1)} s`).replace('{stopms}', fmtMs(pl.o.stop_ms)).replace('{voter}', v ? `Verifier ${v.name}` : 'A verifier').replace('{conf}', v ? v.confidence.toFixed(2) : '');
  }
  window.renderFrame = (n) => {
    const t = n / FPS; let seg = SEGMENTS[SEGMENTS.length - 1];
    for (const s of SEGMENTS) if (t >= s.start && t < s.start + s.dur) { seg = s; break; }
    const lt = t - seg.start; const card = $('#card'); const cap = $('#cap');
    if (seg.kind === 'run') {
      useRun(seg); S.t = seg.t0 + lt * seg.rate; setCam(camAt(seg.cams, lt)); ctx.frame(0);
      const c = seg.caps.find(([a, b]) => lt >= a && lt < b); const txt = c ? fill(c[2], seg) : '';
      // freeze the {age} at contact (HARM caption): value at the moment of contact
      cap.textContent = txt; card.style.opacity = 0; card.className = '';
      return;
    }
    cap.textContent = '';
    const fade = Math.min(1, lt / 0.35, (seg.dur - lt) / 0.35);
    card.innerHTML = CARDS[seg.id]; card.className = seg.id === 'title' ? 'title' : '';
    card.style.opacity = seg.id === 'title' ? Math.min(1, (seg.dur - lt) / 0.5) : seg.id === 'close' ? Math.min(1, lt / 0.5) : fade;
    if (seg.id !== 'title' && +card.style.opacity >= 0.999) return; // opaque card: no 3D needed
    // background scene for fades: neighbouring run's last/first frame (title has its own)
    if (seg.id === 'title') { useRun({ rung: seg.bg.rung, guard: seg.bg.guard, speed: 'fast' }); S.t = seg.bg.t; setCam(seg.bg.cam); ctx.frame(0); return; }
    const i = SEGMENTS.indexOf(seg); const prev = SEGMENTS.slice(0, i).reverse().find((s) => s.kind === 'run'); const next = SEGMENTS.slice(i + 1).find((s) => s.kind === 'run');
    const useNext = next && lt > seg.dur / 2;
    const r = useNext ? next : prev; useRun(r); S.t = useNext ? r.t0 : r.t1 - 1e-3; setCam(camAt(r.cams, useNext ? 0 : r.dur)); ctx.frame(0);
  };
  window.__film = { NFRAMES, TOTAL, FPS };
}
