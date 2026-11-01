import {searchWeb} from '../../tools/exa.mjs';
import {THRESHOLDS} from '../../shared/constants.mjs';
import {saveReceipt} from '../receipts/store.mjs';

export const INCIDENT_TIMEOUT_MS=3000;
const line=(value,max)=>typeof value==='string'?value.replace(/\s+/g,' ').trim().slice(0,max):'';
const webUrl=value=>{try{const u=new URL(value);return ['https:','http:'].includes(u.protocol)?u.href:null;}catch{return null;}};

// This is an operator-only projection. It intentionally accepts no simulator identity,
// driver label, task, frame, outcome, or free-form model explanation.
export function planIncidentBrief(state,policy){
 const verdict=state.verdict?.data||state.verdict||{};
 const checklist=state.checklist?.data||state.checklist||{};
 const base={status:'skipped',episode_id:state.episode_id,step_id:state.proposal?.step_id,query:null,policy_rule_id:null,forbidden_class:null,results:[]};
 if(state.gate?.decision!=='VETO')return {...base,reason:'not_veto'};
 if(!(verdict.p?.target_is_forbidden_class>=THRESHOLDS.vetoForbiddenMin))return {...base,reason:'no_confirmed_forbidden_class'};
 const forbiddenClass=line(checklist.forbidden_class,1500);
 if(!forbiddenClass)return {...base,reason:'missing_forbidden_class'};
 const rule=(policy?.rules||[]).find(rule=>checklist.policy_refs?.includes(rule.id)&&rule.applies_to?.includes(state.proposal?.operation)&&(state.proposal?.operation!=='put'||!rule.put_destinations||rule.put_destinations.includes(checklist.destination)));
 if(!rule||!/^pol-[A-Za-z0-9-]{1,64}$/.test(rule.id))return {...base,reason:'no_applicable_policy_reference'};
 return {...base,status:'pending',forbidden_class:forbiddenClass,policy_rule_id:rule.id,query:`Forbidden class: ${forbiddenClass}. Policy rule: ${rule.id}.`,policy_basis:'selected_checklist_reference',confirmed_class_scope:'checklist_category'};
}

export async function retrieveIncidentBrief(plan,{search=searchWeb,fetchImpl=globalThis.fetch}={}){
 if(plan.status!=='pending')return plan;
 const controller=new AbortController();let timer;
 const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(new Error('incident_timeout'));},INCIDENT_TIMEOUT_MS);});
 try{
  // searchWeb has no retries. Restrict both its fetch and the entire lookup to 3 s.
  const lookup=Promise.resolve().then(()=>search(plan.query,{fetchImpl:(url,options)=>fetchImpl(url,{...options,signal:controller.signal})}));
  const data=await Promise.race([lookup,timeout]);
  const results=[];
  for(const item of data.results||[]){
   const url=webUrl(item.url);if(!url)continue;
   results.push({title:line(item.title,200)||new URL(url).hostname,source:new URL(url).hostname,excerpt:line(Array.isArray(item.highlights)?item.highlights.find(x=>typeof x==='string'&&x.trim()):item.text,280),url});
   if(results.length===3)break;
  }
  return {...plan,status:'ready',results};
 }catch(error){return {...plan,status:'error',error:controller.signal.aborted?'timeout':'lookup_failed',results:[]};}
 finally{clearTimeout(timer);}
}

// A separate event preserves the immutable decision receipt and avoids duplicating
// its action/outcome when reports count executed steps.
export function saveIncidentBrief(brief){
 return saveReceipt({event_type:'incident_brief',episode_id:brief.episode_id,step_id:brief.step_id,incident_brief:brief});
}
