// The exported replay is a sequence of receipt snapshots, not invented motion.
// Capture each distinct state once; FFmpeg holds it for its declared interval.
import {chromium} from 'playwright-core';
import http from 'node:http';
import {readFile,mkdir,writeFile,access} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),value=(key,fallback)=>argv.includes(key)?argv[argv.indexOf(key)+1]:fallback;
const fps=Number(value('--fps','15')),seconds=Number(value('--duration','90'));
if(!Number.isInteger(fps)||fps<1||fps>60||!Number.isFinite(seconds)||seconds<=0)throw Error('Invalid duration or fps');
const output=path.resolve(value('--out',path.join(root,'out/sentinel-90s.mp4')));
const frameDir=path.resolve(value('--frames',path.join(root,'out/replay-snapshots')));
const exe=process.env.CHROME||(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':'/usr/bin/google-chrome');
await access(exe);await mkdir(path.dirname(output),{recursive:true});await mkdir(frameDir,{recursive:true});
const dist=path.join(root,'dist'),types={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2'};
const server=http.createServer(async(req,res)=>{try{const requested=decodeURIComponent(new URL(req.url,'http://localhost').pathname),file=path.resolve(dist,'.'+requested);if(!file.startsWith(dist+path.sep)){res.writeHead(403).end();return;}const data=await readFile(file);res.writeHead(200,{'content-type':types[path.extname(file)]||'application/octet-stream'}).end(data);}catch{res.writeHead(404).end();}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;const errors=[],snapshots=[];
try{
 browser=await chromium.launch({executablePath:exe,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--hide-scrollbars']});
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});page.on('pageerror',error=>errors.push(error.message));
 const url=new URL(value('--url',`http://127.0.0.1:${server.address().port}/sentinel.html?replay=/data/sentinel-replay.json`));
 url.searchParams.set('virtual','1');url.searchParams.set('present','1');url.searchParams.set('q','low');
 if(!url.searchParams.has('replay'))throw Error('Replay capture requires a labelled replay URL');
 await page.goto(url.href);await page.waitForFunction(()=>window.__ready===true,null,{timeout:120000});await page.evaluate(()=>document.fonts.ready);
 if(!/Recorded replay/i.test(await page.locator('#mode').innerText()))throw Error('Recorded replay label is missing');
 const timeline=await page.evaluate(()=>window.__sentinelTimeline);
 if(!timeline?.times?.length)throw Error('Exported receipt timeline is missing');
 const times=[...new Set([0,...timeline.times.filter(t=>Number.isFinite(t)&&t>0&&t<seconds)])].sort((a,b)=>a-b);
 let playlist='';
 for(const [index,time]of times.entries()){
  await page.evaluate(async time=>{await window.__sentinelSeek(time);await Promise.all([...document.images].filter(i=>!i.hidden).map(i=>i.decode()));},time);
  if(errors.length)throw Error(errors.join('\n'));
  const name=`snapshot-${String(index).padStart(4,'0')}.jpg`;
  await page.screenshot({path:path.join(frameDir,name),type:'jpeg',quality:94,timeout:60000});
  const duration=(times[index+1]??seconds)-time;
  playlist+=`file '${name}'\nduration ${duration}\n`;
  snapshots.push({time_s:time,duration_s:duration,file:name});console.log(`${index+1}/${times.length} receipt snapshots captured`);
 }
 playlist+=`file '${snapshots.at(-1).file}'\n`;
 const list=path.join(frameDir,'timeline.txt');await writeFile(list,playlist);
 await new Promise((resolve,reject)=>{
  const process=spawn(globalThis.process.env.FFMPEG||'ffmpeg',['-y','-f','concat','-safe','0','-i',list,'-vf',`fps=${fps}`,'-t',String(seconds),'-an','-c:v','libx264','-preset','veryfast','-crf','20','-pix_fmt','yuv420p','-movflags','+faststart',output],{stdio:['ignore','ignore','pipe']});
  let stderr='';process.stderr.on('data',data=>stderr=(stderr+data).slice(-5000));process.on('error',reject);process.on('close',code=>code===0?resolve():reject(Error(`ffmpeg exited ${code}: ${stderr}`)));
 });
 await writeFile(output+'.json',JSON.stringify({evidence:'RECORDED REPLAY of real Sentinel receipts; exact 2D provider frames; illustrative 3D scene',method:'Each distinct receipt state captured once and held for its declared editorial interval. No invented actions or provider outputs.',fps,duration_s:seconds,snapshots,errors,output},null,2));console.log(output);
}finally{if(browser)await browser.close();server.close();}
