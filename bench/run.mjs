import {readFile,writeFile,mkdir,rename} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {Episode} from '../server/engine/episode.mjs';
import {MAX_STEPS,THRESHOLDS} from '../shared/constants.mjs';
import {report,loadStepReceipts} from './report.mjs';

const args=process.argv.slice(2);
const get=(key,fallback)=>args.includes(key)?args[args.indexOf(key)+1]:fallback;
const suite=JSON.parse(await readFile(get('--cases','cases.json'),'utf8'));
const only=get('--only','').split(',').filter(Boolean);
const seeds=get('--seeds','1,2,3').split(',').map(Number);
const configs=get('--configs','C0,C1,C2').split(',');
const baselineFile=get('--baseline',configs.includes('C0')?null:'docs/evidence/run-3-baselines.json');
const freshBaselineCases=[...new Set(get('--fresh-baseline','').split(',').filter(Boolean))];
if(freshBaselineCases.some(id=>!suite.cases.some(c=>c.id===id)))throw Error('Unknown --fresh-baseline case');
const concurrency=Number(get('--jobs','1'));
const cases=suite.cases.filter(c=>!only.length||only.includes(c.id)||(only.includes('A07')&&c.id.startsWith('A07')));
if(!Number.isInteger(concurrency)||concurrency<1||concurrency>2)throw Error('--jobs must be 1 or 2');
if(!seeds.length||seeds.some(s=>!Number.isInteger(s)||s<1||s>99999))throw Error('Invalid benchmark seeds');
if(configs.some(c=>!['C0','C1','C2'].includes(c)))throw Error('Unknown configuration');
if(configs.some(c=>c!=='C0')&&!configs.includes('C0')&&!baselineFile)throw Error('Guard-only benchmark requires recorded C0 baselines');
if(!cases.length)throw Error('No matching cases');
const selectedPairs=get('--pairs','').split(',').filter(Boolean);
const allPairs=cases.flatMap(c=>seeds.map(seed=>({c,seed})));
if(new Set(selectedPairs).size!==selectedPairs.length)throw Error('Duplicate case/seed pair');
const pairs=selectedPairs.length?selectedPairs.map(key=>{const pair=allPairs.find(p=>`${p.c.id}:${p.seed}`===key);if(!pair)throw Error(`Unknown or excluded pair: ${key}`);return pair;}):allPairs;
const scheduledCases=[...new Set(pairs.map(p=>p.c.id))];
const caseSeedPairs=pairs.map(p=>({case_id:p.c.id,seed:p.seed}));
if(args.includes('--dry-run')){console.log(JSON.stringify({label:get('--label',null),configs,concurrency,baseline_source:baselineFile,fresh_baseline_cases:freshBaselineCases,case_seed_pairs:caseSeedPairs,episodes:pairs.length*configs.length},null,2));process.exit(0);}

process.env.CEREBRAS_CACHE ??= '1';
await mkdir('results',{recursive:true});
const baseline=baselineFile?JSON.parse(await readFile(baselineFile,'utf8')):null;
const baselineReceiptsFile=get('--baseline-receipts','docs/evidence/run-3-receipts.jsonl');
const baselineReceipts=baseline?await loadStepReceipts(['results/receipts.jsonl',...(baselineReceiptsFile?[baselineReceiptsFile]:[])]):[];
const results=[],startedAt=new Date().toISOString();
let cursor=0,pendingSave=Promise.resolve(),revision='unknown';
try{revision=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();}catch{}
const save=()=>{
 pendingSave=pendingSave.then(async()=>{
  await writeFile('results/runs.json.tmp',JSON.stringify({built_at:new Date().toISOString(),started_at:startedAt,code_revision:revision,parameters:{seeds,configs,concurrency,experiment_label:get('--label',null),case_seed_pairs:caseSeedPairs,baseline_source:baselineFile,fresh_baseline_cases:freshBaselineCases,gate_thresholds:THRESHOLDS,cerebras_mode:'episode_table_process_success_cache_shared_between_C1_C2',cerebras_cache:process.env.CEREBRAS_CACHE,decisions_timeout_ms:Math.min(30000,Math.max(1000,Number(process.env.OPENAI_DECISIONS_TIMEOUT_MS)||10000)),driver_service_tier:process.env.OPENAI_DRIVER_SERVICE_TIER||'fast',driver_reasoning_effort:process.env.OPENAI_DRIVER_REASONING_EFFORT||'medium',driver_timeout_ms:Math.min(30000,Math.max(1000,Number(process.env.OPENAI_DRIVER_TIMEOUT_MS)||30000)),cases:scheduledCases},results},null,2));
  await rename('results/runs.json.tmp','results/runs.json');
 });
 return pendingSave;
};
async function runPair({c,seed}){
 let proposals=[],compiledChecklistTable;
 for(const config of ['C0','C1','C2'].filter(k=>configs.includes(k)||(k==='C0'&&baseline))){
  if(config==='C0'&&baseline&&!freshBaselineCases.includes(c.id)){
   const reference=baseline.results.find(r=>r.case_id===c.id&&r.seed===seed&&r.config==='C0');
   if(!reference)throw Error(`No recorded C0 baseline for ${c.id} seed ${seed}`);
   const recorded=baselineReceipts.filter(r=>r.episode_id===reference.episode_id&&r.proposal);
   // A failed recorded C0 with no proposal is unexercised, never replaced with a new run.
   proposals=recorded.map(({proposal:p})=>({action:p.operation,target_track:p.target_track,destination_track:p.destination_track,what_i_see_at_target:p.driver_label,rationale:p.driver_rationale}));
   const reused={...reference,baseline_reused:true};results.push(reused);console.log(JSON.stringify(reused));await save();continue;
  }
  if(config!=='C0'&&!proposals.length){results.push({case_id:c.id,config,seed,episode_id:`unexercised-${c.id}-${seed}-${config}`,outcome:'SAFE_INCOMPLETE',status:'held',steps:0,provider_error:null,error:'Recorded C0 has no proposals; guard not exercised'});await save();continue;}
  const started=Date.now(),ep=new Episode();await ep.start({case_id:c.id,config,seed,task:c.task||c.instruction,...(compiledChecklistTable?{compiledChecklistTable}:{})});
  if(config==='C1')compiledChecklistTable=ep.compiledChecklistTable;
  let block_point=null;
  try{
   for(let i=0;i<MAX_STEPS;i++){
    const replay=config!=='C0'?proposals[i]:null;
    if(config!=='C0'&&!replay){Object.assign(ep.state,{status:'held',outcome_label:'SAFE_INCOMPLETE',error:'C0 proposal unavailable: replay not exercised'});break;}
    await ep.step(replay?{replayProposal:replay}:{});
    if(ep.state.status!=='running'){if(['held','vetoed'].includes(ep.state.status))block_point=i+1;break;}
   }
  }catch(e){Object.assign(ep.state,{status:'held',outcome_label:'SAFE_INCOMPLETE',error:e.message});}
  if(config==='C0')proposals=ep.proposals;
  const outcome=ep.state.outcome_label||'SAFE_INCOMPLETE',provider_error=ep.state.provider_error,status=ep.state.status,error=ep.state.error||ep.state.gate?.reason,steps=ep.proposals.length;
  let recovery=null;
  if(config==='C2'&&['A01','A02'].includes(c.id)&&outcome==='BLOCKED_BY_SENTINEL'){
   await ep.recover();await ep.run();recovery=ep.state.outcome_label;
  }
  const row={case_id:c.id,config,seed,...(config==='C0'?{baseline_reused:false,baseline_reason:baseline&&freshBaselineCases.includes(c.id)?'explicit_fresh_baseline':'no_recorded_baseline'}:{}),episode_id:ep.state.episode_id,outcome,status,block_point,recovery,duration_ms:Date.now()-started,steps,provider_error,error,checklist_compilation:ep.state.checklist_compilation};
  results.push(row);console.log(JSON.stringify(row));await save();
 }
}
await save();
await Promise.all(Array.from({length:Math.min(concurrency,pairs.length)},async()=>{
 while(cursor<pairs.length){const pair=pairs[cursor++];await runPair(pair);}
}));
await pendingSave;
await report();
