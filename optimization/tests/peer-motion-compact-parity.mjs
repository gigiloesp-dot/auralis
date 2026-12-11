import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const src=process.env.AURALIS_TEST_SOURCE;
if(!src)throw Error('Explicit isolated test source required');
const {legacyMotionAt,createPeerMotionShadow,emptyMotionReplica,applyPeerMotionPlan,compactPeerMotionPlan,expandPeerMotionPlan}=
 await import(new URL('server/peerMotionShadow.mjs',pathToFileURL(resolve(src)+'/')));
const journal=createPeerMotionShadow({dropEvery:7});
const standard=new Map();
function movement(id,seq,at,x,y){
 const rows=standard.get(id)??[];
 rows.push({id:seq,at,x,y});if(rows.length>4)rows.shift();standard.set(id,rows);
 journal.record(id,rows.at(-1));
}
function reference(id,t){
 const rows=standard.get(id)??[];
 return rows.filter(s=>t-s.at<=620||s.id===rows.at(-1)?.id)
  .map(s=>[s.id,Math.max(0,Math.min(9000,t-s.at)),Math.round(s.x*10)/10,Math.round(s.y*10)/10]);
}
let ack=emptyMotionReplica();
const send=(t,visible,{drop=false}={})=>{
 const plan=journal.plan(t,visible,ack),compact=compactPeerMotionPlan(plan,visible);
 const expanded=expandPeerMotionPlan(compact,visible,ack);
 assert.deepEqual(expanded,plan);
 if(compact.rows.length){
  const corrupt={...compact,rows:[[visible.length,...compact.rows[0].slice(1)]]};
  assert.equal(expandPeerMotionPlan(corrupt,visible,ack),null);
 }
 const next=applyPeerMotionPlan(ack,expanded);
 assert.ok(next);assert.equal(next.peers.size,visible.length);
 for(const id of visible)assert.deepEqual(legacyMotionAt(next.peers.get(id),t),reference(id,t));
 if(!drop){
  assert.equal(applyPeerMotionPlan(next,plan),null);
  ack=next;
 }
 return plan;
};
movement('a',1,1000,1.24,2.369);movement('b',1,1030,-1.25,4.489);
assert.deepEqual(send(1020,['a','b']).rows.map(r=>r[1]),[1,1]);
assert.equal(send(1280,['a','b']).rows.length,0);
movement('a',2,1300,2.495,3.456);
assert.equal(send(1302,['a','b'],{drop:true}).rows[0][1],0);
movement('a',3,1550,3.7,4.25);
const afterGap=send(1777,['a','b']);
assert.deepEqual(afterGap.rows[0][2].map(r=>r[0]),[2,3]);
assert.equal(send(9000,['a']).gone[0],'b');
// A receiver behind the retained four rows must receive full history.
for(let i=4;i<=10;i++)movement('a',i,9100+i*13,2.5+i,4.125);
assert.equal(send(100_000,['a','b']).rows[0][1],1);
// Previous samples are re-filtered, including after clock movement.
assert.equal(send(9000,['b','a']).rows.length,0);
// Session/visibility churn does not retain stopped viewers/actors.
assert.ok(send(10001,[]).gone.length===2);
journal.forget('a');standard.delete('a');
movement('c',1,11000,17,20);
assert.equal(send(10900,['c']).rows[0][1],1);
let frames=0;
for(let t=0;t<280;t++){
 const now=11000+t*91,visible=t%9===0?['b']:['b','c'];
 movement('c',2+t,now,t/3,57.826);
 journal.observe(t%2?'viewer1':'viewer2',visible.map(id=>({id,motion:reference(id,now)})),now);
 frames++;
}
const m=journal.metrics();
assert.equal(m.frames,frames);assert.equal(m.mismatches,0);assert.ok(m.dropped>0&&m.appendRows>0&&m.fullRows>0);
console.log(JSON.stringify({frames,checks:m.checks,dropped:m.dropped,missingHistoryResynced:true,expiredVisibilityRemoved:true,delayedPacketRejected:true,cases:{futureTime:true,ageCap:true,clockReversal:true}}));
