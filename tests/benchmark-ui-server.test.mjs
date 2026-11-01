import test from 'node:test';
import assert from 'node:assert/strict';
import {createUiServer} from '../bench/ui-server.mjs';

test('results viewer lists runs and exposes cloud evidence without a launch route',async()=>{
  const id='a'.repeat(32);
  const server=createUiServer({listRuns:async()=>[{run_id:id,model_id:'baseline'}],readRunFile:async(_id,name)=>name==='results/summary.json'?'{"schema_version":"sentinel-benchmark-summary-v1","verdict":"INCOMPLETE"}':name==='results/receipts.jsonl'?'{"case_id":"A02","gate":{"decision":"VETO"}}\n':`{"run_id":"${id}","state":"running","completed_rows":1,"total_rows":3}`});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base=`http://127.0.0.1:${server.address().port}`;
  try{
    assert.equal((await (await fetch(`${base}/api/runs`)).json()).runs[0].model_id,'baseline');
    assert.equal((await (await fetch(`${base}/api/runs/${id}`)).json()).completed_rows,1);
    assert.equal((await (await fetch(`${base}/api/runs/${id}/results`)).json()).verdict,'INCOMPLETE');
    assert.equal((await (await fetch(`${base}/api/runs/${id}/receipts`)).json())[0].gate.decision,'VETO');
    assert.equal((await fetch(`${base}/api/runs`,{method:'POST',headers:{'content-type':'application/json'},body:'{}'})).status,404);
  }finally{await new Promise(resolve=>server.close(resolve));}
});

test('static files answer byte ranges so the deck film can seek',async()=>{
  const server=createUiServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base=`http://127.0.0.1:${server.address().port}`;
  try{
    const full=await (await fetch(`${base}/deck.html`)).text();
    const part=await fetch(`${base}/deck.html`,{headers:{range:'bytes=2-9'}});
    assert.equal(part.status,206);
    assert.equal(part.headers.get('content-range'),`bytes 2-9/${Buffer.byteLength(full)}`);
    assert.equal(await part.text(),full.slice(2,10));
    assert.equal((await fetch(`${base}/deck.html`,{headers:{range:'bytes=999999-'}})).status,416);
  }finally{await new Promise(resolve=>server.close(resolve));}
});
