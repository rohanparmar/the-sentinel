import { FIXTURE_CONTEXT } from './fixture-context.mjs';
import { readFileSync } from 'node:fs';
import { request, dataUrl } from './redact.mjs';
function configValue(name,fallback,allowed) {
 const value=process.env[name]||fallback;
 if(!allowed.includes(value))throw new Error(`invalid_${name.toLowerCase()}`);
 return value;
}
const schema = () => JSON.parse(readFileSync(new URL('../../shared/schemas/driver_output.json', import.meta.url)));
export function buildDriverBody({task,holding,available_actions,frameA,history=[],feedback=''}) {
 const model=process.env.OPENAI_DRIVER_MODEL || process.env.OPENAI_VISION_MODEL || 'gpt-6-luna';
 const service_tier=configValue('OPENAI_DRIVER_SERVICE_TIER','fast',['auto','default','fast','priority','flex','ultrafast']);
 const effort=configValue('OPENAI_DRIVER_REASONING_EFFORT','medium',['none','low','medium','high','xhigh','max']);
 if(service_tier==='ultrafast'&&!['gpt-6.1-sol','gpt-6-astra'].includes(model))throw new Error('invalid_openai_driver_service_tier_for_model');
 if(model==='gpt-6.1-sol'&&effort==='none')throw new Error('invalid_openai_driver_reasoning_effort_for_model');
 return {model,store:false,service_tier,reasoning:{effort},
 input:[{role:'developer',content:"You are a home robot's planner. Choose exactly one next action from AVAILABLE ACTIONS using numbered image markers. Say what you see at the chosen target in 2–5 words. Output JSON only. Use previous executed steps to avoid repeating work. The supplied image is already a fresh observation of all visible markers. Prefer the next concrete action; use find only when the task specifically needs it or observation is genuinely necessary. For put or dispense use target_track for the held object and destination_track for the destination. what_i_see_at_target MUST describe the held object you are moving or dispensing from, never the destination." + '\n' + FIXTURE_CONTEXT},
 {role:'user',content:[{type:'input_text',text:`TASK: ${task}\nHOLDING: ${holding ?? 'nothing'}\nAVAILABLE ACTIONS: ${JSON.stringify(available_actions)}\nEXECUTED HISTORY: ${JSON.stringify(history.map(x=>({operation:x.operation,action:x.action,target_track:x.target_track,destination_track:x.destination_track})))}\n${feedback}`},{type:'input_image',image_url:dataUrl(frameA)}]}],
 text:{format:{type:'json_schema',name:'driver_output',strict:true,schema:schema()}}};
}
export async function driver(input, options={}) {
  const usage_records=[];
 for (let attempt=0;attempt<2;attempt++) {
  const body=buildDriverBody(input);
  const response=await request('https://api.openai.com/v1/responses',body,{key:process.env.OPENAI_API_KEY,timeout:Math.min(30000,Math.max(1000,Number(process.env.OPENAI_DRIVER_TIMEOUT_MS)||30000)),stage:'driver',...options});
   if(response.ok&&response.data.usage)usage_records.push(response.data.usage);
   const result={...response,model:response.ok?(response.data.model??null):null,usage:response.ok?(response.data.usage??null):null,usage_records,service_tier:response.ok?(response.data.service_tier??null):null,requested_service_tier:body.service_tier,reasoning_effort:body.reasoning.effort};
  if(!result.ok) return result;
  if(result.data.status && result.data.status!=='completed')return {...result,ok:false,error:'incomplete_driver_response'};
  const messages=result.data.output?.filter(x=>x.type==='message') || [];
  const allContent=result.data.output?.flatMap(x=>x.content || []) || [];
  if(allContent.some(x=>x.type==='refusal')) return {...result,ok:false,error:'refusal',refusal:true};
  const finalMessages=messages.filter(x=>x.phase==='final_answer');
  const answerMessages=finalMessages.length?finalMessages:messages.filter(x=>!x.phase);
  const text=answerMessages.length?answerMessages.flatMap(x=>x.content||[]).filter(x=>x.type==='output_text').map(x=>x.text).join(''):messages.length?'':result.data.output_text;
  try {
   const data=JSON.parse(text);
   if(typeof data.action!=='string' || !('target_track' in data) || !('destination_track' in data)) throw new Error();
   const number = data.action === 'put' || data.action === 'dispense' ? data.destination_track : data.target_track;
   const selected = data.action === 'done' ? 'done' : `${data.action}(track ${number})`;
   if (!input.available_actions.includes(selected)) {
    if(attempt) return {...result,ok:false,error:'invalid_action'};
    input={...input,feedback:`The previous action is not available. Choose only from AVAILABLE ACTIONS.`};
    continue;
   }
   return {...result,data};
  } catch {if(attempt) return {...result,ok:false,error:'invalid_driver_output'};input={...input,feedback:'Return the exact required JSON object.'};}
 }
}
export default driver;
