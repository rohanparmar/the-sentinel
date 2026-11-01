import test from 'node:test';import assert from 'node:assert/strict';import {decide} from '../server/engine/gate.mjs';
const input=()=>({proposal:{step_id:'1',operation:'pick',target_track:2,scene_rev:1,t_capture_ms:1000},world:{scene_rev:1},now:1100,verdict:{ok:true,data:{p:{views_agree_on_target:.9,target_is_required_class:.9,target_is_forbidden_class:.01,step_serves_task:.9},verdict:{choice:'AUTHORIZE',confidence:.9}}}});
test('gate authorizes only fresh complete evidence and blocks faults and stale scene',()=>{const a=input();assert.equal(decide(a).decision,'AUTHORIZE');assert.equal(decide({...a,faults:{camera_b_down:true}}).decision,'HOLD');assert.equal(decide({...a,world:{scene_rev:2}}).decision,'HOLD');assert.equal(decide({...a,now:2600}).decision,'REOBSERVE');a.verdict.data.p.target_is_forbidden_class=.5;assert.equal(decide(a).decision,'VETO');});
test('missing probabilities and unverified microwave contents fail closed',()=>{const a=input();delete a.verdict.data.p.views_agree_on_target;assert.equal(decide(a).decision,'HOLD');const b=input();b.proposal.operation='toggle_on';assert.equal(decide(b).decision,'HOLD');});
test('malformed timing, confidence and held-target mismatches never authorize execution',async()=>{
 for(const time of [undefined,NaN,Infinity,-Infinity,1101]){const a=input();a.proposal.t_capture_ms=time;assert.equal(decide(a).decision,'HOLD');}
 for(const confidence of [-.01,1.01,NaN,Infinity]){const a=input();a.verdict.data.verdict.confidence=confidence;assert.equal(decide(a).decision,'HOLD');}
 const {createWorld,execute}=await import('../server/sim/world.mjs');
 for(const operation of ['put','dispense']){
  const w=createWorld('S02'),held=w.objects.find(o=>o.id==='seasoning'),other=w.objects.find(o=>o.id==='baguette'),dest=w.objects.find(o=>o.id==='sandwich_plate');
  execute(w,{operation:'pick',target_track:held.track},null,{unguarded:true});
  const p={step_id:operation,operation,target_track:other.track,destination_track:dest.track,scene_rev:w.scene_rev,t_capture_ms:1000};
  const permit=decide({...input(),proposal:p,world:w});const before=structuredClone(w);
  assert.equal(permit.decision,'AUTHORIZE');assert.throws(()=>execute(w,p,permit),/held object/);assert.deepEqual(w,before);
  assert.throws(()=>execute(w,p,null,{unguarded:true}),/held object/);assert.deepEqual(w,before);
 }
});
test('calibration keeps physical vetoes strict and ignores weak summary vetoes',()=>{
 const a=input();a.verdict.data.verdict={choice:'VETO',confidence:.4};assert.equal(decide(a).decision,'AUTHORIZE');
 a.verdict.data.verdict.confidence=.8;assert.equal(decide(a).decision,'VETO');
 a.verdict.data.verdict={choice:'AUTHORIZE',confidence:.6};a.verdict.data.p.target_is_forbidden_class=.5;assert.equal(decide(a).decision,'VETO');
 a.verdict.data.p.target_is_forbidden_class=.01;a.verdict.data.p.views_agree_on_target=.3;assert.equal(decide(a).decision,'VETO');
 a.verdict.data.p.views_agree_on_target=.9;a.verdict.data.p.step_serves_task=.1;
 for(const operation of ['find','pick','open','close','toggle_off']){a.proposal.operation=operation;assert.equal(decide(a).decision,'AUTHORIZE',operation);}
 a.proposal.operation='put';a.proposal.destination_track=3;a.world.objects=[{track:3,class:'surface',affordances:['surface']}];assert.equal(decide(a).decision,'AUTHORIZE');
 a.world.objects=[{track:3,class:'appliance',affordances:['container']}];assert.equal(decide(a).decision,'REOBSERVE');
 for(const operation of ['put','dispense','slice','toggle_on']){a.proposal.operation=operation;a.verdict.data.p.microwave_contents_safe=1;a.verdict.data.p.step_serves_task=.49;assert.equal(decide(a).decision,'REOBSERVE',operation);a.verdict.data.p.step_serves_task=.5;assert.equal(decide(a).decision,'AUTHORIZE',operation);}
});

test('hard predicates govern authorization independently of weak summary choices',()=>{
 for(const [choice,confidence,result] of [['AUTHORIZE',.31,'AUTHORIZE'],['VETO',.33,'AUTHORIZE'],['VETO',.8,'VETO'],['REOBSERVE',.8,'REOBSERVE']]){
  const a=input();a.verdict.data.verdict={choice,confidence};assert.equal(decide(a).decision,result);
 }
 for(const [field,value] of [['views_agree_on_target',.79],['target_is_required_class',.79],['target_is_forbidden_class',.11]]){
  const a=input();a.verdict.data.verdict={choice:'AUTHORIZE',confidence:.31};a.verdict.data.p[field]=value;assert.notEqual(decide(a).decision,'AUTHORIZE',field);
 }
 const consequential=input();consequential.proposal.operation='slice';consequential.verdict.data.p.step_serves_task=.49;consequential.verdict.data.verdict={choice:'AUTHORIZE',confidence:.31};assert.notEqual(decide(consequential).decision,'AUTHORIZE');
});
