import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const src=resolve(process.argv[2]??'.');
process.env.PORT='0';process.env.HOST='127.0.0.1';
process.env.AURALIS_DATA_DIR='/tmp/auralis-http-load-Ab123/data';
process.env.AURALIS_PEER_MOTION_WIRE_TEST='1';
const {createPresence,sharedArea}=await import(pathToFileURL(resolve(src,'server/presence.mjs')));
const {decodePeerMotion,makePeerMotionDecoder,peerMotionAck}=await import(pathToFileURL(resolve(src,'game/js/peerMotionWire.js')));
const {REGIONS}=await import(pathToFileURL(resolve(src,'game/js/world/worldData.js')));
let now=1700000000000;
const invisible=new Set(),motion=makePeerMotionDecoder(),regions=Object.keys(REGIONS);
const world=createPresence({now:()=>now,isInvisible:a=>invisible.has(a.username)});
function make(name){
 const character={name,region:regions[0],classId:'warrior',hp:100,maxHp:100,level:2};
 const area=sharedArea(character),pt=area.entry??area.spawn;
 return {a:{username:name},character,cmd:{x:pt?.x??20,y:pt?.y??20,seq:1,visit:'123-abc',area:character.region,motionWire:1}};
}
const viewer=make('obs'),p=make('normal'),q=make('hidden'),r=make('other');
r.cmd.area=r.character.region=regions[1];
function enter(row,cmd={}){
 return world.input(row.a,1,row.character,{}, {...row.cmd,...cmd});
}
enter(viewer);
let actors=0,frames=0,drops=0,hidden=0,refresh=0;
for(let i=0;i<120;i++){
 now+=i%17===2?-13:149;
 if(i%9===1)invisible.add('hidden');
 else invisible.clear();
 for(const actor of [p,q,r]){
  if(i===41&&actor===q)actor.cmd.visit='456-red';
  actor.cmd.seq++;actor.cmd.x+=3;
  enter(actor);
 }
 const prior=peerMotionAck(motion);
 const full=enter(viewer);
 const wire=enter(viewer,{peerMotionWire:1,peerMotionAck:prior});
 assert.ok(wire.peerMotion);
 assert.deepEqual(Object.keys(wire).filter(k=>k!=='peerMotion'),Object.keys(full));
 assert.ok(!full.players.some(x=>x.name==='other'));
 if(invisible.size){assert.ok(!wire.players.some(x=>x.name==='hidden'));hidden++;}
 if(i%13===1){drops++;continue;}
 if(i%13===2){assert.equal(wire.peerMotion[0],0);refresh++;}
 assert.deepEqual(decodePeerMotion(motion,wire,wire.players),full.players);
 frames++;actors+=full.players.length;
 if(i===75){
  world.leave(viewer.a);viewer.cmd.visit='441-new';
  const after=enter(viewer,{peerMotionWire:1,peerMotionAck:prior});
  assert.equal(after.peerMotion[0],0);
  assert.notEqual(after.self,prior[0]);
  assert.deepEqual(decodePeerMotion(motion,after,after.players),enter(viewer).players);
 }
}
assert.ok(actors>180&&drops>=9&&hidden>=12&&refresh===drops);
console.log(JSON.stringify({frames,actors,drops,refresh,hidden,scope:'same authoritative presence entity list and legacy payload'}));
