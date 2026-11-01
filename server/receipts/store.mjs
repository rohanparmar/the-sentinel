import {mkdir,writeFile,appendFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
export async function saveFrames(step,frames){await mkdir('results/frames',{recursive:true});const out={};for(const [kind,png]of Object.entries(frames)){if(!png)continue;await writeFile(`results/frames/${step}_${kind}.png`,png);out[kind]=`/frames/${step}_${kind}.png`;}return out;}
let appendQueue=Promise.resolve();
export async function saveReceipt(receipt){
 const frame_hashes={};
 for(const [kind,url]of Object.entries(receipt.frames||{})){
  if(!/^\/frames\/[a-zA-Z0-9_-]+\.png$/.test(url))throw Error('Invalid receipt frame path');
  frame_hashes[kind]=createHash('sha256').update(await readFile(`results${url}`)).digest('hex');
 }
 const evidence={...receipt,frame_hashes};
 for(const provider of ['driver','cerebras','decisions'])evidence[`${provider}_request_sha`]=receipt[`${provider}_request_sha`]??null;
 await mkdir('results',{recursive:true});
 appendQueue=appendQueue.catch(()=>{}).then(()=>appendFile('results/receipts.jsonl',JSON.stringify(evidence)+'\n'));
 await appendQueue;
}
