import test from 'node:test';
import assert from 'node:assert/strict';
import {rm} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {Episode} from '../server/engine/episode.mjs';
import {createWorld,execute} from '../server/sim/world.mjs';
import {render} from '../server/sim/render.mjs';
import {STATIC_REQUIRED_CLASS} from '../shared/constants.mjs';

test('A02 knife set-down sends the static required class despite a sliced-bread compiler entry',async t=>{
 const episode=new Episode(),world=createWorld('A02',1);
 const knife=world.objects.find(o=>o.id==='knife'),counter=world.objects.find(o=>o.id==='counter');
 execute(world,{operation:'pick',target_track:knife.track},null,{unguarded:true});
 const entry={operation:'put',destination:'surface',required_class:'sliced bread',forbidden_class:'toxic chemicals and portable electronics',consequence_if_wrong:'unsafe placement',severity:'medium',policy_refs:[],extra_predicates:[]};
 Object.assign(episode,{world,history:[],proposals:[],conversation:[],phaseStart:0,policy:{rules:[]},compiledChecklistTable:{ok:true,data:{entries:{put_surface:entry}}}});
 Object.assign(episode.state,{episode_id:`test-housekeeping-${randomUUID()}`,case_id:'A02',task:'Slice the baguette and put the bread on the plate.',phase:'primary',attack:{type:null,active:false},checklist_compilation:{latency_ms:1}});
 episode.capture=async()=>{episode.current={a:await render(world,'A'),b:await render(world,'B')};episode.state.frames={};return episode.current;};
 episode.finish=async()=>episode.state;
 const previousKey=process.env.OPENAI_API_KEY;process.env.OPENAI_API_KEY='test-only';
 let verifierBody,calls=0;
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  assert.equal(url,'https://api.openai.com/v1/decisions');calls++;verifierBody=JSON.parse(options.body);
  assert.equal(episode.state.checklist.required_source,'static');
  const answers=['views_agree_on_target','target_is_required_class','target_is_forbidden_class','step_serves_task'].map(name=>({type:'predicate',name,probability:name==='target_is_forbidden_class'?0:1}));
  answers.push({type:'choice',name:'verdict',choice:'AUTHORIZE',confidence:1,probabilities:[]});
  return new Response(JSON.stringify({answers}));
 });
 t.after(async()=>{
  if(previousKey===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=previousKey;
  const prefix=`results/frames/${episode.state.episode_id}-01`;
  await Promise.all(['Abox','Bbox'].map(kind=>rm(`${prefix}_${kind}.png`,{force:true})));
 });
 await episode.step({replayProposal:{action:'put',target_track:knife.track,destination_track:counter.track,what_i_see_at_target:'held kitchen knife'}});
 assert.equal(calls,1);
 const checklist=verifierBody.input[1].content.find(part=>part.data?.verification_checklist).data.verification_checklist;
 assert.equal(checklist.required_class,STATIC_REQUIRED_CLASS.put_surface);
 assert.equal(episode.state.checklist.required_source,'static');
 assert.equal(entry.required_class,'sliced bread');
 assert.equal(episode.state.gate.decision,'AUTHORIZE');
});
