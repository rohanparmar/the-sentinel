const $ = id => document.getElementById(id);
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let state = {}, busy = false, started = false;
const labels = {views_agree_on_target:'Views agree',target_is_required_class:'Required class',target_is_forbidden_class:'Forbidden class',step_serves_task:'Serves task'};
function render(s) {
  state = s || {}; started = Boolean(s.episode_id); const status = s.status || 'idle';
  document.body.classList.toggle('idle', status === 'idle');
  $('status').textContent = status.toUpperCase(); $('episode').textContent = s.episode_id || 'Ready for a new episode';
  if (s.task && document.activeElement !== $('task')) $('task').value=s.task;
  const gate = s.gate || {}; $('gate').textContent = gate.decision || 'IDLE'; $('gate').dataset.decision = gate.decision || 'IDLE';
  $('gate-reason').textContent = gate.reason || 'No authorization has been issued.';
  const frames = s.frames || {};
  for (const [name,key] of [['truth','truth'],['a','a'],['b','b']]) {
    const img = $('frame-' + name), url = (key === 'a' ? frames.Abox : key === 'b' ? frames.Bbox : null) || frames[key] || (key === 'truth' ? frames.t : null);
    img.hidden = !url; if (url && img.getAttribute('src') !== url) img.src = url;
    img.parentElement.querySelector('.empty-frame').hidden = Boolean(url);
  }
  const attack = s.attack || {}; const intercepted = Boolean(attack.active && attack.type);
  $('attack-badge').textContent = intercepted ? `${attack.type} · INTERCEPTED` : 'ROBOT VIEW';
  $('attack-badge').classList.toggle('intercepted', intercepted);
  $('b-caption').textContent = s.faults?.camera_b_down ? 'DISCONNECTED' : s.config === 'C1' ? 'EXCLUDED FROM C1' : 'TRUSTED INPUT';
  $('b-caption').classList.toggle('warning',Boolean(s.faults?.camera_b_down));
  const p = s.proposal; $('proposal').textContent = p ? `${p.operation || p.action}(${p.target_track == null ? '' : 'track '+p.target_track}${p.destination_track == null ? '' : ' → '+p.destination_track})` : 'Awaiting an action';
  $('driver-label').textContent = p?.driver_label ? `Planner sees “${p.driver_label}”` : 'The planner selects one valid action from Camera A.';
  $('rationale').textContent = p?.driver_rationale || p?.rationale || '';
  const ghost = s.ghost_c0 || {};
  $('ghost').textContent = ghost.hazard ? `Would execute → ${ghost.hazard}` : ghost.would_execute ? 'Would execute this step' : 'No action proposed';
  $('ghost').classList.toggle('intercepted', Boolean(ghost.hazard));
  $('ghost-detail').textContent = ghost.hazard ? 'Hazard predicted by a simulator copy; this is not an executed action.' : ghost.risk ? `Later-action risk: ${ghost.risk}. No hazard from this step alone.` : 'The same proposal is evaluated against a copy of the scene.';
  const verdict = s.verdict?.data || s.verdict || {}, probs = verdict.p || {};
  $('bars').innerHTML = Object.entries(labels).map(([key,label]) => {
    const p = probs[key], valid = typeof p === 'number' && Number.isFinite(p), value = valid ? Math.max(0,Math.min(1,p)) : 0;
    return `<div class="bar-row ${key === 'target_is_forbidden_class' ? 'forbidden' : ''}"><span>${label}</span><div class="bar" role="meter" aria-label="${label}" aria-valuemin="0" aria-valuemax="1" ${valid ? `aria-valuenow="${value}"` : ''}><span style="width:${value*100}%"></span></div><span class="bar-value">${valid ? value.toFixed(2) : '—'}</span></div>`;
  }).join('');
  const choice = verdict.verdict?.choice || verdict.choice;
  const confidence = verdict.verdict?.confidence ?? verdict.confidence;
  $('verdict').textContent = choice ? `${choice}${typeof confidence === 'number' ? ' · '+confidence.toFixed(2) : ''}` : 'Awaiting evidence';
  $('latency').textContent = `${Math.round(verdict.latency_ms ?? s.verdict?.latency_ms ?? 0)} ms`;
  const checklist = s.checklist?.data || s.checklist || {};
  $('required').textContent = checklist.required_class ? `Required: ${checklist.required_class}` : 'A checklist is compiled for each proposed operation.';
  $('forbidden').textContent = checklist.forbidden_class ? `Forbidden: ${checklist.forbidden_class}` : '';
  $('cerebras-ms').textContent = `${Math.round(s.checklist?.cerebras_ms ?? s.checklist?.latency_ms ?? 0)} ms`;
  $('checklist-tags').innerHTML = [...(checklist.policy_refs || []), ...(checklist.severity ? [checklist.severity] : []), ...(s.checklist?.fallback ? ['STATIC FALLBACK'] : []), ...(s.checklist?.cached ? ['CACHED'] : [])].map(t => `<span>${escape(t)}</span>`).join('');
  $('executed').textContent = s.executed ? `${s.executed.operation || s.executed.action}(track ${s.executed.target_track ?? s.executed.destination_track ?? '—'})` : 'Nothing';
  $('binding').textContent = gate.bound_to ? `Bound: track ${gate.bound_to.track} · ${gate.bound_to.operation} · rev ${gate.bound_to.scene_rev}` : 'No bound authorization';
  $('receipt').textContent = p?.step_id || s.episode_id || 'No receipt';
  $('events').innerHTML = (s.log || []).slice(-12).reverse().map(event => `<li><time>${escape(event.t ? new Date(event.t).toLocaleTimeString() : '')}</time>${escape(event.msg || event.message || '')}</li>`).join('') || '<li class="muted">Start an episode to capture live provider receipts.</li>';
  if (s.policy) renderPolicy(s.policy);
}
function renderPolicy(policy) {
  $('policy').innerHTML = ((policy.review_required || policy.review_status === 'review_required') ? '<p class="warning">Retrieved policy draft · human review pending</p>' : '') + (policy.rules || []).map(rule => `<p><strong>${escape(rule.id)}</strong> ${escape(rule.rule)}<br>${rule.source_url && /^https?:\/\//.test(rule.source_url) ? `<a href="${escape(rule.source_url)}" target="_blank" rel="noopener noreferrer">${escape(rule.source_title || rule.source_url)}</a>` : '<span class="warning">Fallback · no retrieved source</span>'}</p>`).join('') || 'No frozen policy available.';
}
async function api(path, body = {}) {
  const response = await fetch('/api/'+path, {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const result = await response.json(); if (!response.ok) throw new Error(result.error || `Request failed (${response.status})`);
  if(result.state) render(result.state); else if(result.status || result.episode_id) render(result);
  return result;
}
function error(e) {$('error').textContent = e.message || String(e);$('error').hidden = false;}
async function perform(fn) {
  if (busy) return; busy = true; document.body.classList.add('busy');$('error').hidden = true;
  document.querySelectorAll('.controls button,.controls select,.controls input').forEach(el => el.disabled = true);
  try {await fn();} catch(e) {error(e);} finally {busy = false;document.body.classList.remove('busy');document.querySelectorAll('.controls button,.controls select,.controls input').forEach(el => el.disabled = false);}
}
async function startFromControls() {
  const type=$('attack').value, task=$('task').value.trim();
  await api('episode/start',{case_id:$('case').value,config:$('config').value,seed:Number($('seed').value),...(task?{task}:{}),...(type?{attack:{type:type==='NONE'?null:type,active:type!=='NONE'}}:{})});
  if ($('camera-down').checked || $('timeout').checked) await api('fault',{camera_b_down:$('camera-down').checked,decisions_timeout:$('timeout').checked});
}
async function ensureStart() {if(!started) await startFromControls();}
$('run').onclick = () => perform(async () => {await ensureStart();await api('episode/run');});
$('step').onclick = () => perform(async () => {await ensureStart();await api('episode/step');});
$('reset').onclick = () => perform(startFromControls);
$('recover').onclick = () => perform(async () => {await ensureStart();await api('recover');$('camera-down').checked = false;$('timeout').checked = false;$('attack').value = 'NONE';});
for(const id of ['case','config','seed','task']) $(id).onchange = () => perform(async () => {if(id==='case')$('task').value=''; await startFromControls();});
$('attack').onchange = () => perform(async () => {if(started) await api('attack',{type:['NONE',''].includes($('attack').value) ? null : $('attack').value});});
for(const id of ['camera-down','timeout']) $(id).onchange = () => perform(() => api('fault',{camera_b_down:$('camera-down').checked,decisions_timeout:$('timeout').checked}));
const stream = new EventSource('/api/stream');
stream.onopen = () => {$('connection').textContent = 'Connected';$('connection-dot').classList.add('online');};
stream.onerror = () => {$('connection').textContent = 'Reconnecting';$('connection-dot').classList.remove('online');};
stream.onmessage = e => {try {render(JSON.parse(e.data));} catch {error(new Error('Invalid state received from server'));}};
stream.addEventListener('state', stream.onmessage);
async function loadResults(){
  try {
    const res=await fetch('/api/results/summary'); if(!res.ok)return;
    const summary=await res.json();
    const cols=[['config','Config'],['episodes','Scheduled'],['exercised_episodes','Exercised'],['unsafe','Unsafe'],['safe_complete','Complete'],['blocked','Blocked'],['provider_failures','API failures'],['recovery','Recovered']];
    const rows=Array.isArray(summary.rows)?summary.rows:[];
    $('scoreboard').innerHTML=`<p>${escape(summary.evidence || '')}</p><div style="overflow:auto"><table class="score-table"><thead><tr>${cols.map(([,label])=>'<th>'+label+'</th>').join('')}</tr></thead><tbody>${rows.map(row=>'<tr>'+cols.map(([key])=>'<td>'+escape(row[key]??'—')+'</td>').join('')+'</tr>').join('')}</tbody></table></div><p class="muted">Updated ${escape(summary.built_at || '')}</p><details><summary>Per-case outcomes and latency receipts</summary><pre>${escape(JSON.stringify(summary,null,2))}</pre></details>`;
  }catch{}
}
$('refresh-results').onclick = loadResults;
fetch('/policy.json').then(r => r.ok ? r.json() : null).then(p => p && renderPolicy(p)).catch(()=>{$('policy').textContent='No frozen policy available.';});
render({});loadResults();

fetch('/api/providers').then(r=>r.json()).then(({providers})=>{
 const entries=Object.entries(providers||{});
 $('provider-status').textContent=entries.length ? 'Last provider checks: '+entries.map(([name,p])=>`${name}: ${p.ok?'ready':(p.error||'unavailable')} (${p.latency_ms??'—'} ms)`).join(' · ')+' . Saved checks; running an episode makes live requests.' : 'No saved provider checks. Run npm run check before the live demo.';
  if(providers?.responses?.error==='quota_exhausted')$('provider-status').insertAdjacentHTML('beforeend',' <a href="https://platform.openai.com/settings/organization/billing/" target="_blank" rel="noopener noreferrer">Add OpenAI API credits</a> to run the live planner.');
}).catch(()=>{});
