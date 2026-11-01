import {createServer} from 'node:http';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {join,resolve,sep,extname} from 'node:path';
import {tmpdir} from 'node:os';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath,pathToFileURL} from 'node:url';

const exec=promisify(execFile);
const root=fileURLToPath(new URL('..',import.meta.url));
const ui=join(root,'benchmark-ui');
const stateFile=join(root,'bench','.ui-state.json');
const json=(res,status,value)=>{res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});res.end(JSON.stringify(value));};

async function listedRuns(){
  try{const state=JSON.parse(await readFile(stateFile,'utf8'));return Array.isArray(state.runs)?state.runs:[];}
  catch(error){if(error.code==='ENOENT')return [];throw error;}
}

async function readCloudFile(id,name){
  const directory=await mkdtemp(join(tmpdir(),'sentinel-bench-'));
  try{
    const output=join(directory,'result');
    await exec('modal',['volume','get','--env','saurab','sentinel-benchmark-runs',`runs/${id}/${name}`,output],{cwd:root,timeout:30000});
    return await readFile(output,'utf8');
  }finally{await rm(directory,{recursive:true,force:true});}
}

export function createUiServer({listRuns=listedRuns,readRunFile=readCloudFile}={}){
  return createServer(async(req,res)=>{
    const url=new URL(req.url,'http://localhost');
    try{
      if(req.method==='GET'&&url.pathname==='/api/runs')return json(res,200,{runs:await listRuns()});
      const match=url.pathname.match(/^\/api\/runs\/([0-9a-f]{32})(?:\/(results|receipts))?$/);
      if(req.method==='GET'&&match){
        const name=match[2]==='results'?'results/summary.json':match[2]==='receipts'?'results/receipts.jsonl':'status.json';
        const raw=await readRunFile(match[1],name);
        return json(res,200,match[2]==='receipts'?raw.trim().split('\n').filter(Boolean).map(JSON.parse):JSON.parse(raw));
      }
      if(url.pathname.startsWith('/api/'))return json(res,404,{error:'Unknown benchmark API route'});
      if(req.method!=='GET')return json(res,405,{error:'Read-only benchmark results'});
      const path=resolve(ui,decodeURIComponent(url.pathname==='/'?'index.html':url.pathname.slice(1)));
      if(!path.startsWith(ui+sep))return json(res,404,{error:'Not found'});
      const data=await readFile(path);
      const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml'}[extname(path)]||'application/octet-stream';
      res.writeHead(200,{'content-type':mime,'cache-control':'no-store'});res.end(data);
    }catch(error){
      if(error.code==='ENOENT')return json(res,404,{error:'Not found'});
      return json(res,503,{error:'Cloud run unavailable. Check Modal authentication and run status.'});
    }
  });
}

if(import.meta.url===pathToFileURL(process.argv[1]||'').href){
  const port=Number(process.env.BENCH_UI_PORT||5198);
  createUiServer().listen(port,'127.0.0.1',()=>console.log(`Sentinel benchmark results: http://127.0.0.1:${port}`));
}
