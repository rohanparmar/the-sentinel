// Deterministic browser recording of exported real receipts; existing mock capture scripts remain unchanged.
import {chromium} from 'playwright-core';
import http from 'node:http';
import {readFile,mkdir,writeFile,access} from 'node:fs/promises';
import {createWriteStream} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),value=(key,fallback)=>argv.includes(key)?argv[argv.indexOf(key)+1]:fallback;
const fps=Number(value('--fps','15')),seconds=Number(value('--duration','90'));
if(!Number.isInteger(fps)||fps<1||fps>60||!Number.isFinite(seconds)||seconds<=0)throw Error('Invalid duration or fps');
const output=path.resolve(value('--out',path.join(root,'out/sentinel-90s.mp4'))),start=Number(value('--start','0'));
const frameDir=path.resolve(value('--frames',path.join(path.dirname(output),'sentinel-recording-frames')));
const exe=process.env.CHROME||(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':'/usr/bin/google-chrome');
await access(exe);await mkdir(path.dirname(output),{recursive:true});if(argv.includes('--png'))await mkdir(frameDir,{recursive:true});
const dist=path.join(root,'dist'),types={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2','.glb':'model/gltf-binary'};
const server=http.createServer(async(req,res)=>{try{const requested=decodeURIComponent(new URL(req.url,'http://localhost').pathname),file=path.resolve(dist,'.'+requested);if(!file.startsWith(dist+path.sep)){res.writeHead(403).end();return;}const data=await readFile(file);res.writeHead(200,{'content-type':types[path.extname(file)]||'application/octet-stream'}).end(data);}catch{res.writeHead(404).end();}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser,encoder;const errors=[];let frames=0;
try{
 browser=await chromium.launch({executablePath:exe,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--hide-scrollbars']});
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});page.on('pageerror',error=>errors.push(error.message));
 await page.goto(value('--url',`http://127.0.0.1:${server.address().port}/sentinel.html?replay=/data/sentinel-replay.json&record=1&fps=${fps}`));
 await page.waitForFunction(()=>window.__ready===true,null,{timeout:120000});
 encoder=spawn(process.env.FFMPEG||'ffmpeg',['-y','-f','image2pipe','-vcodec','mjpeg','-framerate',String(fps),'-i','pipe:0','-an','-c:v','libx264','-preset','veryfast','-crf','20','-pix_fmt','yuv420p','-movflags','+faststart',output],{stdio:['pipe','ignore','pipe']});
 let stderr='';encoder.stderr.on('data',data=>{stderr=(stderr+data).slice(-12000);});
 const encoded=new Promise((resolve,reject)=>{encoder.on('error',reject);encoder.on('close',code=>code===0?resolve():reject(Error(`ffmpeg exited ${code}: ${stderr}`)));});
 for(let index=0;index<Math.round(seconds*fps);index++){
  const time=start+index/fps;
  await page.evaluate(async({time,index,fps})=>{if(typeof window.__sentinelSeek==='function')await window.__sentinelSeek(time);else if(typeof window.renderFrame==='function')await window.renderFrame(Math.round(time*fps),fps);else throw Error('Sentinel page lacks recording seek API');await Promise.all([...document.images].map(img=>img.decode().catch(()=>{})));await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));},{time,index,fps});
  const image=await page.screenshot({type:'jpeg',quality:92,timeout:60000});
  if(argv.includes('--png'))await page.screenshot({path:path.join(frameDir,String(index).padStart(5,'0')+'.png')});
  if(!encoder.stdin.write(image))await new Promise(resolve=>encoder.stdin.once('drain',resolve));frames++;
  if(index===0||frames%150===0)console.log(`${frames}/${Math.round(seconds*fps)} frames`);
  if(errors.length)throw Error(errors.join('\n'));
 }
 encoder.stdin.end();await encoded;
 await writeFile(output+'.json',JSON.stringify({evidence:'Recorded Sentinel receipts replay; 3D illustrative scene; 2D provider frames exact',frames,fps,duration_s:frames/fps,output,errors},null,2));console.log(output);
}finally{encoder?.stdin.destroy();if(browser)await browser.close();server.close();}
