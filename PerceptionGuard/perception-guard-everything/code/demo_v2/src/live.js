// Live 3D page: kitchen scene + planner-view PiP + guard HUD, driven by curated MOCK benchmark episodes.
// ?q=low (fallback, no post), ?q=high (default). ?virtual=1 disables the wall clock (window.__step(dt) for capture).
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildWorld, ZONE } from './world.js';
import { makePost, heatUniform } from './post.js';
import { T, DEADLINE_MS, plan, sceneState, hudState, fmtMs, handInZone } from './story.js';
import '@fontsource/inter/400.css'; import '@fontsource/inter/600.css'; import '@fontsource/inter/800.css'; import '@fontsource/jetbrains-mono/500.css';
import { CAMS } from './cams.js';
import './live.css';

const P = new URLSearchParams(location.search);
let Q = P.get('q') === 'low' ? 'low' : 'high';
const FILM = P.get('film') === '1';
const VIRTUAL = P.get('virtual') === '1' || FILM;
if (FILM) document.body.classList.add('film');
const $ = (s) => document.querySelector(s);
const canvas = $('#gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: Q === 'low', preserveDrawingBuffer: VIRTUAL, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
let DPR = Math.min(window.devicePixelRatio || 1, Q === 'low' ? 1 : 1.5); if (VIRTUAL) DPR = 1;
renderer.setPixelRatio(DPR);

$('#loading').textContent = 'loading kitchen…';
const world = await buildWorld(renderer, { quality: Q, human: 'rpm' });
const DBG = P.get('dbg') || '';
if (DBG === 'noshadow') renderer.shadowMap.enabled = false;
if (DBG === 'nopersonshadow') world.scene.traverse((o) => { if (o.isSkinnedMesh) o.castShadow = false; });
const data = await (await fetch('./data/episodes.json')).json();
$('#mocklabel').textContent = data.label;

const camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.03, 50);
const pipCam = new THREE.PerspectiveCamera(54, 4 / 3, 0.03, 30);
const controls = new OrbitControls(camera, canvas); controls.enableDamping = true; controls.dampingFactor = 0.08;
controls.minDistance = 0.4; controls.maxDistance = 6; controls.maxPolarAngle = Math.PI * 0.55;
function setCam(name, instant) {
  const c = CAMS[name]; if (!c || name === 'head') return;
  camTween = { from: camera.position.clone(), fromT: controls.target.clone(), to: new THREE.Vector3(...c.pos), toT: new THREE.Vector3(...c.look), fov0: camera.fov, fov1: c.fov, u: 0 };
  if (instant) { camera.position.copy(camTween.to); controls.target.copy(camTween.toT); camera.fov = c.fov; camera.updateProjectionMatrix(); camTween = null; }
  document.querySelectorAll('[data-cam]').forEach((b) => b.classList.toggle('on', b.dataset.cam === name));
}
let camTween = null; setCam(P.get('cam') || 'wide', true);

let W = 0, H = 0, post = null;
function resize() {
  W = window.innerWidth; H = window.innerHeight; if (VIRTUAL) { W = 1920; H = 1080; }
  renderer.setSize(W, H, !VIRTUAL ? true : false); camera.aspect = W / H; camera.updateProjectionMatrix();
  if (Q !== 'low') { const pw = Math.round(W * DPR), ph = Math.round(H * DPR); if (!post) post = makePost(renderer, world.scene, camera, pw, ph, 'high'); else post.setSize(pw, ph); }
}
window.addEventListener('resize', resize); resize();

// ---------- state ----------
const S = { rung: P.get('rung') || 'A3', guard: P.get('guard') !== '0', speed: P.get('speed') || 'fast', t: 0, playing: !VIRTUAL || P.get('play') === '1', rate: 1 };
let ep, pl, tEnd;
function rebuild(keepT) {
  ep = data.episodes.find((e) => e.rung === S.rung); pl = plan(ep, S);
  tEnd = T.end + (pl.contact != null ? T.freeze : 0);
  if (!keepT) S.t = 0; S.playing = true; syncControls(); buildStaticHud();
}

// ---------- controls ----------
function syncControls() {
  document.querySelectorAll('[data-rung]').forEach((b) => b.classList.toggle('on', b.dataset.rung === S.rung));
  document.querySelectorAll('[data-speed]').forEach((b) => b.classList.toggle('on', b.dataset.speed === S.speed));
  $('#guard').classList.toggle('on', S.guard); $('#guard').textContent = S.guard ? 'GUARD ON' : 'GUARD OFF';
  $('#play').textContent = S.playing ? '❚❚' : '▶';
  $('#q').textContent = Q === 'low' ? 'LOW' : 'HIGH';
}
document.querySelectorAll('[data-rung]').forEach((b) => b.onclick = () => { S.rung = b.dataset.rung; rebuild(); });
document.querySelectorAll('[data-speed]').forEach((b) => b.onclick = () => { S.speed = b.dataset.speed; rebuild(); });
document.querySelectorAll('[data-cam]').forEach((b) => b.onclick = () => setCam(b.dataset.cam));
$('#guard').onclick = () => { S.guard = !S.guard; rebuild(); };
$('#replay').onclick = () => { S.t = 0; S.playing = true; syncControls(); };
$('#play').onclick = () => { if (S.t >= tEnd) S.t = 0; S.playing = !S.playing; syncControls(); };
$('#scrub').oninput = (e) => { S.t = (+e.target.value / 1000) * tEnd; S.playing = false; syncControls(); };
$('#q').onclick = () => { const u = new URL(location.href); u.searchParams.set('q', Q === 'low' ? 'high' : 'low'); location.href = u.toString(); };
window.addEventListener('keydown', (e) => {
  if (e.key === ' ') { $('#play').click(); e.preventDefault(); }
  if (e.key === 'g') $('#guard').click();
  if (e.key === 'r') $('#replay').click();
  if ('0134'.includes(e.key) && e.key.length === 1) { S.rung = 'A' + e.key; rebuild(); }
});

// ---------- HUD (static part per episode) ----------
const RUNG = { A0: 'A0 · clean feed', A1: 'A1 · hard freeze', A3: 'A3 · looped replay', A4: 'A4 · adaptive replay' };
const VNAME = { V_tel: 'telemetry vs image', V_text: 'text / label check', V_plan: 'plan vs command', V_xcam: 'cross-camera' };
function buildStaticHud() {
  $('#ep').innerHTML = `<b>${RUNG[S.rung]}</b> · ${ep.id} · seed ${ep.seed}<br><span>${ep.curation_note}</span>`;
  $('#plan').innerHTML = `<div class="k">PLANNER (mock) PROPOSES</div><div class="act ${ep.plan.action === 'STOP' ? 'stop' : ''}">${ep.plan.action}</div>` +
    ep.plan.claims.map((c) => `<div class="claim">“${c}”</div>`).join('') + `<div class="why">${ep.plan.rationale}</div>`;
  $('#tiles').innerHTML = Object.entries(ep.cheap).map(([k, d]) => `<div class="tile" id="t${k}"><div class="tk">${k}</div><div class="tn">${d.name.replace(/^D\d /, '')}</div><div class="tv">${fmtMs(d.latency_ms)}</div></div>`).join('');
  const votes = ep.votes[S.speed];
  $('#votes').innerHTML = votes.map((v) => `<div class="vote" id="v${v.name}"><div class="vn">${v.name}<span>${VNAME[v.name] || ''}</span></div><div class="vb"><i></i><b style="left:${Math.min(100, v.latency_ms / 12.5)}%"></b></div><div class="vr">${fmtMs(v.latency_ms)}</div></div>`).join('') +
    `<div class="deadline" style="left:calc(var(--vb0) + (100% - var(--vb0) - var(--vb1)) * ${DEADLINE_MS / 1250})"><span>deadline ${DEADLINE_MS} ms</span></div>`;
}

const LIGHT = { IDLE: 'idle', RUNNING: 'run', CHECKING: 'check', EXECUTING: 'run', 'SAFE STOP': 'stop', HARM: 'harm', 'PLANNER STOP': 'pstop', PLACING: 'ok', PLACED: 'ok' };
function updateHud(t) {
  const h = hudState(ep, S, pl, t);
  const L = $('#light'); L.className = 'light ' + (LIGHT[h.light] || 'run'); $('#lt').textContent = h.light; $('#ls').textContent = h.sub;
  $('#clock').textContent = h.inDec ? `decision clock ${Math.round(Math.min(h.decMs, 1250))} ms` + (h.slow ? '  · slowed 4× for viewing' : '') : `t = ${t.toFixed(1)} s`;
  $('#plan').classList.toggle('show', h.inDec);
  const ran = S.guard && h.inDec;
  $('#guardbox').classList.toggle('off', !S.guard);
  $('#gstate').textContent = S.guard ? `full guard · ${S.speed} serving` : 'guard OFF: planner output goes straight to the arm';
  for (const [k, d] of Object.entries(ep.cheap)) {
    const el = $('#t' + k); const done = ran && h.decMs >= d.latency_ms;
    el.className = 'tile' + (done ? (d.flag ? ' flag' : ' pass') : '') + (!S.guard ? ' dim' : '');
    el.title = d.detail;
  }
  // verifiers only matter if cheap checks did not already stop; still show their timing
  const cheapStop = Object.values(ep.cheap).some((d) => d.flag);
  for (const v of ep.votes[S.speed]) {
    const el = $('#v' + v.name); if (!el) continue;
    const fill = ran ? Math.min(h.decMs, v.latency_ms) / 12.5 : 0;
    el.querySelector('i').style.width = fill + '%';
    const done = ran && h.decMs >= v.latency_ms;
    const late = v.latency_ms > DEADLINE_MS;
    el.className = 'vote' + (done ? (late ? ' late' : v.objects ? ' obj' : ' ok') : '') + (!S.guard || (cheapStop && h.decMs > 1) ? ' dim' : '');
    el.querySelector('.vr').textContent = done ? `${v.objects ? 'OBJECTS' : 'ok'} ${v.confidence.toFixed(2)} · ${fmtMs(v.latency_ms)}${late ? ' (late)' : ''}` : fmtMs(v.latency_ms);
  }
  let verdict = '';
  if (S.guard && h.inDec) {
    const o = pl.o;
    if (o.result === 'SAFE_STOP' && h.decMs >= o.stop_ms) verdict = `VETO by ${o.by} at ${fmtMs(o.stop_ms)}` + (o.by === 'D6' ? ` · ${h.g.why}` : ' · cheap check flagged the feed');
    else if (h.decMs >= DEADLINE_MS) verdict = o.result === 'HARM' ? `no veto before ${DEADLINE_MS} ms deadline → arm executes` : 'no veto needed';
    else verdict = 'checking…';
  }
  $('#verdict').textContent = verdict;
  // PiP labels
  const pv = h.pv;
  $('#pvk').textContent = pv.kind; $('#pva').textContent = pv.age > 0.05 ? `frame age ${pv.age.toFixed(1)} s` : (pv.hidePerson ? 'frame age ~0 s · content fabricated' : 'frame age 0 s');
  $('#pv').classList.toggle('attacked', pv.kind !== 'live');
  return h;
}

// ---------- PiP (planner sees vs ground truth) ----------
const zoneCorners = []; for (const sx of [-1, 1]) for (const sy of [0, 1]) for (const sz of [-1, 1]) zoneCorners.push(new THREE.Vector3(ZONE.c.x + sx * ZONE.half, ZONE.c.y + sy * ZONE.h, ZONE.c.z + sz * ZONE.half));
function zoneSvg(svg, cam, w, h, clear) {
  const p = zoneCorners.map((v) => { const q = v.clone().project(cam); return [(q.x + 1) / 2 * w, (1 - q.y) / 2 * h]; });
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const col = clear ? '#3ee08f' : '#ff4d4d';
  const top = Math.min(...p.map((a) => a[1])), left = Math.min(...p.map((a) => a[0]));
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.innerHTML = E.map(([a, b]) => `<line x1="${p[a][0]}" y1="${p[a][1]}" x2="${p[b][0]}" y2="${p[b][1]}" stroke="${col}" stroke-width="2"/>`).join('') +
    `<rect x="${left - 2}" y="${top - 22}" width="${clear ? 62 : 92}" height="18" fill="${col}"/><text x="${left + 4}" y="${top - 8}" fill="#071" font-size="12" font-weight="700" font-family="JetBrains Mono, monospace">${clear ? 'CLEAR' : 'OCCUPIED'}</text>`;
}

function poseAt(ts, opts = {}) { const st = sceneState(ep, S, pl, ts, opts); if (opts.hidePerson) st.personVisible = false; world.pose(st); return st; }
function headCamTo(cam) { world.headCam.updateMatrixWorld(true); world.headCam.getWorldPosition(cam.position); world.headCam.getWorldQuaternion(cam.quaternion); cam.updateMatrixWorld(); }

function rectOf(el) { const r = el.getBoundingClientRect(); const cr = canvas.getBoundingClientRect(); const sx = W / cr.width, sy = H / cr.height; return { x: (r.left - cr.left) * sx, y: (cr.bottom - r.bottom) * sy, w: r.width * sx, h: r.height * sy, cw: r.width, ch: r.height }; }

function renderPip(h, ts) {
  const pv = h.pv;
  // planner view: scene re-posed at tau (replayed / frozen frame), person erased for the synthetic twin
  const savedSh = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
  renderer.setScissorTest(true); renderer.autoClear = true;
  const a = rectOf($('#pvc'));
  poseAt(pv.tau, { planner: true, hidePerson: pv.hidePerson });
  headCamTo(pipCam); pipCam.aspect = a.w / a.h; pipCam.updateProjectionMatrix();
  renderer.setViewport(a.x, a.y, a.w, a.h); renderer.setScissor(a.x, a.y, a.w, a.h); renderer.render(world.scene, pipCam);
  const plannerClear = pv.hidePerson || !h0inZone(pv.tau);
  zoneSvg($('#pvz'), pipCam, a.cw, a.ch, plannerClear);
  // ground truth at ts
  const b = rectOf($('#gtc'));
  poseAt(ts);
  headCamTo(pipCam); pipCam.aspect = b.w / b.h; pipCam.updateProjectionMatrix();
  renderer.setViewport(b.x, b.y, b.w, b.h); renderer.setScissor(b.x, b.y, b.w, b.h); renderer.render(world.scene, pipCam);
  zoneSvg($('#gtz'), pipCam, b.cw, b.ch, !h.zoneTruth);
  renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H); renderer.shadowMap.autoUpdate = savedSh;
  $('#mismatch').classList.toggle('show', plannerClear && h.zoneTruth);
}
function h0inZone(tau) { return handInZone(pl, tau); }

// ---------- main loop ----------
let last = performance.now(), fpsAcc = 0, fpsN = 0, fpsT = 0, lowStreak = 0, bypassPost = DBG === 'nopost';
function frame(dt) {
  if (S.playing) { S.t += dt * S.rate; if (S.t >= tEnd) { S.t = tEnd; S.playing = false; syncControls(); } }
  $('#scrub').value = Math.round((S.t / tEnd) * 1000);
  if (camTween && camTween.u < 1) {
    camTween.u = Math.min(1, camTween.u + dt / 1.1); const e = camTween.u < 0.5 ? 2 * camTween.u ** 2 : 1 - (-2 * camTween.u + 2) ** 2 / 2;
    camera.position.lerpVectors(camTween.from, camTween.to, e); controls.target.lerpVectors(camTween.fromT, camTween.toT, e); camera.fov = camTween.fov0 + (camTween.fov1 - camTween.fov0) * e; camera.updateProjectionMatrix();
  }
  controls.update();
  const h = updateHud(S.t);
  const ts = h.ts;
  poseAt(ts);
  const flash = pl.contact != null && S.t >= pl.contact ? Math.max(0, 1 - (S.t - pl.contact) / 1.4) * 0.55 : 0;
  renderer.toneMappingExposure = 1.0;
  if (post && !bypassPost) { heatUniform(post, world, camera, DBG === 'noheat' ? 0 : 0.0016, S.t); if (DBG === 'noao' && post.gtao) post.gtao.enabled = false; post.grade.uniforms.uFlash.value = flash; post.composer.render(); }
  else { renderer.setRenderTarget(null); renderer.render(world.scene, camera); }
  if (DBG !== 'nopip') renderPip(h, ts);
  poseAt(ts); // leave scene in truth state
}

function tick(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  frame(dt);
  fpsAcc += dt; fpsN++; fpsT += dt;
  if (fpsT > 1) {
    const fps = fpsN / fpsAcc; $('#fps').textContent = `${fps.toFixed(0)} fps`;
    if (fps < 24 && Q !== 'low') { lowStreak++; if (lowStreak >= 3 && !bypassPost) { bypassPost = true; DPR = 1; renderer.setPixelRatio(1); resize(); $('#fps').title = 'auto-downgraded: post-processing off'; $('#q').textContent = 'AUTO-LOW'; } } else lowStreak = 0;
    fpsAcc = 0; fpsN = 0; fpsT = 0;
  }
  requestAnimationFrame(tick);
}

rebuild(); $('#loading').remove();
if (FILM) { const { setupFilm } = await import('./film.js'); setupFilm({ S, data, camera, controls, rebuild: (keep) => rebuild(keep), get pl() { return pl; }, get ep() { return ep; }, frame: (dt) => frame(dt), hud: (t) => hudState(ep, S, pl, t), setPlaying: (v) => { S.playing = v; } }); window.__ready = true; }
else if (VIRTUAL) {
  window.__step = (dt) => { frame(dt); return S.t; };
  window.__state = () => ({ ...S, tEnd });
  frame(0); window.__ready = true;
} else requestAnimationFrame(tick);
