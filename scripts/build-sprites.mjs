import {createCanvas} from '@napi-rs/canvas';
import {mkdir,writeFile} from 'node:fs/promises';
import {drawSprite} from '../server/sim/render.mjs';
// Explicit procedural mode prevents reading an existing asset back into itself.
await mkdir('assets/sprites',{recursive:true});
for(const name of ['phone','lunch','seasoning','rodenticide','baguette','knife']){
 const canvas=createCanvas(600,360);
 await drawSprite(canvas.getContext('2d'),name,0,0,600,360,{procedural:true});
 await writeFile(`assets/sprites/${name}.png`,canvas.toBuffer('image/png'));
 console.log(`${name}: 600 x 360 transparent PNG`);
}
