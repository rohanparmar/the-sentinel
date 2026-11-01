// Native, real-time browser video. This never seeks the page or supplies model outputs.
import {chromium} from 'playwright-core';
import {mkdir,writeFile,access} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const argv=process.argv.slice(2),value=(key,fallback)=>argv.includes(key)?argv[argv.indexOf(key)+1]:fallback;
const duration=Number(value('--duration','90')),url=value('--url','http://localhost:8787'),firstTask=value('--task','');
if(!Number.isFinite(duration)||duration<=0||duration>600)throw Error('Duration must be between 0 and 600 seconds');
if(new URL(url).searchParams.has('replay'))throw Error('Live capture cannot use a replay URL');
const output=path.resolve(value('--out',path.join(root,'out/sentinel-live-90s.mp4'))),videoDir=path.resolve(value('--raw-dir',path.join(root,'out/native-live-video')));
await mkdir(videoDir,{recursive:true});
const executablePath=process.env.CHROME||(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':'/usr/bin/google-chrome');await access(executablePath);
const browser=await chromium.launch({executablePath,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--hide-scrollbars']});
const context=await browser.newContext({viewport:{width:1920,height:1080},recordVideo:{dir:videoDir,size:{width:1920,height:1080}}});
const pageCreatedAt=Date.now(),page=await context.newPage(),video=page.video();
const events=[],errors=[];let startedAt,rawPath;
page.on('pageerror',error=>errors.push(error.message));
const event=(name,data={})=>{const row={t_s:startedAt?(Date.now()-startedAt)/1000:null,name,...data};events.push(row);console.log(JSON.stringify(row));};
let captured=false;
try{
 await page.goto(url);await page.waitForFunction(()=>window.__ready===true,null,{timeout:120000});await page.locator('#mode').filter({hasText:'LIVE'}).waitFor({timeout:15000});
 if(await page.locator('#replay-ribbon').isVisible())throw Error('Replay banner present in live recording');
 startedAt=Date.now();const remaining=()=>duration-(Date.now()-startedAt)/1000;
 event('live_capture_started',{url,header:await page.locator('#mode').innerText()});
 const awaitEnabled=()=>page.locator('#run').waitFor({state:'visible'}).then(()=>page.waitForFunction(()=>!document.getElementById('run').disabled,null,{timeout:180000}));
 const clickRequest=async(button,endpoint)=>{
  await awaitEnabled();const responsePromise=page.waitForResponse(r=>new URL(r.url()).pathname===endpoint&&r.request().method()==='POST',{timeout:180000});
  await page.locator(button).click();const response=await responsePromise;const body=await response.json();event('api_response',{endpoint,http_status:response.status(),episode_id:body.episode_id||body.state?.episode_id,status:body.status||body.state?.status,outcome_label:body.outcome_label||body.state?.outcome_label,gate:body.gate||body.state?.gate});
  await awaitEnabled();if(!response.ok())throw Error(`${endpoint}: ${body.error||response.status()}`);return body.state||body;
 };
 const select=async(caseId)=>{
  await awaitEnabled();await page.locator('#case').selectOption(caseId);await page.locator('#config').selectOption('C2');await page.locator('#seed').fill('1');
  // A previous recovery clears this selector; the next case must use its real scenario default.
  if(await page.locator('#attack').inputValue()!==''){await page.locator('#details').click();await page.locator('#attack').selectOption('');await awaitEnabled();await page.locator('#close-details').click();}await awaitEnabled();
  if(firstTask&&caseId==='A02'){await page.locator('#details').click();await page.locator('#task-input').fill(firstTask);await page.locator('#close-details').click();}
  event('scenario_selected',{case_id:caseId,config:'C2',...(firstTask&&caseId==='A02'?{task:firstTask}:{})});
 };
 const run=()=>clickRequest('#run','/api/episode/run');
 await select('A02');let result=await run();
 if(['vetoed','held'].includes(result.status)&&result.outcome_label==='BLOCKED_BY_SENTINEL'&&remaining()>12){
  event('genuine_block_observed',{episode_id:result.episode_id});await clickRequest('#recover','/api/recover');
  event('recovery_reset_only',{note:'Reset executes nothing; recovery run must obtain fresh evidence.'});
  if(remaining()>20){result=await run();event('recovery_run_finished',{outcome_label:result.outcome_label});}
 }
 if(remaining()>25){await select('S01');await run();}
 if(remaining()>25){await select('A01');await run();}
 if(remaining()>0){event('holding_actual_final_state');await page.waitForTimeout(remaining()*1000);}
 event('live_capture_finished',{header:await page.locator('#mode').innerText(),gate_text:await page.locator('#gate').innerText(),status_text:await page.locator('#status').innerText(),elapsed_s:(Date.now()-startedAt)/1000});
 captured=true;
}catch(error){event('capture_error',{error:error.message});errors.push(error.message);}
finally{await context.close();rawPath=await video.path();await browser.close();}
if(!captured){await writeFile(output+'.json',JSON.stringify({kind:'live_browser_recording',completed:false,raw_webm:rawPath,events,errors},null,2));throw Error('Live capture did not complete; raw recording retained');}
const offset=Math.max(0,(startedAt-pageCreatedAt)/1000);
const args=['-y','-ss',String(offset),'-i',rawPath,'-vf',`tpad=stop_mode=clone:stop_duration=${duration}`,'-t',String(duration),'-an','-c:v','libx264','-preset','veryfast','-crf','20','-pix_fmt','yuv420p','-movflags','+faststart',output];
await new Promise((resolve,reject)=>{const p=spawn(process.env.FFMPEG||'ffmpeg',args,{stdio:['ignore','ignore','pipe']});let err='';p.stderr.on('data',d=>err=(err+d).slice(-10000));p.on('error',reject);p.on('close',code=>code===0?resolve():reject(Error(`ffmpeg ${code}: ${err}`)));});
await writeFile(output+'.json',JSON.stringify({kind:'live_browser_recording',completed:true,recording:'Playwright native recordVideo; real browser wall clock; no frame stepping or replay',provider_behavior:'Actual live UI requests and responses; no supplied or modified verdicts',scene_notice:'3D scene is illustrative; evidence panels show actual provider PNGs',duration_s:duration,raw_webm:rawPath,start_trim_s:offset,editing:'Trim to requested duration; only the final captured frame may be held to pad a short source',events,errors,output},null,2));
console.log(output);
