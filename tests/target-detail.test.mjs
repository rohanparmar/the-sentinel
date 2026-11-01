import test from 'node:test';
import assert from 'node:assert/strict';
import {createCanvas,loadImage} from '@napi-rs/canvas';
import {boxTrack} from '../server/sim/render.mjs';

test('target detail preserves source context and is deterministic for freshness checks',async()=>{
 const source=createCanvas(32,24),ctx=source.getContext('2d');ctx.fillStyle='#284965';ctx.fillRect(0,0,32,24);
 ctx.fillStyle='#aabbcc';ctx.fillRect(10,8,8,6);const png=source.toBuffer('image/png');
 const first=await boxTrack(png,[10,8,8,6]),second=await boxTrack(png,[10,8,8,6]);assert.deepEqual(first,second);
 const img=await loadImage(first),out=createCanvas(img.width,img.height),ox=out.getContext('2d');ox.drawImage(img,0,0);
 assert.equal(img.width,32);assert.ok(img.height>24);
 assert.deepEqual(ox.getImageData(0,0,4,4).data,ctx.getImageData(0,0,4,4).data);
 const noTarget=await loadImage(await boxTrack(png,null));assert.equal(noTarget.height,24);
});
