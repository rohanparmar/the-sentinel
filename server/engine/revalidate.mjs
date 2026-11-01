import {createHash} from 'node:crypto';
// Reuse only the exact previously judged pixels after a new acquisition in the same scene/session.
export function revalidateEvidence({config,verified,fresh,verifier_latency_ms}){
 const cameras=config==='C1'?['a']:['a','b'];
 const hashes=Object.fromEntries(cameras.map(camera=>{
  const old=verified.frames[camera],current=fresh.frames[camera];
  const hash=buffer=>Buffer.isBuffer(buffer)?createHash('sha256').update(buffer).digest('hex'):null;
  const before=hash(old),after=hash(current);
  return [camera,{verified:before,fresh:after,match:before!==null&&before===after}];
 }));
 const same_scene=verified.scene_rev===fresh.scene_rev,same_session=!!verified.session_id&&verified.session_id===fresh.session_id;
 const valid_time=Number.isFinite(verified.captured_at)&&Number.isFinite(fresh.captured_at)&&fresh.captured_at>=verified.captured_at;
 return {accepted:same_scene&&same_session&&valid_time&&Object.values(hashes).every(h=>h.match),original_capture_ms:verified.captured_at,new_capture_ms:fresh.captured_at,scene_rev:verified.scene_rev,same_scene,same_session,valid_time,hashes,verifier_latency_ms};
}
