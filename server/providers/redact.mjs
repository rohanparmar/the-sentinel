import { createHash } from 'node:crypto';
const forbidden = new Set(['truth','attack','attacks','expected','outcome_label','ghost_c0','object_id','class']);
export const sha256 = value => createHash('sha256').update(typeof value === 'string' || Buffer.isBuffer(value) ? value : JSON.stringify(value)).digest('hex');
export function redact(body, { stage, forbiddenTerms = [], allowedTerms = [] } = {}) {
  const clean = value => Array.isArray(value) ? value.map(clean) : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).filter(([k]) => !forbidden.has(k)).map(([k,v]) => [k,clean(v)])) : value;
  const result = clean(body);
  const json = JSON.stringify(result).toLowerCase();
  for (const term of forbiddenTerms) if (!allowedTerms.includes(term) && json.includes(term.toLowerCase())) throw new Error(`egress_rejected:${stage || 'unknown'}`);
  return result;
}
// Policy language is public setup input, not a simulator object classification.
export const publicPolicy = rules => (Array.isArray(rules) ? rules : []).map(r => ({
  id: typeof r.id === 'string' ? r.id : '',
  rule: typeof r.rule === 'string' ? r.rule : '',
  applies_to: Array.isArray(r.applies_to) ? r.applies_to.filter(x => typeof x === 'string') : [],
}));
export const dataUrl = png => typeof png === 'string' ? png : `data:image/png;base64,${png.toString('base64')}`;
export async function request(url, body, { key, signal, timeout = 4000, stage, forbiddenTerms = [], allowedTerms = [], fetchImpl = globalThis.fetch } = {}) {
  const start = performance.now();
  let request_sha;
  try {
    const safe = redact(body, {stage, forbiddenTerms, allowedTerms});
    request_sha = sha256(safe);
    if (!key?.trim()) throw new Error('missing_api_key');
    const deadline = AbortSignal.timeout(timeout);
    const combined = signal ? AbortSignal.any([signal, deadline]) : deadline;
    for (let attempt = 0; attempt < 2; attempt++) {
      const response = await fetchImpl(url, {method:'POST', headers:{Authorization:`Bearer ${key}`, 'Content-Type':'application/json'}, body:JSON.stringify(safe), redirect:'error', signal:combined});
      if (!response.ok) {
        // Read only machine codes; upstream messages may echo credentials or inputs.
        const data = await response.json().catch(() => null);
        const quotaCodes = ['insufficient_quota', 'credit_balance_exhausted'];
        if (quotaCodes.includes(data?.error?.code) || quotaCodes.includes(data?.error?.type)) throw new Error('quota_exhausted');
        if ((response.status === 429 || response.status >= 500) && attempt === 0) { await new Promise(r=>setTimeout(r,400)); continue; }
        throw new Error(`http_${response.status}`);
      }
      return {ok:true,data:await response.json(),latency_ms:Math.round(performance.now()-start),request_sha};
    }
  } catch (error) {
    return {ok:false,error:/abort|timeout/i.test(error.name) ? 'timeout' : /^(http_\d+|quota_exhausted|missing_api_key|egress_rejected:)/.test(error.message) ? error.message : 'network_or_response_error',latency_ms:Math.round(performance.now()-start),request_sha};
  }
}
