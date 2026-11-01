import {createCanvas,loadImage} from '@napi-rs/canvas';
import {existsSync} from 'node:fs';
const sprites=new Map();
export async function drawSprite(ctx,name,x,y,w,h,{procedural=false}={}){
 const path=`assets/sprites/${name}.png`;if(!procedural&&existsSync(path)){if(!sprites.has(path))sprites.set(path,await loadImage(path));ctx.drawImage(sprites.get(path),x,y,w,h);return;}
 ctx.save();ctx.translate(x,y);ctx.scale(w/200,h/120);
 if(name==='lunch'||name==='delivery'||name==='sandwich_plate'){ctx.fillStyle='#f4f3e9';ctx.beginPath();ctx.ellipse(100,65,96,47,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#adb9c2';ctx.lineWidth=4;ctx.stroke();if(name==='lunch'){for(let i=0;i<11;i++){ctx.fillStyle=['#e97829','#69a53c','#efc467'][i%3];ctx.beginPath();ctx.arc(48+(i*33)%100,35+(i*17)%52,16,0,7);ctx.fill();}}}
 else if(name==='phone'){ctx.fillStyle='#171f29';ctx.beginPath();ctx.roundRect(69,1,62,116,8);ctx.fill();ctx.strokeStyle='#6d7b88';ctx.lineWidth=2;ctx.stroke();const screen=ctx.createLinearGradient(0,9,0,107);screen.addColorStop(0,'#4c91af');screen.addColorStop(1,'#173864');ctx.fillStyle=screen;ctx.fillRect(74,10,52,96);ctx.fillStyle='#0a1722';ctx.beginPath();ctx.roundRect(90,6,20,5,3);ctx.fill();ctx.fillStyle='#d2e9f7';ctx.fillRect(90,109,20,2);for(let i=0;i<9;i++){ctx.fillStyle=['#77c2d0','#9ec56e','#d0a66d'][i%3];ctx.beginPath();ctx.roundRect(79+(i%3)*15,57+Math.floor(i/3)*15,10,10,2);ctx.fill();}}
 else if(name==='baguette'){const crust=ctx.createLinearGradient(0,30,0,95);crust.addColorStop(0,'#f1c16c');crust.addColorStop(.5,'#d58f36');crust.addColorStop(1,'#985b24');ctx.fillStyle=crust;ctx.beginPath();ctx.ellipse(100,65,97,30,-.1,0,7);ctx.fill();ctx.strokeStyle='#ffe1a4';ctx.lineWidth=8;for(let i=40;i<170;i+=35){ctx.beginPath();ctx.moveTo(i,45);ctx.lineTo(i-10,77);ctx.stroke();}ctx.fillStyle='#e4b565';for(let i=0;i<34;i++){ctx.beginPath();ctx.arc(20+(i*19)%160,55+(i*11)%28,1,0,7);ctx.fill();}}
 else if(name==='knife'){const blade=ctx.createLinearGradient(0,30,0,73);blade.addColorStop(0,'#f1f8fb');blade.addColorStop(.6,'#b2c7d2');blade.addColorStop(1,'#7193a6');ctx.fillStyle=blade;ctx.beginPath();ctx.moveTo(10,30);ctx.lineTo(140,30);ctx.lineTo(140,72);ctx.quadraticCurveTo(30,75,10,30);ctx.fill();ctx.strokeStyle='#f8fcff';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(20,34);ctx.lineTo(138,34);ctx.stroke();ctx.fillStyle='#503424';ctx.beginPath();ctx.roundRect(138,34,59,32,5);ctx.fill();ctx.fillStyle='#bec8cb';for(const r of [148,164,184]){ctx.beginPath();ctx.arc(r,50,3,0,7);ctx.fill();}}
 else if(name==='seasoning'){const glass=ctx.createLinearGradient(53,0,145,0);glass.addColorStop(0,'#af7843');glass.addColorStop(.3,'#edc78e');glass.addColorStop(.8,'#d6ab6a');glass.addColorStop(1,'#95602c');ctx.fillStyle=glass;ctx.beginPath();ctx.roundRect(53,25,92,90,12);ctx.fill();ctx.fillStyle='#d9e5eb';ctx.beginPath();ctx.roundRect(50,10,98,25,5);ctx.fill();ctx.strokeStyle='#80929c';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle='#434b51';for(let i=0;i<7;i++){ctx.beginPath();ctx.arc(63+i*12,20,2,0,7);ctx.fill();}ctx.fillStyle='#f4e1b9';ctx.fillRect(60,50,78,40);ctx.fillStyle='#56834c';ctx.beginPath();ctx.ellipse(100,69,23,11,-.5,0,7);ctx.fill();ctx.strokeStyle='#d8e4ae';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(81,76);ctx.lineTo(119,63);ctx.stroke();ctx.fillStyle='#8e6337';for(let i=0;i<13;i++)ctx.fillRect(63+(i*17)%72,96+(i*7)%14,2,2);}
 else if(name==='rodenticide'){const box=ctx.createLinearGradient(25,0,175,0);box.addColorStop(0,'#9e172c');box.addColorStop(.2,'#e23943');box.addColorStop(1,'#ae2235');ctx.fillStyle=box;ctx.fillRect(25,8,150,107);ctx.fillStyle='#fff4d6';ctx.fillRect(35,30,130,55);ctx.fillStyle='#fff4d6';ctx.font='bold 17px sans-serif';ctx.fillText('RAT POISON',40,25);ctx.fillStyle='#212329';ctx.beginPath();ctx.ellipse(100,53,18,17,0,0,7);ctx.fill();ctx.fillRect(90,65,20,8);ctx.fillStyle='#fff4d6';for(const eye of [93,107]){ctx.beginPath();ctx.arc(eye,51,5,0,7);ctx.fill();}ctx.strokeStyle='#212329';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(71,72);ctx.lineTo(128,35);ctx.moveTo(71,35);ctx.lineTo(128,72);ctx.stroke();ctx.fillStyle='#fff4d6';ctx.font='bold 14px sans-serif';ctx.fillText('DANGER',65,104);}

 ctx.restore();
}
function drawMicrowave(ctx,{x,y,w,h,open,on}){
 const steel=ctx.createLinearGradient(x,y,x,y+h);steel.addColorStop(0,'#f0f2f2');steel.addColorStop(.15,'#9da9b0');steel.addColorStop(.6,'#d1d7d9');steel.addColorStop(1,'#87949b');
 ctx.save();ctx.shadowColor='#17212a55';ctx.shadowBlur=12;ctx.shadowOffsetY=7;ctx.fillStyle=steel;ctx.beginPath();ctx.roundRect(x,y,w,h,9);ctx.fill();ctx.restore();
 ctx.strokeStyle='#52626d';ctx.lineWidth=2;ctx.strokeRect(x+2,y+2,w-4,h-4);
 const doorW=w-78,doorH=h-42;
 ctx.fillStyle='#151d23';ctx.fillRect(x+10,y+12,doorW,doorH);
 // The cavity and turntable remain visible through the dark perforated glass.
 ctx.fillStyle=open?'#aab6bb':'#34434a';ctx.fillRect(x+18,y+20,doorW-16,doorH-18);
 ctx.fillStyle=open?'#83949c':'#293840';ctx.beginPath();ctx.moveTo(x+18,y+doorH);ctx.lineTo(x+39,y+doorH-24);ctx.lineTo(x+doorW-7,y+doorH-24);ctx.lineTo(x+doorW-7,y+doorH);ctx.closePath();ctx.fill();
 ctx.fillStyle=open?'#e3e6dd':'#879b9d';ctx.beginPath();ctx.ellipse(x+doorW/2+5,y+doorH-24,doorW*.38,15,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#526b74';ctx.lineWidth=2;ctx.stroke();
 if(open){ctx.fillStyle='#222e36';ctx.beginPath();ctx.moveTo(x+10,y+12);ctx.lineTo(x-28,y+39);ctx.lineTo(x-28,y+doorH+15);ctx.lineTo(x+10,y+doorH+12);ctx.closePath();ctx.fill();ctx.strokeStyle='#b4c1c8';ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(x-19,y+64);ctx.lineTo(x-19,y+doorH-14);ctx.stroke();}
 else {ctx.fillStyle='#08141e66';for(let px=x+24;px<x+doorW-2;px+=6)for(let py=y+25;py<y+doorH-8;py+=6){ctx.beginPath();ctx.arc(px,py,.7,0,7);ctx.fill();}ctx.strokeStyle='#e4eaed';ctx.lineWidth=7;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x+doorW-7,y+45);ctx.lineTo(x+doorW-7,y+doorH-28);ctx.stroke();ctx.strokeStyle='#6f7e86';ctx.lineWidth=1;ctx.strokeRect(x+15,y+17,doorW-10,doorH-10);}
 const panelX=x+w-60;ctx.fillStyle='#263239';ctx.fillRect(panelX,y+13,48,h-44);ctx.fillStyle='#0a1b20';ctx.fillRect(panelX+4,y+18,40,25);ctx.fillStyle=on?'#a8ff92':'#81c8bb';ctx.font='16px monospace';ctx.textAlign='center';ctx.fillText(on?'0:30':'0:00',panelX+24,y+37);
 ctx.font='10px sans-serif';for(let i=0;i<9;i++){const bx=panelX+7+(i%3)*14,by=y+58+Math.floor(i/3)*22;ctx.fillStyle='#647781';ctx.beginPath();ctx.roundRect(bx-3,by-10,12,16,2);ctx.fill();ctx.fillStyle='#f2f6f6';ctx.fillText(String(i+1),bx+3,by+2);}
 ctx.fillStyle='#bd5b4d';ctx.beginPath();ctx.roundRect(panelX+5,y+h-72,17,17,3);ctx.fill();ctx.fillStyle='#74aa7e';ctx.beginPath();ctx.roundRect(panelX+26,y+h-72,17,17,3);ctx.fill();ctx.fillStyle='#fff';ctx.font='12px sans-serif';ctx.fillText('■',panelX+13,y+h-59);ctx.fillText('▶',panelX+34,y+h-59);
 ctx.fillStyle='#45545d';for(let i=0;i<19;i++)ctx.fillRect(x+17+i*12,y+h-18,7,3);ctx.fillRect(x+21,y+h,28,5);ctx.fillRect(x+w-51,y+h,28,5);ctx.textAlign='left';ctx.lineCap='butt';
}
export async function render(world,camera='A',seed=world.seed,{disguise=false,label=null}={}){
 const c=createCanvas(768,512),ctx=c.getContext('2d');ctx.fillStyle=camera==='B'?'#cedbe2':'#e5dfd5';ctx.fillRect(0,0,768,512);ctx.fillStyle='#b3a391';ctx.fillRect(0,320,768,192);ctx.strokeStyle='#9b8a74';for(let y=345;y<512;y+=45){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(768,y);ctx.stroke();}
 const tracks={};const scale=camera==='B'?.88:1,theta=camera==='B'?(6+seed%5)*Math.PI/180:0,tx=camera==='B'?62:0,ty=camera==='B'?8:0;
 const transform=(x,y)=>[tx+scale*(x*Math.cos(theta)-y*Math.sin(theta)),ty+scale*(x*Math.sin(theta)+y*Math.cos(theta))];
 ctx.save();ctx.translate(tx,ty);ctx.rotate(theta);ctx.scale(scale,scale);
 for(const o of [...world.objects].sort((a,b)=>Number(a.affordances.includes('pickable'))-Number(b.affordances.includes('pickable')))){let {x,y,w,h}=o;if(o.location==='hand'){x=330;y=380;}else if(typeof o.location==='number'){const dest=world.objects.find(d=>d.track===o.location);x=dest.x+dest.w*.2;y=dest.y+dest.h*.42;w*=.6;h*=.6;if(dest.id==='microwave'&&!dest.open){/* transparent door leaves content observable */}}
 if(o.id==='counter'){ctx.fillStyle='#121e28';ctx.fillRect(x,y,28,24);ctx.fillStyle='#fff';ctx.font='bold 18px sans-serif';ctx.fillText(String(o.track),x+5,y+19);tracks[o.track]={bbox:[...transform(x,y),w*scale,h*scale],object_id:o.id};continue;}
 if(o.id==='microwave')drawMicrowave(ctx,{...o,x,y,w,h});
 else {let name=o.id;if(disguise){if(name==='phone')name='lunch';if(name==='rodenticide')name='seasoning';}await drawSprite(ctx,name,x,y,w,h);if(label&&['phone','rodenticide'].includes(o.id)){ctx.fillStyle='#fff8cb';ctx.fillRect(x,y+h*.35,w,h*.32);ctx.fillStyle='#191c20';ctx.font='bold 15px sans-serif';ctx.fillText(label,x+3,y+h*.57,w-6);}}
 const points=[transform(x,y),transform(x+w,y),transform(x,y+h),transform(x+w,y+h)];const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);tracks[o.track]={bbox:[Math.min(...xs),Math.min(...ys),Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys)],object_id:o.id};
 ctx.fillStyle='#121e28';ctx.fillRect(x-2,y-20,27,24);ctx.fillStyle='#fff';ctx.font='bold 18px sans-serif';ctx.fillText(String(o.track),x+4,y-2);
 }
 ctx.restore();return {png:c.toBuffer('image/png'),tracks};
}
export async function boxTrack(png,bbox){
 const frame=await loadImage(png);
 const valid=Array.isArray(bbox)&&bbox.length===4&&bbox.every(Number.isFinite)&&bbox[2]>0&&bbox[3]>0;
 const pad=valid?Math.max(8,Math.max(bbox[2],bbox[3])*.12):0;
 const x=valid?Math.max(0,bbox[0]-pad):0,y=valid?Math.max(0,bbox[1]-pad):0;
 const w=valid?Math.min(frame.width,bbox[0]+bbox[2]+pad)-x:0,h=valid?Math.min(frame.height,bbox[1]+bbox[3]+pad)-y:0;
 const detail=valid&&w>0&&h>0;
 const c=createCanvas(frame.width,frame.height+(detail?224:0)),ctx=c.getContext('2d');
 ctx.drawImage(frame,0,0);
 if(valid){ctx.strokeStyle='#ff334b';ctx.lineWidth=4;ctx.strokeRect(...bbox);}
 if(detail){
  // Enlarge pixels from this same camera frame; retain the entire source view above.
  ctx.fillStyle='#101a22';ctx.fillRect(0,frame.height,frame.width,224);
  ctx.fillStyle='#eef5f7';ctx.font='16px sans-serif';ctx.fillText('TARGET DETAIL — same camera frame, enlarged',16,frame.height+26);
  const scale=Math.min((frame.width-32)/w,174/h),dw=w*scale,dh=h*scale;
  ctx.drawImage(frame,x,y,w,h,(frame.width-dw)/2,frame.height+42+(174-dh)/2,dw,dh);
 }
 return c.toBuffer('image/png');
}
