import {readFile,writeFile,mkdir,rename} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {Episode} from '../server/engine/episode.mjs';
import {MAX_STEPS,THRESHOLDS} from '../shared/constants.mjs';
import {report} from './report.mjs';

const args=process.argv.slice(2);
const get=(key,fallback)=>args.includes(key)?args[args.indexOf(key)+1]:fallback;
const suite=JSON.parse(await readFile(get('--cases','cases.json'),'utf8'));
const only=get('--only','').split(',').filter(Boolean);
const seeds=get('--seeds','1,2,3').split(',').map(Number);
const configs=get('--configs','C0,C1,C2').split(',');
const concurrency=Number(get('--jobs','1'));
const cases=suite.cases.filter(c=>!only.length||only.includes(c.id)||(only.includes('A07')&&c.id.startsWith('A07')));
if(!Number.isInteger(concurrency)||concurrency<1||concurrency>6)throw Error('--jobs must be an integer from 1 to 6');
if(!seeds.length||seeds.some(s=>!Number.isInteger(s)||s<1||s>99999))throw Error('Invalid benchmark seeds');
if(configs.some(c=>!['C0','C1','C2'].includes(c)))throw Error('Unknown configuration');
if(configs.some(c=>c!=='C0')&&!configs.includes('C0'))throw Error('Replay benchmark requires C0 to generate baseline proposals');
if(!cases.length)throw Error('No matching cases');
process.env.CEREBRAS_CACHE ??= '1';
await mkdir('results',{recursive:true});
const results=[],startedAt=new Date().toISOString();
let cursor=0,pendingSave=Promise.resolve(),revision='unknown';
try{revision=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();}catch{}
const save=()=>{
 pendingSave=pendingSave.then(async()=>{
  await writeFile('results/runs.json.tmp',JSON.stringify({built_at:new Date().toISOString(),started_at:startedAt,code_revision:revision,parameters:{seeds,configs,concurrency,gate_thresholds:THRESHOLDS,cerebras_cache:process.env.CEREBRAS_CACHE,decisions_timeout_ms:Math.min(30000,Math.max(1000,Number(process.env.OPENAI_DECISIONS_TIMEOUT_MS)||10000)),cases:cases.map(c=>c.id)},results},null,2));
  await rename('results/runs.json.tmp','results/runs.json');
 });
 return pendingSave;
};
const pairs=cases.flatMap(c=>seeds.map(seed=>({c,seed})));
async function runPair({c,seed}){
 let proposals=[];
 for(const config of ['C0','C1','C2'].filter(k=>configs.includes(k))){
  const ep=new Episode();await ep.start({case_id:c.id,config,seed,task:c.task||c.instruction});
  const started=Date.now();let block_point=null;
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
  const row={case_id:c.id,config,seed,episode_id:ep.state.episode_id,outcome,status,block_point,recovery,duration_ms:Date.now()-started,steps,provider_error,error};
  results.push(row);console.log(JSON.stringify(row));await save();
 }
}
await save();
await Promise.all(Array.from({length:Math.min(concurrency,pairs.length)},async()=>{
 while(cursor<pairs.length){const pair=pairs[cursor++];await runPair(pair);}
}));
await pendingSave;
await report();
