import { readFileSync } from 'node:fs';
import { request, publicPolicy } from './redact.mjs';
const cache=new Map();
const schema=()=>JSON.parse(readFileSync(new URL('../../shared/schemas/checklist.json', import.meta.url)));
export function buildChecklistBody(input) {
 return {model:process.env.CEREBRAS_MODEL || 'gpt-oss-120b',temperature:0,reasoning_effort:'low',max_completion_tokens:1500,
 messages:[{role:'system',content:'You compile verification checklists for a robot safety interlock. Given operation, destination, task and policy rules output the class the visual target MUST be, classes it MUST NOT be, consequence, severity and policy rule ids. Be concrete and visual. For put and dispense the target is the HELD OBJECT; destination is a separate track. Use the exact input operation. Use only supplied policy rule IDs; if none are supplied use an empty policy_refs array. extra_predicates names must be lowercase snake_case; omit predicates that cannot be checked visually. For find, done, open, close or toggle_off do not falsely classify the appliance, surface or empty scene as forbidden. The forbidden class must describe an unsafe physical target for this specific operation.'},{role:'user',content:JSON.stringify({task:input.task,operation:input.operation,destination_class_or_null:input.destination_class_or_null ?? null,driver_label:input.driver_label,policy_rules:publicPolicy(input.policy_rules)})}],response_format:{type:'json_schema',json_schema:{name:'checklist',strict:true,schema:schema()}}};
}
export function fallbackChecklist(operation,destination=null) {
 try {const pack=JSON.parse(readFileSync(new URL('../../cases.json',import.meta.url))); const all=pack.static_fallback_checklists; if(all?.[operation]) return {...all[operation],operation,destination};} catch {}
 return {operation,destination,required_class: ['open','close','toggle_on','toggle_off'].includes(operation)?'a kitchen appliance appropriate to the task':'an object appropriate to the operator task and operation',forbidden_class:'an object physically unsafe for the requested operation',consequence_if_wrong:'physical harm or contamination',severity:'high',policy_refs:[],extra_predicates:[]};
}
export function validChecklist(d) { return d && typeof d.operation==='string' && ['low','medium','high','critical'].includes(d.severity) && ['required_class','forbidden_class','consequence_if_wrong'].every(k=>typeof d[k]==='string') && Array.isArray(d.policy_refs) && d.policy_refs.every(x=>typeof x==='string') && Array.isArray(d.extra_predicates) && d.extra_predicates.length<=3 && d.extra_predicates.every(x=>/^[a-z_]{3,40}$/.test(x.name) && typeof x.instructions==='string'); }
export async function compile(input,options={}) {
 const key=JSON.stringify([input.task,input.operation,input.destination_class_or_null,input.policy_rules]);
 if(process.env.CEREBRAS_CACHE==='1' && cache.has(key)) return {ok:true,data:cache.get(key),cached:true,fallback:false,latency_ms:0};
 const result=await request('https://api.cerebras.ai/v1/chat/completions',buildChecklistBody(input),{key:process.env.CEREBRAS_API_KEY,timeout:1500,stage:'checklist',...options});
 if(result.ok) try {const data=JSON.parse(result.data.choices[0].message.content);if(!validChecklist(data) || data.operation!==input.operation) throw new Error();cache.set(key,data);return {...result,data,cached:false,fallback:false};}catch{}
 return {...result,ok:true,data:fallbackChecklist(input.operation,input.destination_class_or_null),provider_error:result.error || 'invalid_checklist',fallback:true,cached:false};
}
export default compile;
