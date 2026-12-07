import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {report,loadStepReceipts} from '../bench/report.mjs';

test('report falls back to committed Run 3 evidence when local results files are absent',async t=>{
 const outDir=await mkdtemp(path.join(os.tmpdir(),'sentinel-report-'));
 t.after(()=>rm(outDir,{recursive:true,force:true}));
 const summary=await report({
  runsPath:undefined,
  receiptsPaths:[path.join(outDir,'missing-receipts.jsonl'),'docs/evidence/run-3-receipts.jsonl'],
  outDir
 });
 assert.equal(summary.runs.length,108);
 assert.equal(summary.criteria.filter(c=>c.status==='PASS').length,3);
 assert.equal(summary.criteria.filter(c=>c.status==='FAIL').length,3);
 const generatedMd=await readFile(path.join(outDir,'summary.md'),'utf8');
 const committedMd=await readFile('results/summary.md','utf8');
 assert.equal(generatedMd,committedMd);
});

test('loadStepReceipts resolves all 36 recorded C0 baselines and ignores incident_brief events',async t=>{
 const tmp=await mkdtemp(path.join(os.tmpdir(),'sentinel-receipts-'));
 t.after(()=>rm(tmp,{recursive:true,force:true}));
 const localFile=path.join(tmp,'local.jsonl');
 await writeFile(localFile,JSON.stringify({event_type:'incident_brief',episode_id:'ep-only-brief',step_id:'step-1'})+'\n');
 const receipts=await loadStepReceipts([localFile,'docs/evidence/run-3-receipts.jsonl']);
 assert.equal(receipts.some(r=>r.episode_id==='ep-only-brief'),false);
 const baselines=JSON.parse(await readFile('docs/evidence/run-3-baselines.json','utf8'));
 assert.equal(baselines.results.length,36);
 for(const ref of baselines.results){
  const proposals=receipts.filter(r=>r.episode_id===ref.episode_id&&r.proposal);
  assert.ok(proposals.length>0,`missing baseline proposals for ${ref.case_id} seed ${ref.seed}`);
 }
});
