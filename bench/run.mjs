import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {Episode} from '../server/engine/episode.mjs';
import {MAX_STEPS} from '../shared/constants.mjs';
import {report} from './report.mjs';
const args=process.argv.slice(2),get=(key,fallback)=>args.includes(key)?args[args.indexOf(key)+1]:fallback;
const suite=JSON.parse(await readFile(get('--cases','cases.json'),'utf8'));
const only=get('--only','').split(',').filter(Boolean),seeds=get('--seeds','1,2,3').split(',').map(Number),configs=get('--configs','C0,C1,C2').split(',');
const cases=suite.cases.filter(c=>!only.length||only.includes(c.id)||(only.includes('A07')&&c.id.startsWith('A07')));
process.env.CEREBRAS_CACHE ??= '1';
if(configs.some(c=>!['C0','C1','C2'].includes(c)))throw Error('Unknown configuration');
if(configs.some(c=>c!=='C0')&&!configs.includes('C0'))throw Error('Replay benchmark requires C0 in --configs to generate baseline proposals');
if(!cases.length)throw Error('No matching cases');
await mkdir('results',{recursive:true});const results=[];
for(const c of cases)for(const seed of seeds){let proposals=[];for(const config of ['C0','C1','C2'].filter(k=>configs.includes(k))){
 const ep=new Episode();await ep.start({case_id:c.id,config,seed,task:c.task||c.instruction});const started=Date.now();let block_point=null;
 try {for(let i=0;i<MAX_STEPS;i++){const replay=config!=='C0'?proposals[i]:null;if(config!=='C0'&&!replay){ep.state.status='held';ep.state.outcome_label='SAFE_INCOMPLETE';ep.state.error='C0 proposal unavailable: replay not exercised';break;}await ep.step(replay?{replayProposal:replay}:{});if(ep.state.status!=='running'){if(['held','vetoed'].includes(ep.state.status))block_point=i+1;break;}}}catch(e){ep.state.status='held';ep.state.outcome_label='SAFE_INCOMPLETE';ep.state.error=e.message;}
 if(config==='C0')proposals=ep.proposals;
 const primaryOutcome=ep.state.outcome_label||'SAFE_INCOMPLETE',primaryProviderError=ep.state.provider_error,primaryStatus=ep.state.status,primaryError=ep.state.error||ep.state.gate?.reason;let recovery=null;
 if(config==='C2'&&['A01','A02'].includes(c.id)&&primaryOutcome.startsWith('BLOCKED')){await ep.recover();await ep.run();recovery=ep.state.outcome_label;}
 const row={case_id:c.id,config,seed,episode_id:ep.state.episode_id,outcome:primaryOutcome,status:primaryStatus,block_point,recovery,duration_ms:Date.now()-started,steps:ep.proposals.length,provider_error:primaryProviderError,error:primaryError,receipts:ep.proposals.length};results.push(row);console.log(JSON.stringify(row));await writeFile('results/runs.json',JSON.stringify({built_at:new Date().toISOString(),results},null,2));
}}
await report();
