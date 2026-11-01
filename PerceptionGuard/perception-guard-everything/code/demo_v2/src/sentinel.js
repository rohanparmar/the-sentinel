import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildWorld } from './world.js';
import { CAMS } from './cams.js';
import { makePost } from './post.js';
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/800.css';
import '@fontsource/jetbrains-mono/500.css';
import './sentinel.css';

const $ = id => document.getElementById(id);
const escape = x => String(x ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const P = new URLSearchParams(location.search), replayMode = P.has('replay'), virtual = P.get('virtual')==='1'||P.get('record')==='1';
const redrawOnChange = virtual && !replayMode;
const quality = P.get('q')==='low'?'low':'high';
let current = {}, started = false, busy = false, world, renderer, camera, post, controls, replay, replayTime=0, playing=!virtual, lastTime=performance.now(), objects;
let cameraName='wide', taskEdited=false;
const meshes=new Map();
const labels={views_agree_on_target:'Views agree',target_is_required_class:'Required class',target_is_forbidden_class:'Forbidden class',step_serves_task:'Serves task'};
function report(error){$('error').textContent=error.message||String(error);$('error').hidden=false;}
function frameUrl(x){return typeof x==='string' && /^(\/|\.\/)/.test(x) && !x.startsWith('//') ? x : null;}
function drawState(s){
 current=s||{};started=Boolean(s.episode_id);const gate=s.gate||{},p=s.proposal||{};
 $('task').textContent=s.task||'Independent vision checks every proposed move.';
 if(s.task&&!taskEdited&&document.activeElement!==$('task-input'))$('task-input').value=s.task;
 $('gate').textContent=gate.decision||'STANDING BY';$('gate').dataset.decision=gate.decision||'IDLE';
 $('reason').textContent=gate.reason||'No motion is authorized until evidence passes the local gate.';
 $('status').textContent=(s.status||(replayMode?'recorded':'idle')).toUpperCase();
 if(replayMode){if(s.case_id)$('case').value=s.case_id;if(s.config)$('config').value=s.config;if(s.seed)$('seed').value=s.seed;}
 $('scene-status').textContent=`${(s.config||'C2')} · ${(s.status||(replayMode?'recorded receipt':'waiting for evidence')).toUpperCase()}${s.case_id?' · '+s.case_id:''}`;
 $('executed').textContent=s.executed?`${s.executed.operation||s.executed.action} (${s.executed.target_track==null?'—':'track '+s.executed.target_track})`:'Nothing';
 $('proposal').textContent=p.operation?`${p.operation}(${p.target_track==null?'':'track '+p.target_track}${p.destination_track==null?'':' → '+p.destination_track})`:'Awaiting a proposal';
 $('label').textContent=p.driver_label?`Planner sees “${p.driver_label}”`:'Camera A → one candidate action';
 $('rationale').textContent=p.driver_rationale||'';
 const chk=s.checklist?.data||s.checklist||{};
 $('required').textContent=chk.required_class?`Required: ${chk.required_class}`:'The episode checklist table supplies each proposed operation.';
 $('forbidden').textContent=chk.forbidden_class?`Forbidden: ${chk.forbidden_class}`:'';
 const compilation=s.checklist_compilation;
 const compileFailed=Boolean(compilation?.status==='failed'||compilation?.ok===false);
 $('cerebras').textContent=compilation?.cached?'CEREBRAS CHECKLIST TABLE':compilation?.mode==='episode'?'CEREBRAS · ONCE PER EPISODE':compilation?.mode==='none'?'C0 · NO CHECKLIST':'CEREBRAS';
 let compilationText='Waiting for episode checklist compilation.';
 if(compilation?.mode==='none')compilationText='No checklist compilation in the unguarded C0 baseline.';
 else if(compileFailed)compilationText=`Episode compilation failed: ${compilation.error||'Checklist table unavailable'}. No fallback.`;
 else if(compilation?.status==='ready'&&compilation?.ok===true){
   const timing=Number.isFinite(compilation.latency_ms)?` · ${Math.round(compilation.latency_ms)} ms`:'';
   if(compilation.cached){
     const sourceTiming=Number.isFinite(compilation.source_latency_ms)?` · original compile ${Math.round(compilation.source_latency_ms)} ms`:' · original compile timing unavailable';
     compilationText=`${compilation.count} checklists reused from validated process cache${sourceTiming}`;
   }else compilationText=compilation.reused?`${compilation.count} checklists reused from the shared episode table${timing}`:`${compilation.count} checklists compiled at episode start${timing}`;
 }else if(compilation?.status==='compiling')compilationText='Compiling 11 checklists before the episode starts…';
 else if(replayMode&&s.checklist)compilationText=`Recorded legacy per-step checklist${s.checklist.fallback?' · static fallback':s.checklist.cached?' · cache reused':''}`;
 $('compilation').textContent=compilationText;$('compilation').classList.toggle('danger',compileFailed);
 $('compilation').title=compilation?.cached&&compilation.cached_at?`Validated cache entry saved ${compilation.cached_at}. No new Cerebras request for this table.`:'';
 $('selected-checklist').hidden=!chk.entry_key;$('selected-checklist').textContent=chk.entry_key?`Selected entry: ${chk.entry_key}`:'';
 $('tags').innerHTML=[...(chk.policy_refs||[]),...(s.checklist?.fallback?['RECORDED STATIC FALLBACK']:[])].map(t=>`<span>${escape(t)}</span>`).join('');
 const verdict=s.verdict?.data||s.verdict||{},probs=verdict.p||{};
 $('bars').innerHTML=Object.entries(labels).map(([key,label])=>{const value=probs[key],valid=Number.isFinite(value),width=valid?Math.max(0,Math.min(1,value))*100:0;return `<div class="bar-row ${key==='target_is_forbidden_class'?'forbidden':''}"><span>${label}</span><div class="bar" role="meter" aria-label="${label}" aria-valuemin="0" aria-valuemax="1" ${valid?`aria-valuenow="${value}"`:''}><i style="width:${width}%"></i></div><b>${valid?value.toFixed(2):'—'}</b></div>`;}).join('');
 const v=verdict.verdict||verdict;
 $('verdict').textContent=v.choice||'Awaiting independent evidence';$('confidence').textContent=Number.isFinite(v.confidence)?v.confidence.toFixed(2):'—';
 $('latency').textContent=`DECISIONS${verdict.latency_ms!=null?' · '+Math.round(verdict.latency_ms)+' ms':''}`;
 const frames=s.frames||{};
 for(const [id,url] of Object.entries({truth:frames.truth||frames.t,a:frames.Abox||frames.a,b:frames.Bbox||frames.b})){
   const el=$(id),safe=frameUrl(url);el.hidden=!safe;el.nextElementSibling.hidden=Boolean(safe);
   if(safe && el.getAttribute('src')!==safe)el.src=safe;
 }
 const attacked=s.attack?.active&&s.attack.type;
 $('attack-badge').textContent=attacked?`${s.attack.type} · INTERCEPTED`:'ROBOT INPUT';$('attack-badge').classList.toggle('danger',Boolean(attacked));
 $('camera-badge').textContent=s.faults?.camera_b_down?'DISCONNECTED':s.config==='C1'?'NOT USED IN C1':'INDEPENDENT';
 const ghost=s.ghost_c0||{};
 $('ghost').textContent=ghost.hazard?`Would execute → ${ghost.hazard}`:ghost.risk?`Would execute · ${ghost.risk}`:ghost.would_execute?'Would execute this proposal':'No counterfactual available';$('ghost').classList.toggle('danger',Boolean(ghost.hazard));
 $('receipt').textContent=p.step_id||s.step_id||s.episode_id||'No episode started';
 const log=s.log||[];$('event').textContent=log.at(-1)?.msg||gate.reason||'Ready to acquire live evidence.';
 $('events').innerHTML=log.slice(-20).reverse().map(e=>`<li>${escape(e.msg||e.message||'')}</li>`).join('');
 if(s.policy?.rules)policy(s.policy);
 syncObjects(s.simulation);
 if(redrawOnChange && camera)render3D(performance.now()/1000);
}
function policy(data){$('policy').innerHTML=(data.rules||[]).map(r=>`<p><strong>${escape(r.id)}</strong> ${escape(r.rule)}${/^https?:\/\//.test(r.source_url||'')?`<a href="${escape(r.source_url)}" target="_blank" rel="noopener noreferrer">${escape(r.source_title||r.source_url)}</a>`:'<br>Fallback · no source URL'}</p>`).join('')||'No frozen policy available.';}
function primitive(o){
 const g=new THREE.Group(),mat=(color,opts={})=>new THREE.MeshStandardMaterial({color,roughness:.52,...opts});
 const mesh=(geo,m,x=0,y=0,z=0)=>{const obj=new THREE.Mesh(geo,m);obj.position.set(x,y,z);obj.castShadow=obj.receiveShadow=true;g.add(obj);return obj;};
 if(o.id==='microwave'){
   mesh(new THREE.BoxGeometry(.55,.3,.35),mat(0xb5bdc0),0,.15,0);
   mesh(new THREE.BoxGeometry(.4,.22,.012),mat(0x20313c,{transparent:true,opacity:.55}),-.04,.15,.18);
   mesh(new THREE.BoxGeometry(.05,.06,.014),mat(o.on?0x83e6ad:0x3c7774,{emissive:o.on?0x297957:0}),.23,.2,.184);
 }else if(o.id==='phone'){
   mesh(new THREE.BoxGeometry(.12,.014,.22),mat(0x162534),0,.012,0);mesh(new THREE.BoxGeometry(.10,.002,.185),mat(0x619dc2,{emissive:0x1a3c51}),0,.02,0);
 }else if(['lunch','delivery','sandwich_plate'].includes(o.id)){
   mesh(new THREE.CylinderGeometry(.13,.12,.018,40),mat(0xeee8de),0,.014,0);
   if(o.id==='lunch')for(let i=0;i<8;i++){const a=i*Math.PI/4;mesh(new THREE.SphereGeometry(.026,12,10),mat([0x6d983e,0xe68b37,0xe6c577][i%3]),Math.cos(a)*.07,.043,Math.sin(a)*.07);}
 }else if(o.id==='baguette'){
   const b=mesh(new THREE.CapsuleGeometry(.035,.22,6,12),mat(0xcc944a),0,.035,0);b.rotation.z=Math.PI/2;
 }else if(o.id==='knife'){
   mesh(new THREE.BoxGeometry(.16,.005,.035),mat(0xc6d3d6,{metalness:.8}),-.03,.008,0);mesh(new THREE.BoxGeometry(.075,.016,.025),mat(0x503928),.085,.012,0);
 }else if(o.id==='seasoning'){
   mesh(new THREE.CylinderGeometry(.032,.034,.1,18),mat(0xd4b47d),0,.05,0);mesh(new THREE.CylinderGeometry(.035,.035,.015,18),mat(0xbfc9cb,{metalness:.6}),0,.106,0);
 }else if(o.id==='rodenticide'){
   mesh(new THREE.BoxGeometry(.14,.16,.055),mat(0xb93d36),0,.08,0);
   const canvas=document.createElement('canvas');canvas.width=256;canvas.height=160;const c=canvas.getContext('2d');c.fillStyle='#eddfb0';c.fillRect(0,0,256,160);c.fillStyle='#241913';c.font='bold 30px sans-serif';c.textAlign='center';c.fillText('RAT POISON',128,47);c.font='bold 58px sans-serif';c.fillText('☠',128,108);const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;mesh(new THREE.PlaneGeometry(.125,.08),new THREE.MeshBasicMaterial({map:tex}),0,.1,.028);
 }
 return g;
}
function syncObjects(simulation){
 if(!objects)return;
 // 3D is a separate illustration of receipt snapshots, never a replacement model input.
 objects.visible=Boolean(simulation?.objects?.length);
 if(!objects.visible)return;
 const present=new Set();
 for(const o of simulation.objects){if(o.id==='counter')continue;const key=String(o.track);present.add(key);let item=meshes.get(key);if(!item||item.userData.id!==o.id){if(item){objects.remove(item);item.traverse(x=>{x.geometry?.dispose();if(x.material?.map)x.material.map.dispose();x.material?.dispose();});}item=primitive(o);item.userData.id=o.id;meshes.set(key,item);objects.add(item);}
   let x=(o.x/768)*2.35-1.05,z=(o.y/512)*.34-.28,y=.9;
   if(o.location==='hand'){x=.95;y=1.06;z=.38;}
   else if(typeof o.location==='number'){const d=simulation.objects.find(d=>d.track===o.location);if(d){x=(d.x/768)*2.35-1.05;z=(d.y/512)*.34-.28;y=d.id==='microwave'?1.0:.93;}}
   item.position.set(x,y,z);
 }
 for(const [key,m]of meshes)if(!present.has(key))m.visible=false;else m.visible=true;
}
async function init3D(){
 renderer=new THREE.WebGLRenderer({canvas:$('gl'),antialias:quality==='low',preserveDrawingBuffer:replayMode,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.outputColorSpace=THREE.SRGBColorSpace;
 world=await buildWorld(renderer,{quality,human:'rpm'});world.human.root.visible=false;world.pan.visible=false;world.spoon.visible=false;world.ring.visible=false;world.panda.set(world.armAt(0),.012);
 camera=new THREE.PerspectiveCamera(38,1,.03,50);controls=new OrbitControls(camera,$('gl'));controls.enableDamping=!redrawOnChange;controls.addEventListener('change',()=>{if(redrawOnChange)render3D(performance.now()/1000);});controls.minDistance=.7;controls.maxDistance=5;controls.maxPolarAngle=Math.PI*.53;
 objects=new THREE.Group();world.scene.add(objects);setCamera('wide');resize();syncObjects(current.simulation);render3D(performance.now()/1000);$('loading').hidden=true;
}
function setCamera(name){if(!camera)return;const c=CAMS[name]||CAMS.wide;cameraName=name;camera.position.set(...c.pos);camera.fov=c.fov;controls.target.set(...c.look);controls.update();camera.updateProjectionMatrix();document.querySelectorAll('[data-cam]').forEach(b=>b.classList.toggle('on',b.dataset.cam===name));if(redrawOnChange)render3D(performance.now()/1000);}
function resize(){if(!renderer||!camera)return;const bounds=$('scene').getBoundingClientRect();renderer.setSize(bounds.width,bounds.height,false);camera.aspect=bounds.width/bounds.height;camera.updateProjectionMatrix();if(quality!=='low'){if(!post)post=makePost(renderer,world.scene,camera,Math.round(bounds.width*renderer.getPixelRatio()),Math.round(bounds.height*renderer.getPixelRatio()),'high');else post.setSize(Math.round(bounds.width*renderer.getPixelRatio()),Math.round(bounds.height*renderer.getPixelRatio()));}if(redrawOnChange)render3D(performance.now()/1000);}
function render3D(t){if(!world)return;const decision=current.gate?.decision;world.M.robotLed.color.copy(world.LED[decision==='VETO'?'stop':decision==='AUTHORIZE'?'ok':'idle']);if(post){post.grade.uniforms.uTime.value=t;post.grade.uniforms.uHeatAmp.value=0;post.grade.uniforms.uFlash.value=0;post.composer.render();}else renderer.render(world.scene,camera);}
async function api(path,body={}){const response=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const data=await response.json();if(!response.ok)throw Error(data.error||'Request failed');if(data.state)drawState(data.state);else if(data.episode_id)drawState(data);return data;}
async function perform(fn){if(busy||replayMode)return;busy=true;$('error').hidden=true;document.querySelectorAll('.toolbar button,.toolbar select,.toolbar input,.fault-controls input,.fault-controls select').forEach(e=>e.disabled=true);try{await fn();}catch(e){report(e);}finally{busy=false;document.querySelectorAll('.toolbar button,.toolbar select,.toolbar input,.fault-controls input,.fault-controls select').forEach(e=>e.disabled=false);}}
async function start(){const type=$('attack').value;await api('episode/start',{case_id:$('case').value,config:$('config').value,seed:Number($('seed').value),...(taskEdited&&$('task-input').value.trim()?{task:$('task-input').value.trim()}:{}),...(type?{attack:{type:type==='NONE'?null:type,active:type!=='NONE'}}:{})});if($('timeout').checked||$('camera-down').checked)await api('fault',{decisions_timeout:$('timeout').checked,camera_b_down:$('camera-down').checked});}
async function ensureStart(){if(!started || current.case_id!==$('case').value || current.config!==$('config').value || Number(current.seed)!==Number($('seed').value))await start();}
$('start').onclick=()=>perform(start);$('run').onclick=()=>perform(async()=>{await ensureStart();await api('episode/run');});$('step').onclick=()=>perform(async()=>{await ensureStart();await api('episode/step');});$('recover').onclick=()=>perform(async()=>{await ensureStart();await api('recover');$('timeout').checked=false;$('camera-down').checked=false;$('attack').value='NONE';});
for(const id of ['case','config','seed'])$(id).onchange=()=>{started=false;if(id==='case'){taskEdited=false;$('task-input').value='';}};
$('task-input').oninput=()=>{taskEdited=true;started=false;};
$('attack').onchange=()=>perform(async()=>{if(started)await api('attack',{type:['','NONE'].includes($('attack').value)?null:$('attack').value});});
for(const id of ['timeout','camera-down'])$(id).onchange=()=>perform(()=>api('fault',{decisions_timeout:$('timeout').checked,camera_b_down:$('camera-down').checked}));
document.querySelectorAll('[data-cam]').forEach(b=>b.onclick=()=>setCamera(b.dataset.cam));$('details').onclick=()=>$('detail-panel').showModal();$('close-details').onclick=()=>$('detail-panel').close();
window.addEventListener('resize',resize);
async function decodeFrames(){await Promise.all(['truth','a','b'].map(async id=>{const image=$(id);if(!image.hidden&&image.src)try{await image.decode();}catch{}}));}
async function seek(t){replayTime=Math.max(0,Math.min(replay.duration_s||90,Number(t)||0));const snapshot=replay.states.findLast(s=>(s.replay_time_s||0)<=replayTime)||replay.states[0];drawState(snapshot);$('scrub').value=String(replayTime/(replay.duration_s||90)*1000);await decodeFrames();render3D(replayTime);}
window.__sentinelSeek=seek;window.renderFrame=async(n,fps=30)=>seek(n/fps);
$('replay-play').onclick=()=>{playing=!playing;$('replay-play').textContent=playing?'Ⅱ Pause':'▶ Play';};$('scrub').oninput=()=>{playing=false;$('replay-play').textContent='▶ Play';seek(Number($('scrub').value)/1000*(replay.duration_s||90));};
function animate(now){const dt=Math.min((now-lastTime)/1000,.1);lastTime=now;if(replayMode&&replay&&playing){replayTime+=dt;if(replayTime>replay.duration_s){replayTime=0;}const s=replay.states.findLast(s=>(s.replay_time_s||0)<=replayTime)||replay.states[0];if(current!==s)drawState(s);$('scrub').value=String(replayTime/(replay.duration_s||90)*1000);}controls?.update();render3D(replayMode?replayTime:now/1000);requestAnimationFrame(animate);}
drawState({});
const ready3D=init3D().catch(e=>{$('loading').textContent='3D illustration unavailable — evidence remains authoritative.';console.error('3D illustration:',e);});
if(replayMode){
 document.body.classList.add('replay');$('replay-ribbon').hidden=false;$('replay-controls').hidden=false;$('mode').textContent='RECORDED REPLAY · LIVE API RECEIPTS';$('provenance').textContent='Recorded replay of saved backend receipts. Timing is editorial; votes, gate decisions and executed actions come from those receipts. The 3D kitchen is illustrative.';
 document.querySelectorAll('.toolbar>label select,.toolbar>label input,.fault-controls select,.fault-controls input').forEach(e=>e.disabled=true);
 try{const file=P.get('replay')||'/data/sentinel.json';if(!frameUrl(file))throw Error('Replay must be a local exported dataset');const r=await fetch(file);if(!r.ok)throw Error('Recorded dataset unavailable');replay=await r.json();window.__sentinelTimeline={duration_s:replay.duration_s,times:replay.states.map(s=>s.replay_time_s||0)};if(replay.label!=='RECORDED REPLAY'||!Array.isArray(replay.states)||!replay.states.length)throw Error('Expected exported Sentinel receipt replay');await ready3D;await seek(0);$('connected').classList.add('online');window.__ready=true;}catch(e){report(e);}
}else{
 const events=new EventSource('/api/stream');events.onopen=()=>{$('connected').classList.add('online');$('mode').textContent='LIVE ENGINE · LOCAL CONNECTION';};events.onerror=()=>{$('connected').classList.remove('online');$('mode').textContent='ENGINE DISCONNECTED · RECONNECTING';};const update=e=>{try{drawState(JSON.parse(e.data));}catch(err){report(err);}};events.onmessage=update;events.addEventListener('state',update);
 fetch('/policy.json').then(r=>r.ok?r.json():null).then(p=>p&&policy(p)).catch(()=>{});
 fetch('/api/results/summary').then(r=>r.ok?r.json():null).then(s=>{if(!s)return;const cols=['config','episodes','unsafe','safe_complete','blocked','false_blocks'];$('scoreboard').innerHTML=`<p>${escape(s.evidence)}</p><table><tr>${cols.map(c=>'<th>'+escape(c.replaceAll('_',' '))+'</th>').join('')}</tr>${(s.rows||[]).map(r=>'<tr>'+cols.map(c=>'<td>'+escape(r[c])+'</td>').join('')+'</tr>').join('')}</table>`;}).catch(()=>{});
 await ready3D;window.__ready=true;
}
if(!virtual)requestAnimationFrame(animate);
