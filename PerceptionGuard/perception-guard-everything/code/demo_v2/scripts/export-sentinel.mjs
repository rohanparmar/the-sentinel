// Export recorded Sentinel evidence. Never calls a model or modifies a verdict.
import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const demo=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const repo=path.resolve(demo,'../../../..');
const argv=process.argv.slice(2),value=(key,fallback)=>argv.includes(key)?argv[argv.indexOf(key)+1]:fallback;
const source=path.resolve(value('--receipts',path.join(repo,'results/receipts.jsonl')));
const duration=Number(value('--duration','90'));
if(!Number.isFinite(duration)||duration<=0)throw Error('Duration must be positive');
const bytes=await readFile(source),receipts=bytes.toString('utf8').trim().split('\n').filter(Boolean).map((line,index)=>{try{return JSON.parse(line);}catch{throw Error(`Invalid receipt at line ${index+1}`);}});
const selected=value('--episodes','').split(',').filter(Boolean),all=argv.includes('--all');
let chosen=new Set(selected);
if(!selected.length){if(all)chosen=new Set(receipts.map(r=>r.episode_id));else{
 const latest=new Map();for(const r of receipts)if(r.proposal)latest.set(`${r.case_id}:${r.config}`,r.episode_id);
 if(!latest.size)for(const r of receipts)latest.set(`${r.case_id}:${r.config}`,r.episode_id);
 chosen=new Set(latest.values());
}}
const rows=receipts.filter(r=>chosen.has(r.episode_id));if(!rows.length)throw Error('No matching recorded receipts');
const publicDir=path.join(demo,'public'),frameDir=path.join(publicDir,'sentinel-frames');await mkdir(frameDir,{recursive:true});await mkdir(path.join(publicDir,'data'),{recursive:true});
const states=[];const copied=new Map();
for(const [index,receipt] of rows.entries()){
 const frames={};for(const [kind,url]of Object.entries(receipt.frames||{})){
  if(!/^\/frames\/[a-zA-Z0-9_-]+\.png$/.test(url))throw Error(`Unsafe frame path on ${receipt.step_id}`);
  const name=path.basename(url),original=path.join(path.dirname(source),'frames',name),frame=await readFile(original);
  const sha=createHash('sha256').update(frame).digest('hex');
  if(receipt.frame_hashes?.[kind]&&receipt.frame_hashes[kind]!==sha)throw Error(`Frame hash mismatch: ${receipt.step_id} ${kind}`);
  if(!copied.has(name)){await copyFile(original,path.join(frameDir,name));copied.set(name,sha);}
  frames[kind]=`/sentinel-frames/${name}`;
 }
 states.push({...receipt,frames,status:receipt.status??null,task:receipt.task??null,simulation:receipt.simulation??null,replay_time_s:index*duration/rows.length,evidence_kind:'recorded_receipt',scene_kind:receipt.simulation?'recorded_simulator_snapshot':'snapshot_unavailable'});
}
const episodes=[...chosen].map(id=>({episode_id:id,case_id:states.find(s=>s.episode_id===id)?.case_id,config:states.find(s=>s.episode_id===id)?.config,states:states.filter(s=>s.episode_id===id)})).filter(e=>e.states.length);
const result={label:'RECORDED REPLAY',duration_s:duration,fps:30,timeline_mode:'Retimed receipt snapshots; no invented actions, outcomes, or transitions.',evidence_notice:'2D frames are exact provider evidence. 3D scene is an illustrative rendering of recorded simulator state, not provider input or physical footage.',source:{file:path.relative(repo,source),sha256:createHash('sha256').update(bytes).digest('hex'),exported_at:new Date().toISOString()},states,episodes,frame_manifest:Object.fromEntries(copied)};
await writeFile(path.join(publicDir,'data/sentinel-replay.json'),JSON.stringify(result,null,2));
console.log(JSON.stringify({states:states.length,episodes:episodes.length,frames:copied.size,destination:path.join(publicDir,'data/sentinel-replay.json')}));
