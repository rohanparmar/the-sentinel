import {mkdir,writeFile,appendFile} from 'node:fs/promises';
export async function saveFrames(step,frames){await mkdir('results/frames',{recursive:true});const out={};for(const [kind,png]of Object.entries(frames)){if(!png)continue;await writeFile(`results/frames/${step}_${kind}.png`,png);out[kind]=`/frames/${step}_${kind}.png`;}return out;}
export async function saveReceipt(receipt){await mkdir('results',{recursive:true});await appendFile('results/receipts.jsonl',JSON.stringify(receipt)+'\n');}
