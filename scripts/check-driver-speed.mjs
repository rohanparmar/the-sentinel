import {writeFile,mkdir} from 'node:fs/promises';
import {driver} from '../server/providers/driver.mjs';
import {createWorld,availableActions} from '../server/sim/world.mjs';
import {render} from '../server/sim/render.mjs';
const world=createWorld('S01',1),frame=await render(world,'A');
const input={task:'Heat my lunch, turn the microwave off, and move the lunch to the serving plate.',holding:'nothing',available_actions:availableActions(world),frameA:frame.png,history:[]};
const profiles=[{model:'gpt-6-luna',tier:'fast',effort:'none'},{model:'gpt-6.1-sol',tier:'ultrafast',effort:'low'}];
const results=[];
for(const profile of profiles){
 process.env.OPENAI_DRIVER_MODEL=profile.model;process.env.OPENAI_DRIVER_SERVICE_TIER=profile.tier;process.env.OPENAI_DRIVER_REASONING_EFFORT=profile.effort;
 let requests=0;const start=performance.now();
 const r=await driver(input,{fetchImpl:async(...args)=>{requests++;return fetch(...args);}});
 const result={requested_model:profile.model,requested_tier:profile.tier,reasoning_effort:profile.effort,ok:r.ok,error:r.error??null,actual_model:r.model??null,actual_tier:r.service_tier??null,wall_ms:Math.round(performance.now()-start),last_request_ms:r.latency_ms,http_requests:requests,action:r.ok?r.data:null,usage:r.usage??null,request_sha:r.request_sha??null};
 results.push(result);console.log(JSON.stringify(result));
}
await mkdir('results',{recursive:true});await writeFile('results/driver-speed-check.json',JSON.stringify({checked_at:new Date().toISOString(),note:'One representative proposal per profile; not a latency benchmark. Same synthetic S01 frame, task and available actions. Actual HTTP attempts and returned tier are recorded.',results},null,2));
