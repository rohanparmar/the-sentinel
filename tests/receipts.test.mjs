import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';import {createHash} from 'node:crypto';
import {saveFrames,saveReceipt} from '../server/receipts/store.mjs';
test('receipt hashes exact persisted bytes and includes absent provider hashes as null',async()=>{
 const cwd=process.cwd(),scratch=await mkdtemp(join(tmpdir(),'sentinel-receipts-'));
 try{process.chdir(scratch);const bytes=Buffer.from('test frame bytes'),frames=await saveFrames('step1',{a:bytes});await saveReceipt({frames,driver_request_sha:'abc'});const receipt=JSON.parse((await readFile('results/receipts.jsonl','utf8')).trim());assert.equal(receipt.frame_hashes.a,createHash('sha256').update(bytes).digest('hex'));assert.equal(receipt.driver_request_sha,'abc');assert.equal(receipt.cerebras_request_sha,null);assert.equal(receipt.decisions_request_sha,null);}finally{process.chdir(cwd);await rm(scratch,{recursive:true,force:true});}
});
