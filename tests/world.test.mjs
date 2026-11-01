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
