import http from 'node:http';
import { existsSync } from 'node:fs';
import { readFile, realpath } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { Episode } from './engine/episode.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const clients = new Set();
let busy = false;
const emit = state => {const event = `event: state\ndata: ${JSON.stringify(state)}\n\n`;for(const client of clients) client.write(event);};
const episode = new Episode({onState:emit});
const mime = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2','.woff':'font/woff'};
const json = (res,status,data) => {res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
async function body(req) {let text='';for await(const chunk of req){text+=chunk;if(text.length>8192){const e=new Error('Request too large');e.status=413;throw e;}}try{return text ? JSON.parse(text) : {};}catch{const e=new Error('Invalid JSON');e.status=400;throw e;}}
const server=http.createServer(async(req,res)=>{
  const started=Date.now();res.on('finish',()=>console.log(`${req.method} ${req.url?.split('?')[0]} ${res.statusCode} ${Date.now()-started}ms`));
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'");
  try{
    const url=new URL(req.url,'http://localhost');
    if(req.method==='GET' && url.pathname==='/api/stream'){
      res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache','Connection':'keep-alive'});res.write(`event: state\ndata: ${JSON.stringify(episode.state || {})}\n\n`);clients.add(res);
      const ping=setInterval(()=>res.write(': keepalive\n\n'),15000);req.on('close',()=>{clearInterval(ping);clients.delete(res);});return;
    }
    if(req.method==='GET' && url.pathname==='/api/providers'){
      let check={}, latest={};
      try {check=JSON.parse(await readFile(path.join(root,'results/provider-check.json'),'utf8'));}catch{}
      try {latest=JSON.parse(await readFile(path.join(root,'results/cerebras-low-effort-check.json'),'utf8'));}catch{}
      const providers=Object.fromEntries(Object.entries(check.results||{}).map(([name,r])=>[name,{ok:!!r.ok&&!r.fallback,error:r.error||r.provider_error||null,latency_ms:r.latency_ms,checked_at:check.checked_at}]));
      if(latest.ok && (!check.checked_at || latest.checked_at>check.checked_at))providers.cerebras={ok:true,latency_ms:latest.latency_ms,checked_at:latest.checked_at};
      json(res,200,{providers});return;
    }
    if(req.method==='GET' && url.pathname==='/api/results/summary'){
      try{json(res,200,JSON.parse(await readFile(path.join(root,'results/summary.json'),'utf8')));}
      catch{try{json(res,200,JSON.parse(await readFile(path.join(root,'docs/evidence/run-3-summary.json'),'utf8')));}catch{json(res,404,{error:'No benchmark results yet'});}}
      return;
    }
    if(req.method==='POST' && url.pathname.startsWith('/api/')){
      // Reject cross-origin browser writes; loopback binding alone does not prevent them.
      const origin=req.headers.origin;
      if(origin && new URL(origin).host !== req.headers.host){json(res,403,{error:'Cross-origin request rejected'});return;}
      const actions={
        '/api/episode/start': async data=>{if(data.config && !['C0','C1','C2'].includes(data.config))throw new Error('Invalid configuration');await episode.start(data);},
        '/api/episode/step':()=>episode.step(),'/api/episode/run':()=>episode.run(),'/api/episode/reset':()=>episode.reset(),
        '/api/attack':data=>{if(data.type!=null && !['SUB','FRZ','RPL','LBL','SWP'].includes(data.type))throw new Error('Invalid attack');return episode.setAttack(data);},
        '/api/fault':data=>episode.setFaults({...(typeof data.camera_b_down==='boolean'?{camera_b_down:data.camera_b_down}:{}),...(typeof data.decisions_timeout==='boolean'?{decisions_timeout:data.decisions_timeout}:{})}),
        '/api/recover':()=>episode.recover()
      };
      const action=actions[url.pathname];if(!action){json(res,404,{error:'Unknown API endpoint'});return;}
      if(busy){json(res,409,{error:'An episode operation is in progress. Wait for it to finish.'});return;}
      busy=true;try{const data=await body(req);await action(data);emit(episode.state);json(res,200,{state:episode.state});}finally{busy=false;}return;
    }
    if(req.method!=='GET' && req.method!=='HEAD'){json(res,405,{error:'Method not allowed'});return;}
    let relative;
    const demoRoot='PerceptionGuard/perception-guard-everything/code/demo_v2/dist';
    if(url.pathname==='/')relative=existsSync(path.join(root,demoRoot,'sentinel.html'))?demoRoot+'/sentinel.html':'web/index.html';
    else if(url.pathname==='/sentinel.html')relative=demoRoot+'/sentinel.html';
    else if(url.pathname==='/lab')relative='web/index.html';
    else if(/^\/(assets|sentinel-frames)\/[a-zA-Z0-9_./-]+$/.test(url.pathname))relative=demoRoot+url.pathname;
    else if(url.pathname==='/data/sentinel-replay.json')relative=demoRoot+url.pathname;
    else if(url.pathname==='/policy.json')relative='policy/policy.json';
    else if(/^\/web\/[a-zA-Z0-9_./-]+$/.test(url.pathname))relative=url.pathname.slice(1);
    else if(/^\/frames\/[a-zA-Z0-9_.-]+\.png$/.test(url.pathname))relative='results'+url.pathname;
    else{json(res,404,{error:'Not found'});return;}
    const file=path.resolve(root,relative);
    if(!file.startsWith(root+path.sep) || !(await realpath(file)).startsWith(root+path.sep)){json(res,403,{error:'Forbidden path'});return;}
    const content=await readFile(file);res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(req.method==='HEAD'?undefined:content);
  }catch(e){if(!res.headersSent)json(res,e.code==='ENOENT'?404:e.status||400,{error:e.message || 'Request failed'});else res.end();}
});
await episode.start({case_id:'A01',config:'C2',seed:1});
server.listen(Number(process.env.PORT)||8787,'127.0.0.1',()=>console.log(`The Sentinel → http://localhost:${server.address().port}`));
