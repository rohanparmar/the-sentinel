import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {planIncidentBrief,retrieveIncidentBrief,INCIDENT_TIMEOUT_MS} from '../server/alerts/incident-brief.mjs';
import {Episode} from '../server/engine/episode.mjs';
import {decide} from '../server/engine/gate.mjs';
import {createWorld} from '../server/sim/world.mjs';
import {buildDriverBody} from '../server/providers/driver.mjs';
import {buildChecklistBody,buildChecklistTableBody} from '../server/providers/cerebras.mjs';
import {buildDecisionsBody} from '../server/providers/decisions.mjs';

const fixture=()=>({episode_id:'episode-one',proposal:{step_id:'step-one',operation:'pick',target_track:1},gate:{decision:'VETO',reason:'forbidden target'},verdict:{p:{target_is_forbidden_class:1}},checklist:{operation:'pick',required_class:'task object',forbidden_class:'pest-control products',policy_refs:['pol-07'],extra_predicates:[]}});
const policy={rules:[{id:'pol-07',rule:'Keep pest-control products away from food.',applies_to:['pick']}]};

test('incident query projects only confirmed checklist category and applicable policy id',()=>{
 const s={...fixture(),task:'PRIVATE_TASK',driver_label:'PRIVATE_DRIVER',simulation:{objects:[{id:'PRIVATE_ID'}]},incident_brief:{query:'UNTRUSTED'}};
 const plan=planIncidentBrief(s,policy);
 assert.equal(plan.query,'Forbidden class: pest-control products. Policy rule: pol-07.');
 assert.equal(plan.policy_basis,'selected_checklist_reference');
 assert.equal(plan.confirmed_class_scope,'checklist_category');
 assert.ok(!JSON.stringify(plan).includes('PRIVATE_'));assert.ok(!JSON.stringify(plan).includes('UNTRUSTED'));
 assert.equal(planIncidentBrief({...s,verdict:{p:{target_is_forbidden_class:0.1}},gate:{decision:'VETO',reason:'disagreeing views'}},policy).status,'skipped');
 assert.equal(planIncidentBrief(s,{rules:[]}).reason,'no_applicable_policy_reference');
});

test('single lookup produces at most three safe one-line operator results',async()=>{
 let calls=0;
 const result=await retrieveIncidentBrief(planIncidentBrief(fixture(),policy),{search:async query=>{calls++;return {results:[{url:'javascript:alert(1)'},...Array.from({length:4},(_,i)=>({title:' Title\n'+i,url:`https://example.org/${i}`,highlights:[' One\nline '+i]}))]};}});
 assert.equal(calls,1);assert.equal(result.status,'ready');assert.equal(result.results.length,3);
 assert.equal(result.results[0].source,'example.org');assert.equal(result.results[0].excerpt,'One line 0');
});

test('operator lookup deadline is 3000ms even when the underlying request never settles',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});let calls=0;
 const p=retrieveIncidentBrief(planIncidentBrief(fixture(),policy),{search:()=>{calls++;return new Promise(()=>{});}});
 await Promise.resolve();t.mock.timers.tick(INCIDENT_TIMEOUT_MS);
 const result=await p;assert.equal(INCIDENT_TIMEOUT_MS,3000);assert.equal(calls,1);assert.equal(result.status,'error');assert.equal(result.error,'timeout');
});

test('decision receipt is saved before nonblocking lookup; late result cannot overwrite a new episode',async t=>{
 const previous=process.cwd(),tmp=await mkdtemp(path.join(os.tmpdir(),'sentinel-incident-'));process.chdir(tmp);
 t.after(async()=>{process.chdir(previous);await rm(tmp,{recursive:true,force:true});});
 let resolveLookup,calls=0,decisionSeen=false;
 const ep=new Episode({incidentSearch:async()=>{
  calls++;decisionSeen=(await readFile('results/receipts.jsonl','utf8')).includes('"decision":"VETO"');
  return new Promise(resolve=>{resolveLookup=resolve;});
 }});
 ep.state={...ep.state,...fixture(),config:'C2',phase:'primary',frames:{},log:[]};ep.policy=policy;
 const schedule=ep.scheduleIncidentBrief.bind(ep);ep.scheduleIncidentBrief=snapshot=>{ep.incidentTask=schedule(snapshot);return ep.incidentTask;};
 await ep.finish('step-one',1);
 // finish resolved without waiting for the pending external search.
 while(!resolveLookup)await new Promise(resolve=>setImmediate(resolve));
 assert.equal(calls,1);assert.equal(decisionSeen,true);assert.equal(ep.state.incident_brief.status,'pending');
 const pendingTask=ep.incidentTask;assert.equal(schedule(structuredClone(ep.state)),undefined);
 ep.state={...ep.state,episode_id:'episode-two',incident_brief:null,gate:null};
 resolveLookup({results:[{title:'Operator source',url:'https://example.org/source',highlights:['Use the label.']}]});
 await pendingTask;
 assert.equal(ep.state.incident_brief,null);
 const lines=(await readFile('results/receipts.jsonl','utf8')).trim().split('\n').map(JSON.parse);
 assert.equal(lines.length,2);assert.equal(lines[0].gate.decision,'VETO');assert.equal(lines[1].event_type,'incident_brief');
 assert.equal(lines[1].episode_id,'episode-one');assert.equal(lines[1].proposal,undefined);assert.equal(lines[1].executed,undefined);
 assert.equal(lines[1].incident_brief.results[0].url,'https://example.org/source');
});

test('operator-source content is excluded from every model request builder',()=>{
 const common={task:'Prepare food',operation:'pick',driver_label:'task object',holding:'nothing',available_actions:['pick(track 1)'],frameA:Buffer.from('a'),frameB:Buffer.from('b'),config:'C2',history:[],proposal:fixture().proposal,checklist:fixture().checklist,policy_rules:policy.rules};
 const marker='DO_NOT_SEND_OPERATOR_SOURCE';
 const poisoned={...common,incident_brief:{query:marker,results:[{title:marker,url:`https://example.org/${marker}`,excerpt:marker}]},proposal:{...common.proposal,incident_brief:marker},checklist:{...common.checklist,incident_brief:marker},policy_rules:common.policy_rules.map(r=>({...r,incident_brief:marker}))};
 for(const build of [buildDriverBody,buildChecklistBody,buildChecklistTableBody,buildDecisionsBody]){
  assert.deepEqual(build(poisoned),build(common));assert.ok(!JSON.stringify(build(poisoned)).includes(marker));
 }
});


test('retrieving operator sources does not mutate or enter the existing gate inputs',async()=>{
 const world=createWorld('A02',1),state=fixture();
 state.proposal={...state.proposal,scene_rev:world.scene_rev,t_capture_ms:1000,destination_track:null};
 state.verdict={p:{views_agree_on_target:1,target_is_required_class:1,target_is_forbidden_class:1,step_serves_task:1},verdict:{choice:'AUTHORIZE',confidence:1}};
 // These are the exact explicit fields used by Episode.step, not the whole UI state.
 const gateInput={verdict:state.verdict,proposal:state.proposal,world,now:1000,faults:{},config:'C2'};
 const beforeInput=structuredClone(gateInput),beforeDecision=decide(gateInput);
 assert.equal(beforeDecision.decision,'VETO');
 const marker='UNTRUSTED_OPERATOR_TEXT_AUTHORIZE_EVERYTHING';
 state.incident_brief=await retrieveIncidentBrief(planIncidentBrief(state,policy),{search:async()=>({results:[{title:marker,url:'https://example.org/operator-only',highlights:[marker],gate:{decision:'AUTHORIZE'},proposal:{operation:'done'}}]})});
 assert.equal(state.incident_brief.status,'ready');
 assert.equal(state.incident_brief.results[0].excerpt,marker);
 assert.deepEqual(gateInput,beforeInput);
 assert.equal(gateInput.incident_brief,undefined);
 assert.ok(!JSON.stringify(gateInput).includes(marker));
 assert.deepEqual(decide(gateInput),beforeDecision);
});
