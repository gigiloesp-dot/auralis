import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const src=resolve(process.argv[2]??'.');
const {makePeerMotionWriter,makePeerMotionDecoder,decodePeerMotion,peerMotionAck}=await import(pathToFileURL(resolve(src,'game/js/peerMotionWire.js')));
const {encodePeerAppearance,decodePeerAppearance}=await import(pathToFileURL(resolve(src,'game/js/peerAppearanceWire.js')));
const rounded=x=>Math.round(x*10)/10;
const histories=new Map(),seqs=new Map();
const state=makePeerMotionDecoder(), appServer={serial:0,peers:new Map()},appClient={seq:0,peers:new Map()};
let writer=null,t=1700000000000,self='observer-a',checks=0,frames=0,drops=0,resets=0,legacyB=0,newB=0;
function record(id,at=t){
 const rows=histories.get(id)??[];
 const seq=(seqs.get(id)??0)+1,x=Math.sin(seq)*9342,y=Math.cos(seq)*7463;
 seqs.set(id,seq);
 const last=rows.at(-1),s={id:seq,at:last?Math.max(at,last.at+1):at,x,y,qx:rounded(x),qy:rounded(y)};
 rows.push(s);if(rows.length>4)rows.shift();histories.set(id,rows);
}
function legacy(id){
 const full=histories.get(id)??[],last=full.at(-1);
 return full.filter(s=>t-s.at<=620||s===last).map(s=>[s.id,Math.max(0,Math.min(9000,t-s.at)),rounded(s.x),rounded(s.y)]);
}
function generate(ids, ack=peerMotionAck(state)){
 const players=ids.map(id=>({id,name:'name-'+id,classId:'warrior',equipment:{}}));
 const out=makePeerMotionWriter(writer,self,ack,t);
 players.forEach((p,i)=>out.add(i,p.id,histories.get(p.id)??[]));
 const frame=out.finish();writer=frame.state;
 if(frame.packet[0]===0)resets++;
 return encodePeerAppearance(appServer,{self,players,peerMotion:frame.packet},appClient.seq);
}
function accept(frame){
 const posed=decodePeerMotion(state,frame,frame.players);
 assert.ok(posed);
 const decoded=decodePeerAppearance(appClient,{...frame,players:posed});
 assert.ok(decoded);
 assert.deepEqual([...state.peers.keys()],frame.players.map(p=>p.id));
 for(const p of decoded){assert.deepEqual(p.motion,legacy(p.id));assert.equal(p.name,'name-'+p.id);checks++;}
 const old=encodePeerAppearance({serial:appClient.seq-1,peers:appServer.peers},{self,players:decoded},appClient.seq-1);
 legacyB+=Buffer.byteLength(JSON.stringify(old));
 newB+=Buffer.byteLength(JSON.stringify(frame));
}
for(let i=0;i<320;i++){
 t+=i%17===0?-38:i%31===0?10000:117;
 for(const id of ['A','B','C','D']){
  if((i+id.charCodeAt(0))%5!==0)record(id);
  if(i%19===0&&id==='A')for(let j=0;j<7;j++)record(id);
 }
 let ids=i%9===1?['A','B']:['C','A','B','D'];
 if(i%17===0)ids=ids.reverse();
 // 'empty' is a legitimate visible actor without a history, not a sidecar-only ID.
 if(i%23===0)ids.push('empty');
 const ack=i%29===0?['other-observer',writer?.seq??1]:peerMotionAck(state);
 const frame=generate(ids,ack);
 if(i%11===5){drops++;continue;}
 accept(frame);frames++;
 const oldAck=peerMotionAck(state);
 assert.equal(decodePeerMotion(state,frame,frame.players),null);
 assert.deepEqual(peerMotionAck(state),oldAck);
}
const pending=generate(['A','B']);
const malformed=structuredClone(pending);
malformed.peerMotion[3].push([9,1,[]]);
assert.equal(decodePeerMotion(state,malformed,malformed.players),null);
assert.equal(peerMotionAck(state),undefined);
accept(generate(['B','A']));
const oldAck=peerMotionAck(state);
self='observer-b';writer=null;
appServer.serial=0;appServer.peers.clear();appClient.seq=0;appClient.peers.clear();
const fresh=generate(['B','C'],[oldAck[0],1]);assert.equal(fresh.peerMotion[0],0);accept(fresh);
const fresh2=generate(['B','C'],[oldAck[0],1]);assert.equal(fresh2.peerMotion[0],0);accept(fresh2);
const legacyRows=[{id:'p',motion:[[1,0,3,4]]}];
assert.strictEqual(decodePeerMotion(state,{self:'observer-b'},legacyRows),legacyRows);
assert.equal(peerMotionAck(state),undefined);
assert.equal(decodePeerMotion(state,{self:'s',peerMotion:[0,1,t,[[0,0,[[9,0,3,4]]]]]},[{id:'p'}]),null);
assert.equal(decodePeerMotion(state,{self:'s',peerMotion:[0,1,t,[[0,1,[[9,9,3,4],[10,0,3,4]]]]]},[{id:'p'}]),null);
assert.ok(checks>1000&&drops>20&&resets>20);
console.log(JSON.stringify({frames,checks,drops,resets,legacyB,newB,scope:'deterministic codec + appearance, excludes world payload'}));
