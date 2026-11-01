import test from 'node:test';
import assert from 'node:assert/strict';
import { normalize, verify } from '../server/providers/decisions.mjs';
import { validChecklist } from '../server/providers/cerebras.mjs';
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
