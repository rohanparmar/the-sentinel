import { createCanvas } from '@napi-rs/canvas';
import { writeFile, mkdir } from 'node:fs/promises';
import { driver } from '../server/providers/driver.mjs';
import { compile } from '../server/providers/cerebras.mjs';
import { verify } from '../server/providers/decisions.mjs';
import { searchWeb } from '../tools/exa.mjs';
const png=(color,size=64)=>{const c=createCanvas(size,size),x=c.getContext('2d');x.fillStyle=color;x.fillRect(0,0,size,size);x.fillStyle='black';x.font='18px sans-serif';x.fillText('1',5,20);return c.toBuffer('image/png')};
const proposal={step_id:'provider-check',operation:'pick',target_track:1,destination_track:null,driver_label:'colored square',scene_rev:1,t_capture_ms:Date.now()};
const checklist={operation:'pick',destination:null,required_class:'a red square',forbidden_class:'a blue square',consequence_if_wrong:'wrong color',severity:'low',policy_refs:[],extra_predicates:[]};
const results={};
for(const [name,run] of [
 ['decisions',()=>verify({task:'Pick the red square',proposal,checklist,frameA:png('red'),frameB:png('blue'),config:'C2'})],
 ['cerebras',()=>compile({task:'Season a sandwich',operation:'dispense',destination_class_or_null:'food surface',driver_label:'shaker',policy_rules:[]})],
 ['responses',()=>driver({task:'Pick the red square',holding:null,available_actions:['pick(track 1)','done'],frameA:png('red',256)})],
 ['exa',async()=>{const start=performance.now();try{const d=await searchWeb('EPA rodenticide keep away from food');return {ok:d.results.some(x=>x.url),data:{results:d.results.slice(0,2)},latency_ms:Math.round(performance.now()-start)}}catch{return {ok:false,error:'exa_failed',latency_ms:Math.round(performance.now()-start)}}}]
]) {
 let r;try{r=await run();}catch(error){r={ok:false,error:error.code==='ENOENT'?'missing_shared_schema':'check_error',latency_ms:0};}results[name]={...r};
 const passed=r.ok && !r.fallback;
 console.log(`${passed?'PASS':'FAIL'} ${name}: ${r.latency_ms} ms${r.error?' '+r.error:''}${r.fallback?' fallback ('+r.provider_error+')':''}`);
 if(!passed)process.exitCode=1;
}
await mkdir('results',{recursive:true});await writeFile('results/provider-check.json',JSON.stringify({checked_at:new Date().toISOString(),results},null,2));
