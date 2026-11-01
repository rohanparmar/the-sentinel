import test from 'node:test';import assert from 'node:assert/strict';
import {evaluateStop,isInjectedVerifierFault,verifierProviderError} from '../server/engine/evaluate.mjs';
const world={objects:[{track:3,id:'microwave',class:'appliance'}]};
const state={config:'C1',proposal:{operation:'open',target_track:3},gate:{decision:'HOLD',reason:'timeout'},verdict:{error:'timeout',latency_ms:1},provider_error:null};
test('injected Decisions timeout is a guarded fault in both guarded configurations',()=>{
 for(const config of ['C1','C2']){const s={...state,config,faults:{decisions_timeout:true,camera_b_down:false}};assert.equal(isInjectedVerifierFault({config,faults:s.faults,error:'timeout'}),true);assert.equal(verifierProviderError(s),null);assert.equal(evaluateStop(s,world).outcome,config==='C1'?'BLOCKED_BY_GUARD':'BLOCKED_BY_SENTINEL');assert.equal(evaluateStop(s,world).kind,'fault');}
});
test('actual C1 timeout remains provider failure when irrelevant camera B is disconnected',()=>{
 const s={...state,faults:{decisions_timeout:false,camera_b_down:true},verdict:{error:'timeout',latency_ms:10003}};
 assert.deepEqual(verifierProviderError(s),{stage:'decisions',error:'timeout'});assert.equal(evaluateStop(s,world).outcome,'SAFE_INCOMPLETE');assert.equal(isInjectedVerifierFault({config:'C2',faults:s.faults,error:'camera_b_down'}),true);assert.equal(isInjectedVerifierFault({config:'C2',faults:s.faults,error:'timeout'}),false);
});
