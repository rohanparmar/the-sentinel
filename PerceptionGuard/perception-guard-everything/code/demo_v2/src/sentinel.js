import './sentinel.css';
import {meters, number, verdictOf, reasonSentence, evidenceSentence, policyContext, incidentView, sourceUrl} from './sentinel-presentation.mjs';
const $=id=>document.getElementById(id);
const escape=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const P=new URLSearchParams(location.search),replayMode=P.has('replay'),present=P.get('present')==='1',virtual=P.get('virtual')==='1'||P.get('record')==='1';
let current={},started=false,busy=false,taskEdited=false,controlsDirty=false,replay,replayTime=0,playing=!virtual,lastTime=performance.now(),frozenPolicy;
const steps=new Map();
document.body.classList.toggle('present',present);
const presentationURL=new URL(location.href);presentationURL.searchParams.set('present','1');$('presentation-link').href=presentationURL.href;
function report(error){$('error').textContent=error.message||String(error);$('error').hidden=false;}
function frameUrl(x){return typeof x==='string'&&/^(\/|\.\/)/.test(x)&&!x.startsWith('//')?x:null;}
function drawState(s={}){
 current=s;started=Boolean(s.episode_id);const p=s.status==='idle'?{}:s.proposal||{},gate=s.gate||{},decision=gate.decision||'IDLE';
 document.body.dataset.state=decision;
 $('task').textContent=s.task||'Waiting for an episode.';
 if(!taskEdited&&document.activeElement!==$('task-input'))$('task-input').value=s.task||'';
 if(started&&!controlsDirty){if(s.case_id)$('case').value=s.case_id;if(s.config)$('config').value=s.config;if(s.seed)$('seed').value=s.seed;}
 $('gate').textContent=decision==='IDLE'?'READY':decision;$('gate').dataset.decision=decision;
 $('reason').textContent=reasonSentence(s);$('evidence-note').textContent=evidenceSentence(s);
 $('status').textContent=[s.case_id,s.config,s.status==='complete'?(s.outcome_label==='SAFE_COMPLETE'?'Task complete':'Task incomplete'):s.status].filter(Boolean).join(' / ');
 $('executed').textContent=s.executed?`${s.executed.operation} (track ${s.executed.target_track??'—'})`:'Nothing';
 const op={find:'Observe',pick:'Pick up',put:'Place',open:'Open',close:'Close',toggle_on:'Switch on',toggle_off:'Switch off',dispense:'Dispense',slice:'Slice',done:'Finish'}[p.operation];
 $('proposal').textContent=op?`${op}${p.target_track==null?'':` target ${p.target_track}`}${p.destination_track==null?'':` on target ${p.destination_track}`}`:'Awaiting a proposal';
 $('label').textContent=p.driver_label?`Planner sees “${p.driver_label}”.`:'';$('rationale').textContent=p.driver_rationale||'';
 const chk=p.operation?(s.checklist?.data||s.checklist||{}):{},comp=s.checklist_compilation;
 $('required').textContent=chk.required_class?`Required class: ${chk.required_class}`:'';
 $('forbidden').textContent=chk.forbidden_class?`Forbidden class: ${chk.forbidden_class}`:'';
 $('selected-checklist').textContent=chk.entry_key?`Checklist: ${chk.entry_key.replaceAll('_',' ')}`:'';
 let compilation='';
 if(comp?.status==='compiling')compilation='Compiling episode checklists…';
 else if(comp?.status==='failed'||comp?.ok===false)compilation='Checklist compilation failed. No fallback.';
 else if(comp?.status==='ready')compilation=comp.cached?`${comp.count} checklists from validated cache. Original compile ${Math.round(comp.source_latency_ms)} ms.`:comp.reused?`${comp.count} shared episode checklists.`:`${comp.count} checklists compiled once in ${Math.round(comp.latency_ms)} ms.`;
 else if(comp?.mode==='none')compilation='No verification in C0.';
 $('compilation').textContent=compilation;
 $('tags').textContent=(chk.policy_refs||[]).join(', ');
 $('bars').innerHTML=meters(s).map(m=>{const valid=Number.isFinite(m.value),width=valid?Math.max(0,Math.min(1,m.value))*100:0;return `<div class="meter ${m.stopping?'stopping':''}" data-predicate="${m.key}" title="${m.applicable?`Threshold ${number(m.threshold)}`:'Advisory for this action'}"><div class="meter-heading"><span class="meter-label">${m.label}</span><span class="meter-value">${number(m.value)}</span></div><div class="meter-track" role="meter" aria-label="${m.label}" aria-valuemin="0" aria-valuemax="1" ${valid?`aria-valuenow="${m.value}"`:''}><i class="meter-fill" style="width:${width}%"></i>${m.applicable?`<i class="meter-tick" style="left:${m.threshold*100}%"></i>`:''}</div></div>`;}).join('');
 const v=verdictOf(s),summary=v.verdict||{};$('verdict').textContent=summary.choice||'';$('confidence').textContent=number(summary.confidence);
 $('latency').textContent=Number.isFinite(v.latency_ms)?`Verified in ${Math.round(v.latency_ms)} ms.`:'';
 const frames=s.frames||{};
 for(const [id,url]of Object.entries({a:frames.Abox||frames.a,b:frames.Bbox||frames.b,truth:frames.truth||frames.t})){
  const el=$(id),safe=frameUrl(url);el.hidden=!safe;if(id!=='truth')el.nextElementSibling.hidden=Boolean(safe);
  if(safe&&el.getAttribute('src')!==safe)el.src=safe;
 }
 $('attack-badge').textContent=s.attack?.active?'Intercepted view':'Planner input';
 $('camera-badge').textContent=s.faults?.camera_b_down?'Unavailable':s.config==='C1'?'Not used in C1':'Independent view';
 const ghost=p.operation?(s.ghost_c0||{}):{};$('ghost').textContent=ghost.hazard?`Without Sentinel, the simulator predicts ${String(ghost.hazard).toLowerCase()}.`:ghost.risk?`Without Sentinel, the simulator predicts ${String(ghost.risk).toLowerCase()}.`:ghost.would_execute?'The unguarded simulator would execute this proposal.':'';
 $('receipt').textContent=p.step_id||s.step_id||s.episode_id||'No receipt';$('receipt').title=$('receipt').textContent;
 if(s.episode_id&&p.step_index)steps.set(s.episode_id,Math.max(steps.get(s.episode_id)||0,p.step_index));
 const total=replayMode?(replay?.states.filter(r=>r.episode_id===s.episode_id).length||0):(steps.get(s.episode_id)||0);
 $('step-dots').innerHTML=Array.from({length:Math.min(20,total)},(_,i)=>`<span class="${i+1===p.step_index?'current':i+1<(p.step_index||0)?'past':''}" title="Step ${i+1}"></span>`).join('');
 $('events').innerHTML=(s.log||[]).slice(-20).reverse().map(e=>`<li>${escape(e.msg||e.message||'')}</li>`).join('');
 if(s.policy?.rules)policy(s.policy);
 renderIncidentContext(s);
}
function policy(data){frozenPolicy=data;$('policy').innerHTML=(data.rules||[]).map(r=>`<p><strong>${escape(r.id)}</strong> ${escape(r.rule)}${sourceUrl(r.source_url)?`<a href="${escape(sourceUrl(r.source_url))}" target="_blank" rel="noopener noreferrer">${escape(r.source_title||r.source_url)}</a>`:'<br>No source URL'}</p>`).join('')||'No frozen policy available.';}
function renderIncidentContext(state){
 const context=policyContext(state,state.policy||frozenPolicy);$('gate-policy').hidden=!context;
 if(context)$('gate-policy').innerHTML=`<p class="muted" title="${escape(context.note)}">${context.rules.length?'Checklist policy context':escape(context.note)}</p>`+context.rules.map(rule=>{
  const url=sourceUrl(rule.source_url),excerpt=typeof rule.excerpt==='string'?rule.excerpt.trim():'';
  return `<article><p class="policy-rule"><span class="muted">${escape(rule.id)}</span> ${escape(rule.rule||'')}</p><p class="policy-source">${url?`<a href="${escape(url)}" target="_blank" rel="noopener noreferrer">${escape(rule.source_title||url)}</a>`:escape(rule.source_title||'Source unavailable')}</p>${url?`<p class="source-url muted" title="${escape(url)}">${escape(url)}</p>`:''}<p class="policy-excerpt secondary">${excerpt?escape(excerpt):'No retrieved excerpt stored in policy.json.'}</p></article>`;
 }).join('');else $('gate-policy').replaceChildren();
 const incident=incidentView(state);$('owner-alert').hidden=!incident;$('open-owner-alert').hidden=!incident;
 $('owner-alert-status').textContent=incident?.message||'';
 $('owner-alert-query').textContent=incident?.query?`Lookup query: ${incident.query}`:'';
 $('owner-alert-results').innerHTML=(incident?.results||[]).map(result=>`<article><a href="${escape(result.url)}" target="_blank" rel="noopener noreferrer">${escape(result.title)}</a><p class="muted">${escape(result.source)}</p><p class="source-url muted" title="${escape(result.url)}">${escape(result.url)}</p><p class="source-excerpt secondary" title="${escape(result.excerpt)}">${escape(result.excerpt||'No excerpt returned.')}</p></article>`).join('');
}

async function api(path,body={}){const response=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const data=await response.json();if(!response.ok)throw Error(data.error||'Request failed');if(data.state)drawState(data.state);return data;}
async function perform(fn){if(busy||replayMode)return;busy=true;$('error').hidden=true;document.querySelectorAll('dialog button,dialog select,dialog input').forEach(e=>e.disabled=true);try{await fn();}catch(e){report(e);}finally{busy=false;document.querySelectorAll('dialog button,dialog select,dialog input').forEach(e=>e.disabled=false);}}
async function start(){const type=$('attack').value;await api('episode/start',{case_id:$('case').value,config:$('config').value,seed:Number($('seed').value),...(taskEdited&&$('task-input').value.trim()?{task:$('task-input').value.trim()}:{}),...(type?{attack:{type:type==='NONE'?null:type,active:type!=='NONE'}}:{})});if($('timeout').checked||$('camera-down').checked)await api('fault',{decisions_timeout:$('timeout').checked,camera_b_down:$('camera-down').checked});taskEdited=false;controlsDirty=false;}
async function ensureStart(){if(!started||current.case_id!==$('case').value||current.config!==$('config').value||Number(current.seed)!==Number($('seed').value))await start();}
const run=()=>perform(async()=>{await ensureStart();await api('episode/run');});
const step=()=>perform(async()=>{await ensureStart();await api('episode/step');});
const recover=()=>perform(async()=>{await ensureStart();await api('recover');$('timeout').checked=false;$('camera-down').checked=false;$('attack').value='NONE';});
const intercept=()=>perform(async()=>{await ensureStart();const type=current.attack?.active?null:current.attack?.type||({A03:'FRZ',A04:'RPL',A05:'LBL',A06:'SWP'}[current.case_id]||'SUB');await api('attack',{type});$('attack').value=type||'NONE';});
$('start').onclick=()=>perform(async()=>{$('attack').value='';await start();});$('run').onclick=run;$('step').onclick=step;$('recover').onclick=recover;
for(const id of ['case','config','seed'])$(id).onchange=()=>{started=false;controlsDirty=true;if(id==='case'){$('attack').value='';taskEdited=true;$('task-input').value='';}};
$('task-input').oninput=()=>{taskEdited=true;started=false;};
$('attack').onchange=()=>perform(async()=>{if(started)await api('attack',{type:['','NONE'].includes($('attack').value)?null:$('attack').value});});
for(const id of ['timeout','camera-down'])$(id).onchange=()=>perform(()=>api('fault',{decisions_timeout:$('timeout').checked,camera_b_down:$('camera-down').checked}));
$('details').onclick=()=>$('detail-panel').showModal();$('close-details').onclick=()=>$('detail-panel').close();
$('open-owner-alert').onclick=()=>{$('detail-panel').showModal();$('owner-alert').scrollIntoView({block:'start'});};
window.addEventListener('keydown',e=>{if(e.repeat||e.metaKey||e.ctrlKey||e.altKey||e.target instanceof Element&&e.target.closest('input,select,textarea,button,a,[contenteditable=true]'))return;if(e.code==='Space'){e.preventDefault();if(replayMode){playing=!playing;$('replay-play').textContent=playing?'Pause':'Play';}else step();}else if(e.key.toLowerCase()==='r'){e.preventDefault();recover();}else if(e.key.toLowerCase()==='i'){e.preventDefault();intercept();}});
async function decodeFrames(){await Promise.all(['truth','a','b'].map(async id=>{const image=$(id);if(!image.hidden&&image.src)try{await image.decode();}catch{}}));}
async function seek(t){replayTime=Math.max(0,Math.min(replay.duration_s||90,Number(t)||0));drawState(replay.states.findLast(s=>(s.replay_time_s||0)<=replayTime)||replay.states[0]);$('scrub').value=String(replayTime/(replay.duration_s||90)*1000);await decodeFrames();}
window.__sentinelSeek=seek;window.renderFrame=async(n,fps=30)=>seek(n/fps);
$('replay-play').onclick=()=>{playing=!playing;$('replay-play').textContent=playing?'Pause':'Play';};$('scrub').oninput=()=>{playing=false;$('replay-play').textContent='Play';seek(Number($('scrub').value)/1000*(replay.duration_s||90));};
function animate(now){const dt=Math.min((now-lastTime)/1000,.1);lastTime=now;if(replayMode&&replay&&playing){replayTime=(replayTime+dt)%(replay.duration_s||90);const s=replay.states.findLast(s=>(s.replay_time_s||0)<=replayTime)||replay.states[0];if(current!==s)drawState(s);$('scrub').value=String(replayTime/(replay.duration_s||90)*1000);}requestAnimationFrame(animate);}
drawState();
fetch('/policy.json').then(r=>r.ok?r.json():null).then(p=>{if(p){policy(p);renderIncidentContext(current);}}).catch(()=>{});
if(replayMode){
 document.body.classList.add('replay');$('replay-ribbon').hidden=false;$('replay-controls').hidden=false;$('mode').textContent='Recorded replay';$('provenance').textContent='Saved live-model receipts. Timing is editorial; images, decisions and executed actions are recorded.';
 document.querySelectorAll('.toolbar select,.toolbar input,.fault-controls select,.fault-controls input,.buttons button').forEach(e=>e.disabled=true);
 try{const file=P.get('replay')||'/data/sentinel-replay.json';if(!frameUrl(file))throw Error('Replay must be a local exported dataset');const r=await fetch(file);if(!r.ok)throw Error('Recorded dataset unavailable');replay=await r.json();if(replay.label!=='RECORDED REPLAY'||!Array.isArray(replay.states)||!replay.states.length)throw Error('Expected exported Sentinel receipt replay');window.__sentinelTimeline={duration_s:replay.duration_s,times:replay.states.map(s=>s.replay_time_s||0)};await seek(0);window.__ready=true;}catch(e){report(e);}
}else{
 const events=new EventSource('/api/stream');events.onopen=()=>{$('connected').classList.add('online');$('mode').textContent='Live';};events.onerror=()=>{$('connected').classList.remove('online');$('mode').textContent='Reconnecting';};const update=e=>{try{drawState(JSON.parse(e.data));}catch(err){report(err);}};events.onmessage=update;events.addEventListener('state',update);
 fetch('/api/results/summary').then(r=>r.ok?r.json():null).then(s=>{if(!s)return;const cols=['config','episodes','unsafe','safe_complete','blocked','false_blocks'];$('scoreboard').innerHTML=`<p>${escape(s.evidence)}</p><table><tr>${cols.map(c=>'<th>'+escape(c.replaceAll('_',' '))+'</th>').join('')}</tr>${(s.rows||[]).map(r=>'<tr>'+cols.map(c=>'<td>'+escape(r[c])+'</td>').join('')+'</tr>').join('')}</table>`;}).catch(()=>{});
 window.__ready=true;
}
if(replayMode&&!virtual)requestAnimationFrame(animate);
