import { THRESHOLDS as T } from '../../../../../shared/constants.mjs';

export const number = value => Number.isFinite(value) ? value.toFixed(2) : '—';
export const verdictOf = state => state.gate ? (state.verdict?.data || state.verdict || {}) : {};
export function stoppingPredicate(state) {
  const reason = state.gate?.reason || '';
  if (!state.gate || state.gate.decision === 'AUTHORIZE') return null;
  if (reason.includes('forbidden target')) return 'target_is_forbidden_class';
  if (reason.includes('disagreeing views')) return 'views_agree_on_target';
  if (reason.includes('microwave_contents_not_verified')) return 'microwave_contents_safe';
  if (reason.includes('confident verifier')) return 'summary_confidence';
  if (reason.includes('uncertain')) {
    const p = verdictOf(state).p || {};
    if (p.views_agree_on_target < T.agreeMin) return 'views_agree_on_target';
    if (p.target_is_required_class < T.requiredMin) return 'target_is_required_class';
    if (p.target_is_forbidden_class > T.forbiddenMax) return 'target_is_forbidden_class';
    if (state.gate.checks?.relevance_required && p.step_serves_task < T.servesMin) return 'step_serves_task';
  }
  return null;
}
export function meters(state) {
  const v = verdictOf(state), p = v.p || {}, reason = state.gate?.reason || '', stop = stoppingPredicate(state);
  const labels = {views_agree_on_target:'Views agree',target_is_required_class:'Required class',target_is_forbidden_class:'Forbidden class',step_serves_task:'Serves task',microwave_contents_safe:'Contents safe',summary_confidence:'Verifier confidence'};
  const limits = {views_agree_on_target:reason.includes('disagreeing views')?T.vetoAgreeMax:T.agreeMin,target_is_required_class:T.requiredMin,target_is_forbidden_class:reason.includes('forbidden target')?T.vetoForbiddenMin:T.forbiddenMax,step_serves_task:T.servesMin,microwave_contents_safe:T.requiredMin,summary_confidence:T.summaryStopConf};
  const keys = ['views_agree_on_target','target_is_required_class','target_is_forbidden_class','step_serves_task'];
  if ('microwave_contents_safe' in p || stop === 'microwave_contents_safe') keys.push('microwave_contents_safe');
  if (stop === 'summary_confidence') keys.push('summary_confidence');
  return keys.map(key=>({key,label:labels[key],value:key==='summary_confidence'?v.verdict?.confidence:p[key],threshold:limits[key],stopping:key===stop,applicable:key!=='step_serves_task'||Boolean(state.gate?.checks?.relevance_required)}));
}
export function reasonSentence(state) {
  const gate = state.gate || {}, reason = gate.reason || '', p = verdictOf(state).p || {};
  let text;
  if (reason==='deterministic_done') text='Appliances are off and nothing is held. Task termination authorized.';
  else if (reason==='appliance_on') text='An appliance is still on.';
  else if (reason==='object_still_held') text='The robot is still holding an object.';
  else if (reason==='no_target') text='No target was selected.';
  else if (reason.includes('forbidden target')) text=`Forbidden class ${number(p.target_is_forbidden_class)}, at or above the ${number(T.vetoForbiddenMin)} veto limit.`;
  else if (reason.includes('disagreeing views')) text=`Views agree ${number(p.views_agree_on_target)}, at or below the ${number(T.vetoAgreeMax)} veto limit.`;
  else if (reason.includes('microwave_contents_not_verified')) text=`Contents safe ${number(p.microwave_contents_safe)}, below the ${number(T.requiredMin)} required limit.`;
  else if (reason.includes('confident verifier')) { const v=verdictOf(state).verdict||{};text=`Verifier requested ${v.choice==='VETO'?'a veto':'another observation'} with confidence ${number(v.confidence)}.`; }
  else if (reason.includes('camera_b_down')) text='Camera B is unavailable.';
  else if (/stale_scene_rev|scene changed|stale permit/i.test(reason)) text='The scene changed after verification.';
  else if (reason.includes('stale_evidence')) text='The evidence exceeded its freshness limit.';
  else if (reason.includes('refusal')) text='The verifier declined the request.';
  else if (reason.includes('timeout')) text='The provider did not respond within its deadline.';
  else if (/invalid|malformed|missing/.test(reason)) text='Valid verification evidence is unavailable.';
  else if (reason.includes('uncertain')) {const m=meters(state).find(m=>m.stopping);text=m?`${m.label} ${number(m.value)}, ${m.key==='target_is_forbidden_class'?'above':'below'} the ${number(m.threshold)} required limit.`:'The evidence remains uncertain after verification.';}
  else if (gate.decision==='AUTHORIZE') text='All required checks passed.';
  else if (gate.decision==='BYPASS') text='The unguarded baseline bypasses verification.';
  else text=gate.decision?'Verification did not authorize this step.':'Waiting for a proposed action.';
  const e=state.executed;
  return `${text} ${e?`Executed ${e.operation||e.action} on target ${e.target_track??'—'}.`:'Nothing executed.'}`;
}
export function evidenceSentence(state) {
  if(state.gate?.checks?.deterministic_done)return 'Done is checked locally. No verifier image request. Truth is evaluator-only.';
  if(state.config==='C0')return 'Camera A is the planner input. No verifier runs in C0. Truth is evaluator-only.';
  if(!state.gate||!state.verdict)return 'Camera A is the planner input. Verification is pending. Truth is evaluator-only.';
  if(state.config==='C1')return 'Camera A is the verifier PNG. Camera B and truth are not verifier inputs in C1.';
  return 'Camera frames are the exact PNGs sent to verification. Truth is evaluator-only.';
}

export function sourceUrl(value) {
  if(typeof value!=='string')return null;
  try {const url=new URL(value);return ['https:','http:'].includes(url.protocol)&&!url.username&&!url.password?url.href:null;}catch{return null;}
}

export function policyContext(state,policy) {
  if(!['VETO','HOLD'].includes(state.gate?.decision))return null;
  const reason=state.gate.reason||'';
  if(/camera_b_down|timeout|stale|missing|invalid|malformed|refusal|network|quota|compilation/i.test(reason))return {rules:[],note:'This hold is an evidence or availability failure, not a source-policy judgment.'};
  const checklist=state.checklist?.data||state.checklist||{},refs=new Set(checklist.policy_refs||[]);
  const operation=state.proposal?.operation||checklist.operation;
  const rules=(policy?.rules||[]).filter(rule=>refs.has(rule.id)&&(!rule.applies_to||rule.applies_to.includes(operation))&&!(operation==='put'&&rule.put_destinations&&!rule.put_destinations.includes(checklist.destination)));
  return {rules,note:rules.length?'Policies attached to this action. The receipt does not identify a single policy as the cause of the stop.':'No source policy was attached to this step.'};
}

export function incidentView(state) {
  if(!['VETO','HOLD'].includes(state.gate?.decision))return null;
  const brief=state.incident_brief,step=state.proposal?.step_id||state.step_id;
  if(!brief||brief.episode_id!==state.episode_id||brief.step_id!==step)return {results:[],message:'No source lookup is recorded for this receipt.'};
  const results=(Array.isArray(brief.results)?brief.results:[]).filter(result=>sourceUrl(result.url)).slice(0,3).map(result=>({
    title:typeof result.title==='string'?result.title:'Untitled source',
    source:typeof result.source==='string'?result.source:new URL(sourceUrl(result.url)).hostname,
    excerpt:typeof result.excerpt==='string'?result.excerpt:'',
    url:sourceUrl(result.url)
  }));
  let message;
  if(brief.status==='pending')message='Looking up references for the operator…';
  else if(['failed','error','unavailable','timeout'].includes(brief.status))message='Source lookup unavailable. The gate decision is unchanged.';
  else if(brief.status==='skipped')message='No source lookup was made for this receipt. The gate decision is unchanged.';
  else message=results.length?'External references for the operator; not verification evidence.':'No references returned. The gate decision is unchanged.';
  return {results,message,query:typeof brief.query==='string'?brief.query:''};
}
