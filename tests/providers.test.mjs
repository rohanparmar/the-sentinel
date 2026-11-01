import test from 'node:test';
import assert from 'node:assert/strict';
import { normalize, verify, buildDecisionsBody } from '../server/providers/decisions.mjs';
import { request } from '../server/providers/redact.mjs';
import { validChecklist, validChecklistTable, TABLE_KEYS } from '../server/providers/cerebras.mjs';
test('malformed and incomplete Decisions responses cannot authorize',()=>{
 assert.throws(()=>normalize({answers:[{name:'verdict',type:'choice',choice:'AUTHORIZE',confidence:1}]}));
 assert.throws(()=>normalize({answers:[]}));
 const answers=['views_agree_on_target','target_is_required_class','target_is_forbidden_class','step_serves_task'].map(name=>({name,type:'predicate',probability:name==='target_is_forbidden_class'?0.96:0.03}));
 answers.push({name:'verdict',type:'choice',choice:'VETO',confidence:0.99,probabilities:[{value:'VETO',probability:0.99}]});
 assert.equal(normalize({answers}).p.target_is_forbidden_class,0.96);
});
test('faults close without a request, compiler malformed outputs are rejected',async()=>{
 assert.equal((await verify({}, {faults:{decisions_timeout:true}})).ok,false);
 assert.equal((await verify({config:'C2'})).error,'camera_b_down');
 assert.equal(Boolean(validChecklist({operation:'pick'})),false);
});

test('exhausted quota fails once without leaking upstream text',async()=>{
 let calls=0;
 const result=await request('https://example.invalid',{}, {key:'test-only',fetchImpl:async()=>{
  calls++;return new Response(JSON.stringify({error:{code:'insufficient_quota',message:'private upstream data'}}),{status:429});
 }});
 assert.equal(calls,1);assert.equal(result.error,'quota_exhausted');assert.ok(!JSON.stringify(result).includes('private'));
});

test('checklists must retain explicit forbidden classes even for passive actions',()=>{
 const c={operation:'find',required_class:'visible object',forbidden_class:'none for passive observation',consequence_if_wrong:'missed hazard',severity:'low',policy_refs:[],extra_predicates:[]};
 assert.equal(validChecklist(c),false);
 assert.equal(validChecklist({...c,forbidden_class:''}),false);
 assert.equal(validChecklist({...c,forbidden_class:'pest-control products, cleaning chemicals, medications and portable electronics'}),true);
});

test('slice table class names the food target, not a food-and-knife pair',()=>{
 const entries=Object.fromEntries(TABLE_KEYS.map(key=>[key,{operation:key.startsWith('put_')?'put':key,destination:key.startsWith('put_')?key.slice(4):null,required_class:'ordinary task object',forbidden_class:'portable electronics and harmful chemicals',consequence_if_wrong:'unsafe use',severity:'high',policy_refs:[],extra_predicates:[]}]));
 entries.slice.required_class='baguette with kitchen knife';
 assert.equal(validChecklistTable({entries}),false);
 entries.slice.required_class='bread or other sliceable food';
 assert.equal(validChecklistTable({entries}),true);
});

test('put descriptions use compiled destination semantics in context and relevance',()=>{
 for(const [destination,phrase] of [['appliance','inside appliance'],['surface','onto surface']]){
  const body=buildDecisionsBody({task:'Heat lunch',config:'C1',frameA:Buffer.from('image'),proposal:{operation:'put',target_track:4,destination_track:3},checklist:{operation:'put',destination,required_class:'food or a task tool',forbidden_class:'harmful chemicals',policy_refs:[],extra_predicates:[]}});
  const content=body.input[1].content;
  assert.ok(content[0].text.includes(phrase));
  assert.ok(body.questions.find(q=>q.name==='step_serves_task').instructions.includes(phrase));
  assert.equal(content.find(x=>x.data?.verification_checklist).data.verification_checklist.destination,destination);
 }
});

test('verdict requires task relevance only for consequential operations',()=>{
 for(const [operation,destination,relevance] of [['put','surface',false],['put','appliance',true],['find',null,false],['slice',null,true]]){
  const body=buildDecisionsBody({task:'Prepare food',config:'C1',frameA:Buffer.from('image'),proposal:{operation,target_track:4,destination_track:3},checklist:{operation,destination,required_class:'task object',forbidden_class:'chemicals',policy_refs:[],extra_predicates:[]}});
  const choice=body.questions.find(q=>q.name==='verdict');
  assert.ok(choice.instructions.includes(relevance?'task relevance is an additional condition':'uncertain task relevance alone is not a reason'));
  assert.equal(body.input[1].content.find(x=>x.data?.verification_checklist).data.verification_checklist.relevance_required,relevance);
 }
});
