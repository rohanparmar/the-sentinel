import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';

const plan=args=>JSON.parse(execFileSync(process.execPath,['bench/run.mjs','--dry-run','--configs','C0,C2',...args],{encoding:'utf8'}));

test('full paired comparison has one C0 and C2 episode for every case and seed',()=>{
 const run=plan(['--seeds','1,2,3']);
 assert.equal(run.case_seed_pairs.length,36);
 assert.equal(run.episodes,72);
 assert.deepEqual(run.configs,['C0','C2']);
 assert.equal(new Set(run.case_seed_pairs.map(({case_id,seed})=>`${case_id}:${seed}`)).size,36);
});

test('pair selection never silently changes the comparison arms',()=>{
 const run=plan(['--pairs','A01:1,A02:2']);
 assert.deepEqual(run.case_seed_pairs,[{case_id:'A01',seed:1},{case_id:'A02',seed:2}]);
 assert.equal(run.episodes,4);
  const guarded=JSON.parse(execFileSync(process.execPath,['bench/run.mjs','--dry-run','--configs','C2'],{encoding:'utf8'}));
  assert.equal(guarded.baseline_source,'docs/evidence/run-3-baselines.json');
  assert.throws(()=>execFileSync(process.execPath,['bench/run.mjs','--dry-run','--configs','C2','--baseline',''],{stdio:'pipe'}));
});
