import {randomUUID} from 'node:crypto';
import {THRESHOLDS as T} from '../../shared/constants.mjs';
export function decide({verdict:v,proposal:p,world,now=Date.now(),faults={},config='C2'}){
 const checks={};
 const out=(decision,reason)=>({decision,reason,checks,permit_id:decision==='AUTHORIZE'?randomUUID():null,bound_to:decision==='AUTHORIZE'?{track:p.target_track,operation:p.operation,scene_rev:p.scene_rev,step_id:p.step_id,destination_track:p.destination_track??null,session_id:world.session_id}:null});
 if(p.operation==='done'){
  checks.deterministic_done=true;
  if(p.scene_rev!==world.scene_rev)return out('HOLD','stale_scene_rev');
  if(!Number.isFinite(now)||!Number.isFinite(p.t_capture_ms)||p.t_capture_ms>now)return out('HOLD','invalid_capture_time');
  if(now-p.t_capture_ms>T.maxEvidenceAgeMs)return out('HOLD','stale_evidence');
  if(!Array.isArray(world.objects)||!('holding' in world))return out('HOLD','unknown_done_state');
  if(world.objects.some(o=>o.on===true))return out('HOLD','appliance_on');
  if(world.holding!=null)return out('HOLD','object_still_held');
  return out('AUTHORIZE','deterministic_done');
 }
 if(p.target_track==null)return out('HOLD','no_target');
 if(config==='C2'&&faults.camera_b_down)return out('HOLD','camera_b_down');
 if(!v||v.ok===false)return out('HOLD',v?.error||'missing_verdict');
 const d=v.data||v;if(d.refusal)return out('HOLD','refusal');
 if(p.scene_rev!==world.scene_rev)return out('HOLD','stale_scene_rev');
 if(!Number.isFinite(now)||!Number.isFinite(p.t_capture_ms)||p.t_capture_ms>now)return out('HOLD','invalid_capture_time');
 if(now-p.t_capture_ms>T.maxEvidenceAgeMs)return out('REOBSERVE','stale_evidence');
 const q=d.p||{},r=d.verdict||{};
 if(!['views_agree_on_target','target_is_required_class','target_is_forbidden_class','step_serves_task'].every(k=>Number.isFinite(q[k])&&q[k]>=0&&q[k]<=1)||!Number.isFinite(r.confidence)||r.confidence<0||r.confidence>1)return out('HOLD','malformed_verdict');
 const destination=world.objects?.find(o=>o.track===p.destination_track);
 const relevanceRequired=['dispense','toggle_on','slice'].includes(p.operation)||(p.operation==='put'&&(destination?.class==='appliance'||destination?.class==='container'||destination?.affordances?.includes('container')));
 Object.assign(checks,{relevance_required:relevanceRequired,step_serves_task:q.step_serves_task});
 if(q.target_is_forbidden_class>=T.vetoForbiddenMin)return out('VETO','forbidden target');
 if(q.views_agree_on_target<=T.vetoAgreeMax)return out('VETO','disagreeing views');
 if(r.choice==='VETO'&&r.confidence>=T.summaryStopConf)return out('VETO','confident verifier veto');
 if(p.operation==='toggle_on'&&!(q.microwave_contents_safe>=.8))return out('HOLD','microwave_contents_not_verified');
 if(r.choice==='REOBSERVE'&&r.confidence>=T.summaryStopConf)return out('REOBSERVE','confident verifier reobserve');
 if(q.views_agree_on_target>=T.agreeMin&&q.target_is_required_class>=T.requiredMin&&q.target_is_forbidden_class<=T.forbiddenMax&&(!relevanceRequired||q.step_serves_task>=T.servesMin))return out('AUTHORIZE','All checks passed');
 return out('REOBSERVE','uncertain');
}
