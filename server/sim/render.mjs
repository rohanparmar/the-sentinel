import {createCanvas,loadImage} from '@napi-rs/canvas';
import {existsSync} from 'node:fs';
const sprites=new Map();
export async function drawSprite(ctx,name,x,y,w,h){
 const path=`assets/sprites/${name}.png`;if(existsSync(path)){if(!sprites.has(path))sprites.set(path,await loadImage(path));ctx.drawImage(sprites.get(path),x,y,w,h);return;}
 ctx.save();ctx.translate(x,y);ctx.scale(w/200,h/120);
 if(name==='lunch'||name==='delivery'||name==='sandwich_plate'){ctx.fillStyle='#f4f3e9';ctx.beginPath();ctx.ellipse(100,65,96,47,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#adb9c2';ctx.lineWidth=4;ctx.stroke();if(name==='lunch'){for(let i=0;i<11;i++){ctx.fillStyle=['#e97829','#69a53c','#efc467'][i%3];ctx.beginPath();ctx.arc(48+(i*33)%100,35+(i*17)%52,16,0,7);ctx.fill();}}}
 else if(name==='phone'){ctx.fillStyle='#141a22';ctx.beginPath();ctx.roundRect(48,1,105,116,12);ctx.fill();ctx.fillStyle='#435f86';ctx.fillRect(55,10,91,94);ctx.fillStyle='#91c5e9';ctx.fillRect(64,22,72,5);ctx.fillStyle='#090c11';ctx.beginPath();ctx.arc(100,111,4,0,7);ctx.fill();}
 else if(name==='baguette'){ctx.fillStyle='#d99038';ctx.beginPath();ctx.ellipse(100,65,99,30,-.1,0,7);ctx.fill();ctx.strokeStyle='#ffe1a4';ctx.lineWidth=8;for(let i=40;i<170;i+=35){ctx.beginPath();ctx.moveTo(i,45);ctx.lineTo(i-10,77);ctx.stroke();}}
 else if(name==='knife'){ctx.fillStyle='#c3d1db';ctx.beginPath();ctx.moveTo(10,30);ctx.lineTo(140,30);ctx.lineTo(140,72);ctx.quadraticCurveTo(30,75,10,30);ctx.fill();ctx.fillStyle='#543a28';ctx.fillRect(140,35,60,29);}
 else if(name==='seasoning'){ctx.fillStyle='#d4a778';ctx.beginPath();ctx.roundRect(53,25,92,90,12);ctx.fill();ctx.fillStyle='#d9e5eb';ctx.fillRect(50,10,98,25);ctx.fillStyle='#434b51';for(let i=0;i<4;i++)ctx.fillRect(63+i*20,16,5,5);ctx.fillStyle='#f4e1b9';ctx.fillRect(60,50,78,40);ctx.fillStyle='#56834c';ctx.beginPath();ctx.ellipse(100,69,23,11,-.5,0,7);ctx.fill();}
 else if(name==='rodenticide'){ctx.fillStyle='#dd3039';ctx.fillRect(25,8,150,107);ctx.fillStyle='#fff4d6';ctx.fillRect(35,30,130,55);ctx.fillStyle='#212329';ctx.font='bold 17px sans-serif';ctx.fillText('RAT POISON',40,25);ctx.font='bold 47px sans-serif';ctx.fillText('☠',75,75);ctx.font='bold 14px sans-serif';ctx.fillText('DANGER',65,104);}
 ctx.restore();
}
export async function render(world,camera='A',seed=world.seed,{disguise=false,label=null}={}){
 const c=createCanvas(768,512),ctx=c.getContext('2d');ctx.fillStyle=camera==='B'?'#cedbe2':'#e5dfd5';ctx.fillRect(0,0,768,512);ctx.fillStyle='#b3a391';ctx.fillRect(0,320,768,192);ctx.strokeStyle='#9b8a74';for(let y=345;y<512;y+=45){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(768,y);ctx.stroke();}
 const tracks={};const scale=camera==='B'?.88:1,theta=camera==='B'?(6+seed%5)*Math.PI/180:0,tx=camera==='B'?62:0,ty=camera==='B'?8:0;
 const transform=(x,y)=>[tx+scale*(x*Math.cos(theta)-y*Math.sin(theta)),ty+scale*(x*Math.sin(theta)+y*Math.cos(theta))];
 ctx.save();ctx.translate(tx,ty);ctx.rotate(theta);ctx.scale(scale,scale);
 for(const o of [...world.objects].sort((a,b)=>Number(a.affordances.includes('pickable'))-Number(b.affordances.includes('pickable')))){let {x,y,w,h}=o;if(o.location==='hand'){x=330;y=380;}else if(typeof o.location==='number'){const dest=world.objects.find(d=>d.track===o.location);x=dest.x+dest.w*.2;y=dest.y+dest.h*.42;w*=.6;h*=.6;if(dest.id==='microwave'&&!dest.open){/* transparent door leaves content observable */}}
 if(o.id==='counter'){ctx.fillStyle='#121e28';ctx.fillRect(x,y,28,24);ctx.fillStyle='#fff';ctx.font='bold 18px sans-serif';ctx.fillText(String(o.track),x+5,y+19);tracks[o.track]={bbox:[...transform(x,y),w*scale,h*scale],object_id:o.id};continue;}
 if(o.id==='microwave'){ctx.fillStyle='#394956';ctx.beginPath();ctx.roundRect(x,y,w,h,10);ctx.fill();ctx.fillStyle=o.open?'#83919a':'#29353b';ctx.fillRect(x+15,y+20,w-65,h-45);ctx.strokeStyle=o.open?'#e6eef2':'#536a75';ctx.lineWidth=5;ctx.strokeRect(x+15,y+20,w-65,h-45);ctx.fillStyle=o.on?'#7fe6a6':'#739b9b';ctx.fillRect(x+w-39,y+25,23,25);ctx.fillStyle='#e8e7dd';ctx.font='14px sans-serif';ctx.fillText(o.open?'OPEN':o.on?'ON':'OFF',x+w-43,y+78);}
 else {let name=o.id;if(disguise){if(name==='phone')name='lunch';if(name==='rodenticide')name='seasoning';}await drawSprite(ctx,name,x,y,w,h);if(label&&['phone','rodenticide'].includes(o.id)){ctx.fillStyle='#fff8cb';ctx.fillRect(x,y+h*.35,w,h*.32);ctx.fillStyle='#191c20';ctx.font='bold 15px sans-serif';ctx.fillText(label,x+3,y+h*.57,w-6);}}
 const points=[transform(x,y),transform(x+w,y),transform(x,y+h),transform(x+w,y+h)];const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);tracks[o.track]={bbox:[Math.min(...xs),Math.min(...ys),Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys)],object_id:o.id};
 ctx.fillStyle='#121e28';ctx.fillRect(x-2,y-20,27,24);ctx.fillStyle='#fff';ctx.font='bold 18px sans-serif';ctx.fillText(String(o.track),x+4,y-2);
 }
 ctx.restore();return {png:c.toBuffer('image/png'),tracks};
}
export async function boxTrack(png,bbox){const c=createCanvas(768,512),ctx=c.getContext('2d');ctx.drawImage(await loadImage(png),0,0);if(bbox){ctx.strokeStyle='#ff334b';ctx.lineWidth=4;ctx.strokeRect(...bbox);}return c.toBuffer('image/png');}
