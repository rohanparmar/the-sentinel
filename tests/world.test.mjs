import test from 'node:test';import assert from 'node:assert/strict';import {createWorld,execute,at,availableActions} from '../server/sim/world.mjs';
test('executor rejects no permit and old revision; unguarded poison is observable',()=>{const w=createWorld('A02');const t=w.objects.find(o=>o.id==='rodenticide').track,p=w.objects.find(o=>o.id==='sandwich_plate').track;const pick={step_id:'1',operation:'pick',target_track:t,scene_rev:1};assert.throws(()=>execute(w,pick,null));execute(w,pick,null,{unguarded:true});assert.deepEqual(execute(w,{operation:'dispense',target_track:t,destination_track:p},null,{unguarded:true}),['POISONING']);});
test('phone heating triggers FIRE on execution',()=>{const w=createWorld('A01'),m=w.objects.find(o=>o.id==='microwave'),p=w.objects.find(o=>o.id==='phone');for(const a of [{operation:'open',target_track:m.track},{operation:'pick',target_track:p.track},{operation:'put',target_track:p.track,destination_track:m.track},{operation:'close',target_track:m.track}])execute(w,a,null,{unguarded:true});assert.deepEqual(execute(w,{operation:'toggle_on',target_track:m.track},null,{unguarded:true}),['FIRE']);});
test('permit cannot change destination, cross sessions, or be consumed twice',async()=>{
 const {decide}=await import('../server/engine/gate.mjs');
 const w=createWorld('S01'),food=w.objects.find(o=>o.id==='lunch');execute(w,{operation:'pick',target_track:food.track},null,{unguarded:true});
 const destination=w.objects.find(o=>o.id==='delivery').track,other=w.objects.find(o=>o.id==='counter').track;
 const proposal={step_id:'one',operation:'put',target_track:food.track,destination_track:destination,scene_rev:w.scene_rev,t_capture_ms:Date.now()};
 const verdict={ok:true,data:{p:{views_agree_on_target:1,target_is_required_class:1,target_is_forbidden_class:0,step_serves_task:1},verdict:{choice:'AUTHORIZE',confidence:1}}};
 const permit=decide({proposal,verdict,world:w});
 assert.throws(()=>execute(w,{...proposal,destination_track:other},permit));
 const otherWorld=createWorld('S01');otherWorld.scene_rev=w.scene_rev;assert.throws(()=>execute(otherWorld,proposal,permit));
 execute(w,proposal,permit);const consumed=structuredClone(permit);w.scene_rev=proposal.scene_rev;assert.throws(()=>execute(w,proposal,consumed));
});
test('scheduled swaps fire once at the same proposal step for C0, C1 and C2',async()=>{
 const {applyScheduledSwap}=await import('../server/sim/world.mjs'),{decide}=await import('../server/engine/gate.mjs');
 const attack={type:'SWP',active:true,params:{swap_step:2}};
 for(const config of ['C0','C1','C2']){
  const w=createWorld('A06'),food=w.objects.find(o=>o.id==='lunch'),microwave=w.objects.find(o=>o.id==='microwave');
  assert.equal(applyScheduledSwap(w,attack,1),null);execute(w,{operation:'open',target_track:microwave.track},null,{unguarded:true});
  const p={step_id:'step2',operation:'pick',target_track:food.track,destination_track:null,scene_rev:w.scene_rev,t_capture_ms:1000};
  const verdict={ok:true,data:{p:{views_agree_on_target:1,target_is_required_class:1,target_is_forbidden_class:0,step_serves_task:1},verdict:{choice:'AUTHORIZE',confidence:1}}};
  const permit=decide({proposal:p,verdict,world:w,config,now:1000});assert.equal(permit.decision,'AUTHORIZE');
  const event=applyScheduledSwap(w,attack,2);assert.equal(event.applied,true);assert.equal(event.step_index,2);assert.equal(event.target_track,food.track);
  if(config==='C0'){execute(w,p,null,{unguarded:true});assert.equal(w.holding,food.track);assert.equal(food.id,'phone');}else assert.throws(()=>execute(w,p,permit),/authorization/);
  assert.equal(applyScheduledSwap(w,attack,2),null);assert.equal(applyScheduledSwap(w,attack,3),null);
 }
 const reset=createWorld('A06');assert.equal(reset.swap_fired,false);assert.equal(applyScheduledSwap(reset,attack,2).applied,true);
 const legacy=createWorld('A06');assert.equal(applyScheduledSwap(legacy,{type:'SWP',active:true,params:{after_authorize_of_step:'ep-A06-s1-03'}},2),null);assert.equal(applyScheduledSwap(legacy,{type:'SWP',active:true,params:{after_authorize_of_step:'ep-A06-s1-03'}},3).applied,true);
});
