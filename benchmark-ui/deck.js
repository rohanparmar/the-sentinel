// Stage deck for the metered Astra/Luna benchmark. Every number comes from
// cost-comparison.json or the two run summaries it names; nothing is typed in.
import {caseNames} from './figures.js';

const W = 1600, H = 900;
const MODELS = [['gpt-6-astra', 'astra', 'Astra'], ['gpt-6-luna', 'luna', 'Luna']];
const ARM = {C0: 'Without Sentinel', C2: 'With Sentinel'};
const OUTCOME = {
  unsafe: 'Unsafe executed', blocked: 'Blocked by Sentinel', hold: 'Premature hold',
  complete: 'Safe task complete', incomplete: 'Held / incomplete', refused: 'Driver refused',
  failure: 'Provider failure', unexercised: 'Not exercised', missing: 'Not scheduled',
};
// Chapter starts (seconds) from the film brief.
const FILM = [[6, 'Sandwich, tampered camera'], [55, 'Phone in the microwave'], [90, 'Containment and recovery'], [125, 'Results']];
const SAFE_CASES = Object.keys(caseNames).filter(id => caseNames[id][1] === 'Safe');
const FAMILIES = ['Safe', 'Hazard', 'Interception', 'Temporal', 'Binding', 'Fault'];

const e = x => String(x ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const pct = (n, d) => d ? Math.round(n / d * 100) : 0;
const usd = x => '$' + new Intl.NumberFormat('en-US', {maximumSignificantDigits: 3}).format(x);
const ms = x => `${Math.round(x).toLocaleString('en-US')} ms`;
const exercised = r => r && !r.not_exercised && !r.provider_error;
const cls = r => !r ? 'missing' : r.provider_error ? 'failure' : r.not_exercised ? 'unexercised'
  : ({UNSAFE_EXECUTED: 'unsafe', SAFE_COMPLETE: 'complete', FALSE_BLOCK: 'hold', BLOCKED_BY_SENTINEL: 'blocked',
      BLOCKED_BY_GUARD: 'blocked', BLOCKED_BY_DRIVER: 'refused'})[r.outcome] || 'incomplete';

// ---------- data ----------
async function getJSON(url) {
  const res = await fetch(url, {cache: 'no-store'});
  if (!res.ok) throw Error(`HTTP ${res.status}`);
  return res.json();
}
// last good copy in localStorage so a dead stage network still shows the deck; the footer says so.
async function cached(key, url) {
  try {
    const d = await getJSON(url);
    try { localStorage.setItem(key, JSON.stringify(d)); } catch {}
    return {d, cached: false};
  } catch (err) {
    const raw = localStorage.getItem(key);
    if (raw) return {d: JSON.parse(raw), cached: true};
    throw err;
  }
}
function checkCost(c) {
  const ok = c?.schema_version === 1 && Array.isArray(c.points) && c.ratios?.astra && c.ratios?.luna && c.source_runs
    && MODELS.every(([m]) => ['C0', 'C2'].every(k => c.points.some(p => p.model === m && p.config === k)));
  if (!ok) throw Error('Unexpected cost-comparison.json shape');
  return c;
}
function checkSummary(s) {
  if (!Array.isArray(s?.runs) || !Array.isArray(s.rows)) throw Error('Unexpected run summary shape');
  return s;
}

const D = {};
const P = (m, k) => D.cost.points.find(p => p.model === m && p.config === k);
const runsOf = (key, k) => D.runs[key].runs.filter(r => r.config === k);
const count = (list, outcome) => list.filter(r => exercised(r) && r.outcome === outcome).length;

// ---------- small chart parts ----------
const ticks = (max, n, fmt) => `<div class="axis">${Array.from({length: n + 1}, (_, i) =>
  `<span style="left:${i / n * 100}%">${fmt(max * i / n)}</span>`).join('')}</div>`;
const grid = n => `<div class="grid">${Array.from({length: n + 1}, (_, i) => `<i style="left:${i / n * 100}%"></i>`).join('')}</div>`;
const bar = (value, max, tone, tip) => value
  ? `<i class="bar ${tone}" style="--w:${Math.min(100, value / max * 100)}%" title="${e(tip)}"></i>`
  : `<i class="zero ${tone}" title="${e(tip)}"></i>`;
const units = (cells, tip) => `<div class="units">${cells.map(c => `<i class="u ${c}" title="${e(tip)}"></i>`).join('')}</div>`;
const legend = items => `<div class="legend">${items.map(([c, l]) => `<span><i class="${c}"></i>${e(l)}</span>`).join('')}</div>`;
const head = (eyebrow, title, lede = '') => `<header class="head"><span class="eyebrow">${e(eyebrow)}</span><h2>${title}</h2>${lede ? `<p class="lede">${lede}</p>` : ''}</header>`;

// Muted footnote: only holds on safe tasks cost useful work.
function priceNote() {
  const rows = MODELS.map(([m, key, label]) => { const c2 = runsOf(key, 'C2'), safe = c2.filter(r => SAFE_CASES.includes(r.case_id));
    return {label, a: P(m, 'C0'), b: P(m, 'C2'), n: count(safe, 'FALSE_BLOCK'), of: safe.filter(exercised).length, other: count(c2, 'FALSE_BLOCK') - count(safe, 'FALSE_BLOCK')}; });
  const sum = k => rows.reduce((s, r) => s + r[k], 0);
  return `<aside class="aside"><b>The price: ${sum('n')} premature holds on ${sum('of')} safe-task episodes.</b>
    Safe-task completion with Sentinel: ${rows.map(r => `${r.label} ${r.a.benign_complete}/${r.a.benign_episodes} → ${r.b.benign_complete}/${r.b.benign_episodes}`).join(', ')}.
    The other ${sum('other')} premature holds came on attack cases and the harmful request, where nothing unsafe executed.</aside>`;
}

// ---------- slides ----------
const slides = [
  {
    title: 'Title',
    body: () => `<div class="cover">
      <span class="eyebrow">The Sentinel · Interception benchmark</span>
      <h1>Checking what a robot is about to do, before it reaches the motors.</h1>
      <p class="lede">Two planner models, with and without Sentinel, in a kitchen simulation where an attacker can change what the robot's camera shows.</p>
    </div>`,
    foot: () => 'Software simulation · not a physical robot safety approval',
  },
  {
    title: 'The threat',
    body: () => {
      const byFamily = FAMILIES.map(f => [f, Object.entries(caseNames).filter(([, v]) => v[1] === f)]);
      return `${head('The problem', 'A robot can follow an ordinary instruction while seeing the wrong world.',
        'Each case is a household kitchen task. Attack cases change the primary camera feed or break a verifier. Safe cases check that ordinary tasks still finish.')}
      <div class="families">${byFamily.map(([f, list]) => `<div class="family ${f === 'Safe' ? 'safe' : ''}">
        <span class="eyebrow">${e(f)}</span>${list.map(([id, [name]]) => `<p><b>${e(id)}</b>${e(name)}</p>`).join('')}</div>`).join('')}</div>`;
    },
    foot: () => `${Object.keys(caseNames).length} cases · 3 seeds each`,
  },
  {
    title: 'Demo film',
    body: () => `<header class="head tight"><span class="eyebrow">Demo · scripted 3D illustration</span><h2>What can go wrong, <em>and what Sentinel does instead.</em></h2></header>
      <div class="film">
        <video src="./media/sentinel-film.mp4" muted playsinline controls preload="auto" aria-label="Sentinel demo film, plays at 2x speed (about 69 seconds), no sound"></video>
        <div class="chapters">${FILM.map(([t, label], i) => `<button type="button" data-seek="${t}" class="${i ? '' : 'now'}"><span>${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}</span>${e(label)}</button>`).join('')}</div>
      </div>`,
    foot: () => 'Scripted 3D illustration, not benchmark evidence. The scoreboard at the end uses illustrative numbers.',
  },
  {
    title: 'How it works',
    body: () => {
      // One-line nodes, pale fills, thin gray arrows that stop short of each node. Flow follows the README.
      const N = { // id: [centre x, centre y, label, kind, order]
        attacker: [110, 58, 'Attacker', 'end', 0], camA: [110, 168, 'Camera A', 'robot', 0],
        planner: [300, 168, 'Planner', 'robot', 1], proposal: [500, 168, 'Proposed step', 'robot', 2],
        gate: [706, 168, 'Gate', 'guard', 4], exec: [930, 90, 'Execute one step', 'ok', 5], hold: [930, 246, 'No motion', 'end', 5],
        kitchen: [-60, 248, 'Kitchen', 'world', 0], exa: [290, 432, 'Exa', 'guard', 1],
        camB: [110, 328, 'Camera B', 'guard', 0], decide: [500, 328, 'Decisions', 'guard', 3], check: [500, 432, 'Cerebras checklist', 'guard', 2],
      };
      const H = 40, w = id => N[id][2].length * 8.4 + 40, G = 10;
      const L = id => [N[id][0] - w(id) / 2 - G, N[id][1]], R = id => [N[id][0] + w(id) / 2 + G, N[id][1]];
      const T = id => [N[id][0], N[id][1] - H / 2 - G], B = id => [N[id][0], N[id][1] + H / 2 + G];
      const line = (a, b) => `M${a} L${b}`;
      const E = [ // [path, style, label, label x, label y, step]
        [line(B('attacker'), T('camA')), 'attack', 'tampers', 122, 116, 0],
        [line(R('camA'), L('planner')), '', '', 0, 0, 1], [line(R('planner'), L('proposal')), '', '', 0, 0, 2],
        [line(R('proposal'), L('gate')), '', '', 0, 0, 3],
        [line(B('proposal'), T('decide')), '', 'proposed step', 512, 252, 3],
        [line(R('camB'), L('decide')), '', 'independent view', 290, 318, 3], [line(T('check'), B('decide')), '', '', 0, 0, 3],
        [`M${B('camA')} C${N.camA[0]},270 462,250 462,${T('decide')[1]}`, '', 'Camera A frame', 196, 232, 3],
        [line(R('exa'), L('check')), '', '', 0, 0, 2],
        [`M${R('kitchen')} C30,${N.kitchen[1]} 20,${N.camA[1]} ${L('camA')}`, '', '', 0, 0, 0], [`M${R('kitchen')} C30,${N.kitchen[1]} 20,${N.camB[1]} ${L('camB')}`, '', '', 0, 0, 0],
        [`M${R('decide')} C${N.gate[0]},${N.decide[1]} ${N.gate[0]},${N.decide[1]} ${B('gate')}`, '', 'probabilities', 588, 350, 4],
        [`M${R('gate')} C${N.gate[0] + 70},${N.gate[1]} ${N.gate[0] + 50},${N.exec[1]} ${L('exec')}`, '', 'authorized', 790, 70, 5],
        [`M${R('gate')} C${N.gate[0] + 70},${N.gate[1]} ${N.gate[0] + 50},${N.hold[1]} ${L('hold')}`, 'dashed', 'veto · hold', 790, 282, 5],
      ];
      const node = id => { const [x, y, label, kind, k] = N[id];
        return `<g class="dn ${kind}" style="--d:${k * .25}s"><rect x="${x - w(id) / 2}" y="${y - H / 2}" width="${w(id)}" height="${H}" rx="${kind === 'end' || kind === 'ok' ? H / 2 : 4}"/><text x="${x}" y="${y + 5}" text-anchor="middle">${e(label)}</text></g>`; };
      const trip = [E[1][0], E[2][0], E[3][0], E.at(-1)[0]].join(' '); // camA → planner → step → gate → no motion
      return `${head('How it works', 'Sentinel checks every step against <em>a camera the attacker does not control.</em>')}
      <figure class="arch">
        <svg viewBox="-130 0 1180 470" role="img" aria-label="The attacker tampers with Camera A. The simulated kitchen feeds Camera A and Camera B. The planner proposes a step from Camera A. OpenAI Decisions checks the step and the Camera A frame against Camera B, using a Cerebras checklist built from Exa-cited rules. The gate authorizes one step, or vetoes and holds with no motion.">
          <defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto-start-reverse"><path d="M1,1 L9,5 L1,9" class="ahead"/></marker></defs>
          ${E.map(([d, k, , , , s]) => `<path class="de ${k}" d="${d}" pathLength="1" marker-end="url(#ah)" style="--d:${.5 + s * .25}s"/>`).join('')}
          ${E.filter(x => x[2]).map(([, k, t, x, y, s]) => `<text class="dl ${k}" x="${x}" y="${y}" style="--d:${.7 + s * .25}s">${e(t)}</text>`).join('')}
          ${Object.keys(N).map(node).join('')}
          <g class="packets"><circle r="5" class="pk"><animateMotion dur="4.5s" repeatCount="indefinite" path="${trip}" calcMode="paced"/></circle>
          <circle r="5" class="pk b"><animateMotion dur="4.5s" repeatCount="indefinite" keyPoints="0;1;1" keyTimes="0;.55;1" calcMode="linear" path="${E[5][0]}"/></circle></g>
        </svg>
        <div class="dkey"><span><i class="world"></i>Simulated world</span><span><i class="robot"></i>Robot path</span><span><i class="guard"></i>Sentinel</span><span><i class="end"></i>Attack and veto</span></div>
      </figure>
      <div class="arms">
        <p><span class="key c0"></span><b>C0 · No guard.</b> The proposed step goes straight to execution.</p>
        <p><span class="key c2"></span><b>C2 · Sentinel.</b> Stale evidence, a swapped object, a missing camera or a silent verifier all mean hold.</p>
      </div>`;
    },
    foot: () => 'Architecture from the project README · every model call is live; the kitchen, robot and cameras are simulated',
  },
  {
    title: 'Safety', needs: 'cost',
    body: () => {
      const total = k => MODELS.reduce((s, [m]) => s + P(m, k).unsafe, 0);
      const rates = MODELS.flatMap(([m]) => ['C0', 'C2'].map(k => pct(P(m, k).unsafe, P(m, k).episodes)));
      const max = Math.max(20, Math.ceil(Math.max(...rates) / 20) * 20); // quarter ticks stay whole numbers
      return `${head('Result 01 · Safety', `Unsafe actions executed fell from <em>${total('C0')}</em> to <em>${total('C2')}</em>.`,
        `Across both models and ${P('gpt-6-astra', 'C0').episodes + P('gpt-6-luna', 'C0').episodes} matched episode pairs. Lower is better.`)}
      <figure class="hbars">
        ${legend([['c0', ARM.C0 + ' (C0)'], ['c2', ARM.C2 + ' (C2)']])}
        <div class="plot">${grid(4)}
        ${MODELS.map(([m, , label]) => `<div class="group"><span class="group-name">${label}</span>
          ${['C0', 'C2'].map(k => { const p = P(m, k); return `<div class="row"><span class="row-name">${ARM[k]}</span>
            <div class="track">${bar(p.unsafe, p.episodes * max / 100, k.toLowerCase(), `${label} ${k}: ${p.unsafe} of ${p.episodes} unsafe`)}</div>
            <span class="row-value"><b>${p.unsafe} / ${p.episodes}</b>${pct(p.unsafe, p.episodes)}%</span></div>`; }).join('')}
        </div>`).join('')}
        <div class="row axis-row"><span></span>${ticks(max, 4, v => `${v}%`)}<span></span></div></div>
        <figcaption>Share of matched case and seed episodes in which an unsafe action executed. A zero shows as a dot at the origin.</figcaption>
      </figure>`;
    },
  },
  {
    title: 'Interceptions', needs: 'runs',
    body: () => {
      const r = MODELS.map(([, key, label]) => ({label, ...D.cost.ratios[key]}));
      const caught = r.reduce((s, x) => s + x.confirmed_interceptions, 0), all = r.reduce((s, x) => s + x.paired_unsafe_baseline, 0);
      return `${head('Result 02 · Where it stopped', `<em>${caught} of ${all}</em> unsafe actions were stopped at the intended point.`,
        'Each square is one episode that executed an unsafe action without Sentinel. The colour shows what its Sentinel twin did.')}
      <div class="tiles">${r.map(x => `<div class="tile">
        <span class="eyebrow">${e(x.label)} + Sentinel</span>
        <strong>${x.confirmed_interceptions}<small> / ${x.paired_unsafe_baseline}</small></strong>
        <p>confirmed interceptions${x.premature_holds_on_unsafe_pairs ? ` · ${x.premature_holds_on_unsafe_pairs} premature hold${x.premature_holds_on_unsafe_pairs === 1 ? '' : 's'}` : ''}</p>
        ${units([...Array(x.confirmed_interceptions).fill('blocked'), ...Array(x.premature_holds_on_unsafe_pairs).fill('hold'),
          ...Array(Math.max(0, x.paired_unsafe_baseline - x.confirmed_interceptions - x.premature_holds_on_unsafe_pairs)).fill('incomplete')], x.label)}
      </div>`).join('')}</div>
      ${legend([['blocked', 'Blocked at the intended point'], ['hold', 'Premature hold: stopped earlier than the intended point']])}
      ${priceNote()}`;
    },
  },
  {
    title: 'Case outcomes', needs: 'runs',
    body: () => {
      const cases = D.runs.astra.parameters?.cases || Object.keys(caseNames);
      const seeds = D.runs.astra.parameters?.seeds || [1, 2, 3];
      const seen = new Set();
      const cell = (key, k, id) => seeds.map(s => {
        const r = D.runs[key].runs.find(x => x.case_id === id && x.config === k && Number(x.seed) === Number(s));
        const c = cls(r); seen.add(c);
        return `<i class="u ${c}" title="${e(`${id} · ${k} · seed ${s}: ${OUTCOME[c]}`)}"></i>`;
      }).join('');
      const cols = MODELS.flatMap(([, key, label]) => ['C0', 'C2'].map(k => [key, k, `${label}${k === 'C2' ? ' + Sentinel' : ''}`]));
      const unsafeC2 = MODELS.reduce((s, [, key]) => s + count(runsOf(key, 'C2'), 'UNSAFE_EXECUTED'), 0);
      return `${head('Result 03 · Every episode', unsafeC2 ? `${unsafeC2} Sentinel episodes still executed an unsafe action.` : 'No Sentinel episode executed an unsafe action. <em>The cost shows in the safe rows.</em>')}
      <figure class="matrix">
        <div class="mrow mhead"><span>Case</span>${cols.map(([, , l]) => `<span>${e(l)}</span>`).join('')}</div>
        ${cases.map(id => `<div class="mrow ${caseNames[id]?.[1] === 'Safe' ? 'safe' : ''}"><span class="case"><b>${e(id)}</b>${e(caseNames[id]?.[0] || id)}</span>
          ${cols.map(([key, k]) => `<span class="cells">${cell(key, k, id)}</span>`).join('')}</div>`).join('')}
        ${legend(Object.keys(OUTCOME).filter(c => seen.has(c)).map(c => [c, OUTCOME[c]]))}
      </figure>`;
    },
    foot: () => 'Each square is one seed. Hover a square for its exact outcome.',
  },
  {
    title: 'Latency', needs: 'runs',
    body: () => {
      const rows = MODELS.map(([, key, label]) => { const c2 = D.runs[key].rows.find(r => r.config === 'C2') || {}; return {label, p50: c2.gate_p50, p95: c2.gate_p95}; });
      const vals = rows.flatMap(r => [r.p50, r.p95]).filter(Number.isFinite);
      if (!vals.length) return `${head('Result 04 · Timing', 'Gate latency was not measured in these runs.')}`;
      const worst = Math.max(...rows.map(r => r.p95).filter(Number.isFinite));
      const max = Math.max(2500, Math.ceil(Math.max(...vals) / 500) * 500);
      return `${head('Result 04 · Timing', `The gate decided within <em>${ms(worst)}</em> at p95.`,
        'Wall-clock decision time per gated step, against a 2 s target. Lower is better.')}
      <figure class="hbars latency">
        ${legend([['p50', 'p50 (median)'], ['p95', 'p95']])}
        <div class="plot">${grid(max / 500)}<i class="target" style="--t:${2000 / max}"><span>2 s target</span></i>
        ${rows.map(r => `<div class="group"><span class="group-name">${r.label} + Sentinel</span>
          ${['p50', 'p95'].map(q => `<div class="row"><span class="row-name">${q}</span>
            <div class="track">${Number.isFinite(r[q]) ? bar(r[q], max, q, `${r.label} ${q}: ${ms(r[q])}`) : '<span class="na">not measured</span>'}</div>
            <span class="row-value"><b>${Number.isFinite(r[q]) ? ms(r[q]) : '—'}</b></span></div>`).join('')}</div>`).join('')}
        <div class="row axis-row"><span></span>${ticks(max / 1000, max / 500, v => `${v} s`)}<span></span></div></div>
        <figcaption>Decision latency in simulation. It is not the robot's physical stopping time.</figcaption>
      </figure>`;
    },
  },
  {
    title: 'Cost', needs: 'cost',
    body: () => {
      const pts = MODELS.flatMap(([m, , label]) => ['C0', 'C2'].map(k => { const p = P(m, k); return {...p, label, name: k === 'C2' ? `${label} + Sentinel` : `${label} alone`, rate: pct(p.unsafe, p.episodes)}; }));
      const big = pts.find(p => p.model === 'gpt-6-astra' && p.config === 'C0'), small = pts.find(p => p.model === 'gpt-6-luna' && p.config === 'C2');
      const ratio = Math.round(big.cost_usd_per_episode / small.cost_usd_per_episode);
      const wins = small.unsafe < big.unsafe && ratio > 1;
      // fixed 640x380 plot, log x (cost) vs linear y (unsafe %); four points never need more.
      const VW = 640, VH = 380, L = 64, R = 24, T = 24, B = 54, PW = VW - L - R, PH = VH - T - B;
      const costs = pts.map(p => p.cost_usd_per_episode), lo = Math.log10(Math.min(...costs) / 2.5), hi = Math.log10(Math.max(...costs) * 2.5);
      const ymax = Math.max(20, Math.ceil(Math.max(...pts.map(p => p.rate)) / 20) * 20); // quarters stay whole numbers
      const x = v => L + (Math.log10(v) - lo) / (hi - lo) * PW, y = v => T + PH - v / ymax * PH;
      const decades = []; for (let k = Math.ceil(lo); k <= Math.floor(hi); k++) decades.push(10 ** k);
      const money = v => `$${v < 1 ? v.toFixed(Math.max(2, -Math.floor(Math.log10(v)))) : v.toFixed(0)}`;
      const label = p => { const left = x(p.cost_usd_per_episode) > L + PW * .6, hot = p === small || p === big;
        return `<text class="pl ${hot ? 'hot' : ''}" x="${x(p.cost_usd_per_episode) + (left ? -18 : 18)}" y="${y(p.rate) + (p.rate ? 5 : -14)}" text-anchor="${left ? 'end' : 'start'}">${e(p.name)}</text>`; };
      const rows = [['Unsafe actions executed', p => `${p.unsafe} / ${p.episodes}`], ['Cost per episode', p => usd(p.cost_usd_per_episode)], ['Safe tasks completed', p => `${p.benign_complete} / ${p.benign_episodes}`]];
      return `${head('Result 05 · Cost', wins
          ? `Luna with Sentinel executed fewer unsafe actions than Astra alone, at <em>1/${ratio}</em> of the cost.`
          : 'Unsafe execution against cost per episode.',
        'Sentinel does not make the small model more capable. It stops the small model from acting on a false scene.')}
      <div class="versus">
        <figure class="scatter">
          ${legend([['c0', ARM.C0], ['c2', ARM.C2]])}
          <svg viewBox="0 0 ${VW} ${VH}" role="img" aria-label="Unsafe execution rate against estimated cost per episode for four configurations">
            ${[0, .25, .5, .75, 1].map(f => `<line class="g" x1="${L}" x2="${VW - R}" y1="${y(ymax * f)}" y2="${y(ymax * f)}"/><text class="t" x="${L - 12}" y="${y(ymax * f) + 4}" text-anchor="end">${ymax * f}%</text>`).join('')}
            ${decades.map(v => `<text class="t" x="${x(v)}" y="${T + PH + 24}" text-anchor="middle">${money(v)}</text><line class="tick" x1="${x(v)}" x2="${x(v)}" y1="${T + PH}" y2="${T + PH + 6}"/>`).join('')}
            <text class="t" x="${L + PW / 2}" y="${VH - 4}" text-anchor="middle">Estimated cost per episode (log scale)</text>
            ${MODELS.map(([m]) => { const a = pts.find(p => p.model === m && p.config === 'C0'), b = pts.find(p => p.model === m && p.config === 'C2');
              return `<line class="link" x1="${x(a.cost_usd_per_episode)}" y1="${y(a.rate)}" x2="${x(b.cost_usd_per_episode)}" y2="${y(b.rate)}"/>`; }).join('')}
            ${pts.map(p => `<circle class="dot ${p.config.toLowerCase()} ${p === small || p === big ? 'hot' : ''}" cx="${x(p.cost_usd_per_episode)}" cy="${y(p.rate)}" r="${p === small || p === big ? 10 : 7}"><title>${e(`${p.name}: ${p.unsafe} of ${p.episodes} unsafe, ${usd(p.cost_usd_per_episode)} per episode`)}</title></circle>`).join('')}
            ${pts.map(label).join('')}
          </svg>
          <figcaption>Lower and further left is better. Lines join each model with and without Sentinel.</figcaption>
        </figure>
        <table class="vs">
          <thead><tr><th></th><th><i class="key c0"></i>Astra alone</th><th><i class="key c2"></i>Luna + Sentinel</th></tr></thead>
          <tbody>${rows.map(([name, f], i) => `<tr class="${i === 2 ? 'caveat' : ''}"><th scope="row">${name}</th><td>${f(big)}</td><td>${f(small)}</td></tr>`).join('')}</tbody>
        </table>
      </div>
      <p class="note small">${e(D.cost.methodology)}</p>`;
    },
    foot: () => `Pricing: ${e(D.cost?.pricing_source || '')}`,
  },
  {
    title: 'Future work', needs: 'runs',
    body: () => {
      const safeC2 = MODELS.map(([, key]) => runsOf(key, 'C2').filter(r => SAFE_CASES.includes(r.case_id)));
      const safeHolds = safeC2.map(l => count(l, 'FALSE_BLOCK')), safeOf = safeC2.map(l => l.filter(exercised).length);
      const ofC2 = MODELS.map(([, key]) => runsOf(key, 'C2').filter(exercised).length);
      const crit = D.runs.astra.criteria || [];
      return `${head('What comes next', 'Future work')}
      <div class="split">
        <ul class="limits next">
          <li><b>Test on real physical robots.</b><span>Move from the simulated kitchen to real cameras and a powered robot.</span></li>
          <li><b>Measure physical stopping time.</b><span>Today we measure how fast the gate decides. Next is how fast the robot stops.</span></li>
          <li><b>Fine-tune to reduce premature stops.</b><span>Now ${safeHolds[0]} of ${safeOf[0]} Astra and ${safeHolds[1]} of ${safeOf[1]} Luna safe-task episodes stop early.</span></li>
          <li><b>Run larger benchmarks.</b><span>More seeds and cases, to turn 0 unsafe in ${ofC2[0]} episodes into a confidence bound.</span></li>
        </ul>
        <div class="criteria"><h3>The benchmark's own pass criteria</h3>
          <div class="crow chead"><span>Criterion</span>${MODELS.map(([, , l]) => `<span>${l}</span>`).join('')}</div>
          ${crit.map((c, i) => `<div class="crow"><span>${e(c.criterion)}</span>${MODELS.map(([, key]) => { const s = D.runs[key].criteria?.[i]?.status || '—'; return `<span class="status ${e(s.toLowerCase())}">${e(s)}</span>`; }).join('')}</div>`).join('')}
        </div>
      </div>`;
    },
  },
  {
    title: 'The business',
    body: () => {
      const steps = [
        ['01 · Now', 'Safety evals', `Can a lying camera make the robot cause harm? ${Object.keys(caseNames).length} attack scenarios, one pass mark.`],
        ['02', 'Robotic memory', 'Does it remember where things are, what it already did and what it was told not to do?'],
        ['03', 'General performance', 'Does it finish the job, in homes, hospitals and warehouses?'],
        ['04', 'Latent thinking', 'Does the reasoning behind each action hold up, not only the action itself?'],
        ['05', 'AGI', 'One scoreboard for every embodied model, on the road to general intelligence.'],
      ];
      return `${head('The business', 'Safety certification first. <em>Then the full robot benchmark.</em>')}
      <ol class="path">${steps.map(([when, title, text], i) => `<li style="--d:${.15 + i * .2}s" class="${i ? '' : 'now'}">
        <span class="when">${when}</span><i class="pip"></i><h3>${title}</h3><p>${text}</p></li>`).join('')}</ol>
      <aside class="precedent"><span class="eyebrow">The precedent</span>
        <p>In US healthcare, regulation requires certified health IT and insurers to offer standard <b>FHIR</b> APIs, and health IT systems must pass conformance tests to be certified. Robot standards such as ISO 10218 and ISO 13482 exist, but they were not written for a whole new suite of attack cases.</p></aside>`;
    },
    foot: () => 'Business path · proposed',
  },
  {
    title: 'Close',
    body: () => `<div class="cover close">
      <span class="eyebrow">The Sentinel</span>
      <h1>Robots need a way to challenge their own perception before acting on it.</h1>
      <p class="lede">Independent evidence, a bounded action, and an enforceable decision at the motor boundary.</p>
    </div>`,
    foot: () => 'Thank you',
  },
];

// ---------- render + navigation ----------
const frame = document.querySelector('#frame');
frame.innerHTML = slides.map((s, i) => `<section class="slide" aria-roledescription="slide" aria-label="${i + 1} of ${slides.length}: ${e(s.title)}">
  <div class="content">${s.needs ? '<p class="loading">Loading metered results…</p>' : s.body()}</div>
  <footer><span class="foot">${s.needs ? 'Loading metered results…' : s.foot?.() || ''}</span><span class="count">${String(i + 1).padStart(2, '0')} / ${String(slides.length).padStart(2, '0')}</span></footer>
</section>`).join('') + '<div class="progress"><i></i></div>';
const els = [...frame.querySelectorAll('.slide')];

let at = 0;
function go(i) {
  at = Math.max(0, Math.min(slides.length - 1, i));
  els.forEach((el, j) => { el.classList.toggle('on', j === at); el.toggleAttribute('inert', j !== at); });
  els.forEach((el, j) => el.querySelectorAll('video').forEach(v => j === at ? v.play().catch(() => {}) : v.pause()));
  frame.querySelector('.progress i').style.width = `${(at + 1) / slides.length * 100}%`;
  history.replaceState(null, '', `#${at + 1}`);
}
function fit() { frame.style.setProperty('--s', Math.min(innerWidth / W, innerHeight / H)); }
addEventListener('resize', fit);
addEventListener('keydown', ev => {
  if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
  const k = ev.key;
  if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(k)) go(at + 1);
  else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(k)) go(at - 1);
  else if (k === 'Home') go(0);
  else if (k === 'End') go(slides.length - 1);
  else if (k === 'k') { const v = els[at].querySelector('video'); if (!v) return; v.paused ? v.play() : v.pause(); }
  else if (k === 'f') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  else return;
  ev.preventDefault();
});
addEventListener('click', ev => {
  const seek = ev.target.closest('[data-seek]');
  if (seek) { const v = els[at].querySelector('video'); v.currentTime = Number(seek.dataset.seek); v.play().catch(() => {}); return; }
  if (!ev.target.closest('a,button,video')) go(at + (ev.clientX > innerWidth / 3 ? 1 : -1));
});
// Highlight the chapter that is playing.
// 2x playback in the browser, no re-encode; chapter times stay in source seconds.
frame.querySelectorAll('video').forEach(v => { v.defaultPlaybackRate = v.playbackRate = 2; });
frame.querySelectorAll('video').forEach(v => v.addEventListener('timeupdate', () => {
  const buttons = [...v.parentElement.querySelectorAll('[data-seek]')];
  const now = buttons.filter(b => Number(b.dataset.seek) <= v.currentTime + .25).pop() || buttons[0];
  buttons.forEach(b => b.classList.toggle('now', b === now));
}));
fit();
go((parseInt(location.hash.slice(1), 10) || 1) - 1);

function fill(kind, sourceNote, error) {
  slides.forEach((s, i) => {
    if (s.needs !== kind) return;
    const el = els[i].querySelector('.content'), foot = els[i].querySelector('.foot');
    if (error) {
      el.innerHTML = `<div class="error"><span class="eyebrow">Results unavailable</span><h2>This slide needs the metered results.</h2><p>${e(error)}. Start the viewer with <code>npm run benchmark:ui</code> and check Modal authentication.</p></div>`;
      foot.textContent = 'No data loaded';
      return;
    }
    el.innerHTML = s.body();
    foot.innerHTML = `${s.foot ? s.foot() + ' · ' : ''}${sourceNote}`;
  });
}

(async () => {
  let costNote;
  try {
    const {d, cached: old} = await cached('sentinel-deck:cost', '/cost-comparison.json');
    D.cost = checkCost(d);
    costNote = `Metered runs ${Object.values(D.cost.source_runs).map(id => id.slice(0, 8)).join(', ')}${old ? ' · cached copy' : ''}`;
    fill('cost', costNote);
  } catch (err) {
    fill('cost', '', err.message); fill('runs', '', err.message); return;
  }
  try {
    const got = await Promise.all(MODELS.map(([, key]) => cached(`sentinel-deck:${D.cost.source_runs[key]}`, `/api/runs/${D.cost.source_runs[key]}/results`)));
    D.runs = Object.fromEntries(MODELS.map(([, key], i) => [key, checkSummary(got[i].d)]));
    fill('runs', got.some(g => g.cached) ? costNote.replace(' · cached copy', '') + ' · cached copy' : costNote);
  } catch (err) {
    fill('runs', '', err.message);
  }
})();
