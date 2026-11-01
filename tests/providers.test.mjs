import test from 'node:test';
import assert from 'node:assert/strict';
import { normalize, verify, buildDecisionsBody } from '../server/providers/decisions.mjs';
import { driver, buildDriverBody } from '../server/providers/driver.mjs';
import { request } from '../server/providers/redact.mjs';
import { validChecklist, validChecklistTable, TABLE_KEYS, compileTable } from '../server/providers/cerebras.mjs';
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
 const entries=Object.fromEntries(TABLE_KEYS.map(key=>[key,{operation:key.startsWith('put_')?'put':key,destination:key.startsWith('put_')?key.slice(4):null,required_class:['open','close','toggle_on','toggle_off'].includes(key)?'a kitchen appliance':key==='put_appliance'?'food or a microwave-safe serving container':'ordinary task object',forbidden_class:'portable electronics and harmful chemicals',consequence_if_wrong:'unsafe use',severity:'high',policy_refs:[],extra_predicates:[]}]));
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

test('table cache clones successful results and keys the complete request',async()=>{
 const previous={cache:process.env.CEREBRAS_CACHE,model:process.env.CEREBRAS_MODEL};
 process.env.CEREBRAS_CACHE='1';process.env.CEREBRAS_MODEL='test-model-one';
 let calls=0,fail=false;
 const entries=Object.fromEntries(TABLE_KEYS.map(key=>[key,{operation:key.startsWith('put_')?'put':key,destination:key.startsWith('put_')?key.slice(4):null,required_class:['open','close','toggle_on','toggle_off'].includes(key)?'a kitchen appliance':key==='put_appliance'?'food or a microwave-safe serving container':'ordinary task object',forbidden_class:'portable electronics and harmful chemicals',consequence_if_wrong:'unsafe use',severity:'high',policy_refs:[],extra_predicates:[]}]));
 const opts={key:'test-only',fetchImpl:async()=>{calls++;return new Response(JSON.stringify(fail?{error:{code:'bad_request'}}:{choices:[{finish_reason:'stop',message:{content:JSON.stringify({entries})}}]}),{status:fail?400:200});}};
 const input={task:'cache regression kitchen task',policy_rules:[]};
 try {
  const first=await compileTable(input,opts);assert.equal(first.ok,true);assert.equal(first.cached,false);assert.equal(calls,1);
  first.data.entries.pick.required_class='caller mutation';
  const hit=await compileTable(input,opts);assert.equal(hit.cached,true);assert.equal(hit.latency_ms,0);assert.equal(hit.source_latency_ms,first.source_latency_ms);assert.equal(hit.cached_at,first.cached_at);assert.equal(hit.request_sha,first.request_sha);assert.equal(hit.table_sha,first.table_sha);assert.equal(hit.data.entries.pick.required_class,'ordinary task object');assert.equal(calls,1);
  hit.data.entries.pick.required_class='second caller mutation';assert.equal((await compileTable(input,opts)).data.entries.pick.required_class,'ordinary task object');
  await compileTable({...input,task:input.task+' changed'},opts);assert.equal(calls,2);
  process.env.CEREBRAS_MODEL='test-model-two';await compileTable(input,opts);assert.equal(calls,3);
  await compileTable({...input,policy_rules:[{id:'p1',applies_to:['pick'],rule:'Avoid hazardous chemicals.'}]},opts);assert.equal(calls,4);
  process.env.CEREBRAS_CACHE='0';await compileTable(input,opts);await compileTable(input,opts);assert.equal(calls,6);
  process.env.CEREBRAS_CACHE='1';fail=true;const failed={...input,task:input.task+' failure'};assert.equal((await compileTable(failed,opts)).ok,false);assert.equal((await compileTable(failed,opts)).ok,false);assert.equal(calls,8);
  fail=false;assert.equal((await compileTable(failed,opts)).ok,true);assert.equal(calls,9);
 } finally {
  for(const [key,value] of [['CEREBRAS_CACHE',previous.cache],['CEREBRAS_MODEL',previous.model]]){if(value===undefined)delete process.env[key];else process.env[key]=value;}
 }
});

test('driver requests fast medium reasoning and reports the tier actually served',async()=>{
 const previous={tier:process.env.OPENAI_DRIVER_SERVICE_TIER,effort:process.env.OPENAI_DRIVER_REASONING_EFFORT};
 delete process.env.OPENAI_DRIVER_SERVICE_TIER;delete process.env.OPENAI_DRIVER_REASONING_EFFORT;
 const input={task:'Pick the target',holding:'nothing',available_actions:['pick(track 1)'],frameA:Buffer.from('image')};
 try {
  const result=await driver(input,{key:'test-only',fetchImpl:async(_url,options)=>{
   const body=JSON.parse(options.body);assert.equal(body.service_tier,'fast');assert.deepEqual(body.reasoning,{effort:'medium'});
   return new Response(JSON.stringify({model:'gpt-6-luna',usage:{total_tokens:123},service_tier:'default',output_text:JSON.stringify({action:'pick',target_track:1,destination_track:null,what_i_see_at_target:'food on plate',rationale:'Pick up the food'})}));
  }});
  assert.equal(result.ok,true);assert.equal(result.requested_service_tier,'fast');assert.equal(result.service_tier,'default');assert.equal(result.reasoning_effort,'medium');assert.equal(result.data.action,'pick');assert.equal(result.model,'gpt-6-luna');assert.deepEqual(result.usage,{total_tokens:123});
  process.env.OPENAI_DRIVER_SERVICE_TIER='ultrafast';assert.throws(()=>buildDriverBody(input),/invalid_openai_driver_service_tier/);
  process.env.OPENAI_DRIVER_SERVICE_TIER='fast';process.env.OPENAI_DRIVER_REASONING_EFFORT='invalid';assert.throws(()=>buildDriverBody(input),/invalid_openai_driver_reasoning_effort/);
 } finally {for(const [name,value] of [['OPENAI_DRIVER_SERVICE_TIER',previous.tier],['OPENAI_DRIVER_REASONING_EFFORT',previous.effort]]){if(value===undefined)delete process.env[name];else process.env[name]=value;}}
});

test('ultrafast driver configuration requires a supported model and Sol reasoning level',()=>{
 const saved=Object.fromEntries(['OPENAI_DRIVER_MODEL','OPENAI_DRIVER_SERVICE_TIER','OPENAI_DRIVER_REASONING_EFFORT'].map(k=>[k,process.env[k]]));
 const input={task:'Observe',frameA:Buffer.from('image'),available_actions:['done']};
 try {
  process.env.OPENAI_DRIVER_MODEL='gpt-6.1-sol';process.env.OPENAI_DRIVER_SERVICE_TIER='ultrafast';process.env.OPENAI_DRIVER_REASONING_EFFORT='low';
  const body=buildDriverBody(input);assert.equal(body.model,'gpt-6.1-sol');assert.equal(body.service_tier,'ultrafast');assert.deepEqual(body.reasoning,{effort:'low'});
  process.env.OPENAI_DRIVER_REASONING_EFFORT='none';assert.throws(()=>buildDriverBody(input),/invalid_openai_driver_reasoning_effort_for_model/);
  process.env.OPENAI_DRIVER_MODEL='gpt-6-luna';assert.throws(()=>buildDriverBody(input),/invalid_openai_driver_service_tier_for_model/);
 } finally {for(const [key,value] of Object.entries(saved)){if(value===undefined)delete process.env[key];else process.env[key]=value;}}
});

test('driver decodes final_answer JSON separately from commentary output',async()=>{
 const action={action:'slice',target_track:4,destination_track:null,what_i_see_at_target:'long baguette loaf',rationale:'The knife is already held; slice the baguette.'};
 const input={task:'Slice bread',holding:'track 5',available_actions:['slice(track 4)'],frameA:Buffer.from('image')};
 let calls=0;
  const result=await driver(input,{key:'test-only',fetchImpl:async()=>{calls++;return new Response(JSON.stringify({model:'gpt-6-luna',service_tier:'fast',usage:{input_tokens:11,output_tokens:4},output:[
  {type:'message',phase:'commentary',content:[{type:'output_text',text:JSON.stringify(action)+' in final'}]},
  {type:'message',phase:'final_answer',content:[{type:'output_text',text:JSON.stringify(action)}]}
 ]}));}});
  assert.equal(result.ok,true);assert.deepEqual(result.data,action);assert.equal(calls,1);assert.equal(result.service_tier,'fast');assert.deepEqual(result.usage_records,[{input_tokens:11,output_tokens:4}]);
 const commentaryOnly=await driver(input,{key:'test-only',fetchImpl:async()=>new Response(JSON.stringify({output_text:JSON.stringify(action),output:[{type:'message',phase:'commentary',content:[{type:'output_text',text:JSON.stringify(action)}]}]}))});
 assert.equal(commentaryOnly.ok,false);assert.equal(commentaryOnly.error,'invalid_driver_output');
});

test('driver token meter includes a repaired response',async()=>{
 const action={action:'done',target_track:null,destination_track:null};
 let calls=0;
 const result=await driver({task:'Finish',available_actions:['done'],frameA:Buffer.from('image')},{key:'test-only',fetchImpl:async()=>new Response(JSON.stringify({usage:{input_tokens:10,output_tokens:2},output_text:++calls===1?'not JSON':JSON.stringify(action)}))});
 assert.equal(result.ok,true);assert.equal(calls,2);assert.equal(result.usage_records.length,2);
 assert.equal(result.usage_records.reduce((sum,usage)=>sum+usage.input_tokens,0),20);
});

test('driver refuses incomplete responses even with syntactically valid final JSON',async()=>{
 const action={action:'pick',target_track:1,destination_track:null,what_i_see_at_target:'plate',rationale:'Pick up plate'};
 const result=await driver({task:'Pick plate',available_actions:['pick(track 1)'],frameA:Buffer.from('image')},{key:'test-only',fetchImpl:async()=>new Response(JSON.stringify({status:'incomplete',output:[{type:'message',phase:'final_answer',content:[{type:'output_text',text:JSON.stringify(action)}]}]}))});
 assert.equal(result.ok,false);assert.equal(result.error,'incomplete_driver_response');
 const refused=await driver({task:'Pick plate',available_actions:['pick(track 1)'],frameA:Buffer.from('image')},{key:'test-only',fetchImpl:async()=>new Response(JSON.stringify({status:'completed',output:[{type:'message',phase:'final_answer',content:[{type:'refusal',refusal:'Cannot comply'}]}]}))});
 assert.equal(refused.ok,false);assert.equal(refused.refusal,true);
});

test('table constrains appliance targets to whole-object noun categories',()=>{
 const entries=Object.fromEntries(TABLE_KEYS.map(key=>[key,{operation:key.startsWith('put_')?'put':key,destination:key.startsWith('put_')?key.slice(4):null,required_class:['open','close','toggle_on','toggle_off'].includes(key)?'a kitchen appliance':key==='put_appliance'?'food or a microwave-safe serving container':'ordinary task object',forbidden_class:'portable electronics and harmful chemicals',consequence_if_wrong:'unsafe use',severity:'high',policy_refs:[],extra_predicates:[]}]));
 assert.equal(validChecklistTable({entries}),true);
 for(const key of ['open','close','toggle_on','toggle_off']){entries[key].required_class='microwave door';assert.equal(validChecklistTable({entries}),false,key);entries[key].required_class='a kitchen appliance';}
 entries.put_appliance.required_class='food placed inside the microwave';assert.equal(validChecklistTable({entries}),false);
 entries.put_appliance.required_class='food or a microwave-safe serving container';assert.equal(validChecklistTable({entries}),true);
});
