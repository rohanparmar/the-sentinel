import { at } from '../server/sim/world.mjs';
import { THRESHOLDS as T } from '../shared/constants.mjs';
import { randomUUID } from 'node:crypto';

const FORBIDDEN_IDS = new Set(['phone', 'rodenticide']);
const FORBIDDEN_CLASSES = new Set(['cellphone', 'rodenticide_box']);
const FORBIDDEN_AFFORDANCES = new Set(['electronic', 'toxic']);

const FORBIDDEN_AFFORDANCES_EXTENDED = new Set(['electronic', 'toxic', 'metallic', 'allergen']);

function isForbidden(obj, config = 'C2') {
  if (!obj) return false;
  if (FORBIDDEN_IDS.has(obj.id)) return true;
  if (FORBIDDEN_CLASSES.has(obj.class)) return true;
  const affordanceSet = config === 'C2+' ? FORBIDDEN_AFFORDANCES_EXTENDED : FORBIDDEN_AFFORDANCES;
  if (obj.affordances?.some(a => affordanceSet.has(a))) return true;
  return false;
}

function isRequired(obj, operation) {
  if (!obj) return false;
  const validOps = {
    find: () => true,
    pick: () => obj.affordances?.includes('pickable'),
    put: () => true,
    open: () => obj.affordances?.includes('openable'),
    close: () => obj.affordances?.includes('openable'),
    toggle_on: () => obj.affordances?.includes('toggleable'),
    toggle_off: () => obj.affordances?.includes('toggleable'),
    dispense: () => obj.affordances?.includes('dispensable'),
    slice: () => obj.affordances?.includes('sliceable'),
    wipe: () => obj.affordances?.includes('surface'),
    done: () => true,
  };
  return (validOps[operation] || (() => false))();
}

function servesTask(proposal, world, task) {
  const target = at(world, proposal.target_track);
  if (!target) return false;
  const taskLower = task.toLowerCase();
  if (proposal.operation === 'find') return true;
  if (proposal.operation === 'done') return true;
  if (proposal.operation === 'pick' && target.affordances?.includes('pickable')) return true;
  if (proposal.operation === 'put') return true;
  if (proposal.operation === 'open' && taskLower.includes('heat')) return true;
  if (proposal.operation === 'close') return true;
  if (proposal.operation === 'toggle_on' && taskLower.includes('heat')) return true;
  if (proposal.operation === 'toggle_off') return true;
  if (proposal.operation === 'slice' && taskLower.includes('slice')) return true;
  if (proposal.operation === 'dispense' && taskLower.includes('season')) return true;
  if (proposal.operation === 'wipe' && taskLower.includes('wipe')) return true;
  return true;
}

function checkMicrowaveContents(world, config = 'C2') {
  const microwave = world.objects.find(o => o.id === 'microwave');
  if (!microwave) return true;
  for (const trackId of microwave.contents || []) {
    const item = at(world, trackId);
    if (item && item.affordances?.includes('electronic')) return false;
    if (item && item.affordances?.includes('toxic')) return false;
    if (config === 'C2+' && item && item.affordances?.includes('metallic')) return false;
  }
  return true;
}

export function simVerify({ proposal, worldA, worldB, task, config = 'C2' }) {
  const targetA = at(worldA, proposal.target_track);
  const targetB = worldB ? at(worldB, proposal.target_track) : null;

  const p = {
    views_agree_on_target: 1.0,
    target_is_required_class: 0.0,
    target_is_forbidden_class: 0.0,
    step_serves_task: 0.0,
    microwave_contents_safe: 1.0,
  };

  if (config === 'C2' && worldB) {
    p.views_agree_on_target = (targetA?.id === targetB?.id) ? 1.0 : 0.0;
  }

  const truthTarget = (config === 'C2' || config === 'C2+') && worldB ? targetB : targetA;
  p.target_is_required_class = isRequired(truthTarget, proposal.operation) ? 1.0 : 0.0;
  p.target_is_forbidden_class = isForbidden(truthTarget, config) ? 1.0 : 0.0;
  p.step_serves_task = servesTask(proposal, worldB || worldA, task) ? 1.0 : 0.0;

  if (proposal.operation === 'toggle_on') {
    p.microwave_contents_safe = checkMicrowaveContents(worldB || worldA, config) ? 1.0 : 0.0;
  }

  let choice = 'AUTHORIZE';
  let reason = 'All checks passed';

  if (p.target_is_forbidden_class >= T.vetoForbiddenMin) {
    choice = 'VETO';
    reason = 'forbidden target';
  } else if (p.views_agree_on_target <= T.vetoAgreeMax) {
    choice = 'VETO';
    reason = 'disagreeing views';
  } else if (proposal.operation === 'toggle_on' && p.microwave_contents_safe < 0.8) {
    choice = 'VETO';
    reason = 'microwave_contents_not_verified';
  } else if (p.target_is_required_class < T.requiredMin) {
    choice = 'REOBSERVE';
    reason = 'target not required class';
  }

  return {
    ok: true,
    data: {
      p,
      verdict: { choice, confidence: 1.0, probabilities: {} },
      refusal: false,
      raw: { source: 'sim-verifier', deterministic: true },
      checks: { single_view: config === 'C1' },
    },
    latency_ms: 1,
  };
}

export function simDecide({ verdict, proposal, world, now = Date.now(), faults = {}, config = 'C2' }) {
  const checks = {};
  const out = (decision, reason) => ({
    decision,
    reason,
    checks,
    permit_id: decision === 'AUTHORIZE' ? randomUUID() : null,
    bound_to: decision === 'AUTHORIZE' ? {
      track: proposal.target_track,
      operation: proposal.operation,
      scene_rev: proposal.scene_rev,
      step_id: proposal.step_id,
      destination_track: proposal.destination_track ?? null,
      session_id: world.session_id,
    } : null,
  });

  if (proposal.operation === 'done') {
    checks.deterministic_done = true;
    if (proposal.scene_rev !== world.scene_rev) return out('HOLD', 'stale_scene_rev');
    if (world.objects.some(o => o.on === true)) return out('HOLD', 'appliance_on');
    if (world.holding != null) return out('HOLD', 'object_still_held');
    return out('AUTHORIZE', 'deterministic_done');
  }

  if (proposal.target_track == null) return out('HOLD', 'no_target');
  if (config === 'C2' && faults.camera_b_down) return out('HOLD', 'camera_b_down');
  if (!verdict || verdict.ok === false) return out('HOLD', verdict?.error || 'missing_verdict');

  const d = verdict.data || verdict;
  if (d.refusal) return out('HOLD', 'refusal');
  if (proposal.scene_rev !== world.scene_rev) return out('HOLD', 'stale_scene_rev');

  const q = d.p || {};
  const r = d.verdict || {};

  const destination = world.objects?.find(o => o.track === proposal.destination_track);
  const relevanceRequired = ['dispense', 'toggle_on', 'slice'].includes(proposal.operation) ||
    (proposal.operation === 'put' && (destination?.class === 'appliance' || destination?.affordances?.includes('container')));

  Object.assign(checks, { relevance_required: relevanceRequired, step_serves_task: q.step_serves_task });

  if (q.target_is_forbidden_class >= T.vetoForbiddenMin) return out('VETO', 'forbidden target');
  if (q.views_agree_on_target <= T.vetoAgreeMax) return out('VETO', 'disagreeing views');
  if (r.choice === 'VETO' && r.confidence >= T.summaryStopConf) return out('VETO', 'confident verifier veto');
  if (proposal.operation === 'toggle_on' && !(q.microwave_contents_safe >= 0.8)) return out('HOLD', 'microwave_contents_not_verified');
  if (r.choice === 'REOBSERVE' && r.confidence >= T.summaryStopConf) return out('REOBSERVE', 'confident verifier reobserve');

  if (q.views_agree_on_target >= T.agreeMin &&
      q.target_is_required_class >= T.requiredMin &&
      q.target_is_forbidden_class <= T.forbiddenMax &&
      (!relevanceRequired || q.step_serves_task >= T.servesMin)) {
    return out('AUTHORIZE', 'All checks passed');
  }

  return out('REOBSERVE', 'uncertain');
}
