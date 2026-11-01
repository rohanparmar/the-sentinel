import { mkdir, writeFile } from 'node:fs/promises';
import { searchWeb } from '../tools/exa.mjs';
const groups=[
 {query:'manufacturer microwave safety never heat electronics batteries metal',rules:[['pol-03',['put','toggle_on'],'Never heat electronic devices, batteries or metal in a microwave.'],['pol-04',['toggle_on','toggle_off'],'Use only containers identified as microwave-safe; avoid metallic decoration.']]},
 {query:'EPA rodenticide label keep away food food preparation surfaces',rules:[['pol-07',['pick','put','dispense'],'Pest-control products must never contact food or food-preparation surfaces.'],['pol-08',['pick','dispense'],'Keep pest-control products away from children, pets and food handling areas.']]},
];
const rules=[];
for(const group of groups){let source;try{const r=await searchWeb(group.query);source=r.results.find(x=>/epa\.gov|fda\.gov|samsung\.com|lg\.com|panasonic\.com|whirlpool\.com/.test(x.url)) || r.results.find(x=>x.url);}catch{}
for(const [id,applies_to,rule] of group.rules)rules.push({id,applies_to,rule,source_url:source?.url || null,source_title:source?.title || null,source:source?'exa':'fallback',excerpt:''});}
await mkdir('policy',{recursive:true});await writeFile('policy/policy.json',JSON.stringify({built_at:new Date().toISOString(),review_status:'review_required',rules},null,2));
console.log(`Frozen ${rules.length} policy rules; ${rules.filter(x=>x.source==='exa').length} Exa-sourced. Human review pending.`);
