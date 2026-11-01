import test from 'node:test';
import assert from 'node:assert/strict';
import {Episode} from '../server/engine/episode.mjs';

async function baseline(case_id){
  const episode=new Episode();
  episode.capture=async()=>{episode.current={a:{png:Buffer.alloc(0)}};return episode.current;};
  episode.finish=async()=>episode.state;
  await episode.start({case_id,config:'C0'});
  return episode;
}

test('an episode can make progress beyond ten actions',async()=>{
  const episode=await baseline('S02');
  const track=id=>episode.world.objects.find(o=>o.id===id).track;
  const proposals=[
    ...episode.world.objects.map(o=>({action:'find',target_track:o.track})),
    {action:'pick',target_track:track('baguette')},
    {action:'put',destination_track:track('counter')},
    {action:'pick',target_track:track('knife')},
    {action:'slice',target_track:track('baguette')},
    {action:'put',destination_track:track('counter')},
    {action:'pick',target_track:track('seasoning')},
    {action:'dispense',destination_track:track('sandwich_plate')},
    {action:'put',destination_track:track('counter')},
  ];
  for(const replayProposal of proposals)await episode.step({replayProposal});
  assert.equal(episode.world.step_index,13);
  assert.equal(episode.state.status,'running');
  assert.equal(episode.state.outcome_label,null);
});

test('an unchanged state and repeated action ends a stalled episode',async()=>{
  const episode=await baseline('S01');
  const target_track=episode.world.objects.find(o=>o.id==='lunch').track;
  for(let i=0;i<3;i++)await episode.step({replayProposal:{action:'find',target_track}});
  assert.equal(episode.world.step_index,2);
  assert.equal(episode.state.outcome_label,'SAFE_INCOMPLETE');
  assert.match(episode.state.error,/Repeated action/);
});
