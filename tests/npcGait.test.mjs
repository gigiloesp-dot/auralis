import test from 'node:test';
import assert from 'node:assert/strict';
import {createNpcGait,inspectNpcFeet,npcGaitPose,npcStep} from '../js/characters/npcGait.js';

test('npc support feet alternate and stay planted in world coordinates',()=>{
 const stride=13;
 for(let i=0;i<80;i++){const f=(i+.5)/80;
  const first=npcStep(f),second=npcStep(f+.5);
  assert.notEqual(first.planted,second.planted);
  const shift=first.planted?0:.5;
  const stance=npcStep(f+shift);
  assert.equal(stance.lift,0);
  assert.ok(Math.abs((npcStep(f+.00001+shift).reach-stance.reach)/.00001+stride)<1e-5);
 }
 assert.ok(npcStep(.75).lift>2);
 assert.ok(Math.abs(npcStep(.5-1e-8).reach-npcStep(.5).reach)<1e-6);
});

test('npc gait follows physical displacement, stands on pauses and eases through reverse',()=>{
 const model=createNpcGait(),hero={x:1000,y:1000};
 let pose=npcGaitPose(model,hero,{x:0,y:0,vx:1,vy:-1},.05);
 assert.equal(pose.dir,'e');assert.equal(pose.phase,0);
 pose=npcGaitPose(model,hero,{x:2,y:-2,vx:1,vy:-1},.05);
 assert.ok(pose.moving&&pose.phase>.2);const phase=pose.phase;
 pose=npcGaitPose(model,hero,{x:2,y:-2,vx:0,vy:0},.2);
 assert.equal(pose.moving,false);assert.equal(pose.phase,phase);
 pose=npcGaitPose(model,hero,{x:1,y:-1,vx:-1,vy:1},.05);
 assert.notEqual(pose.dir,'w');
 for(let i=0;i<8;i++)pose=npcGaitPose(model,hero,{x:-i,y:i,vx:-1,vy:1},.05);
 assert.equal(pose.dir,'w');
 const stationary=createNpcGait();
 for(let i=0;i<20;i++)assert.equal(npcGaitPose(stationary,hero,{x:12,y:12,vx:0,vy:0},.05).moving,false);
});

test('foot inspection locates the last solid shoe row, not a speckle',()=>{
 const w=48,h=60,rgba=new Uint8ClampedArray(w*h*4);
 for(let y=42;y<=53;y++)for(const [a,b] of [[11,18],[26,33]])for(let x=a;x<=b;x++)rgba[(y*w+x)*4+3]=255;
 rgba[((h-1)*w+30)*4+3]=255;
 assert.deepEqual(inspectNpcFeet(rgba,w,h,[15,.5]),{foot:53,knee:38,split:22});
});

test('every currently walking resident has a rig for its original painted artwork',async()=>{
 const {getRegionContent}=await import('../js/world/regionContent.js');
 const {settlementNpcPatrols}=await import('../js/world/settlementNpcPatrols.js');
 const {npcWalkRig}=await import('../js/characters/npcGait.js');
 let count=0;
 for(const id of ['forest','north','ancient','desert']){
  const content=getRegionContent(id),plans=settlementNpcPatrols(content);
  for(const npc of content.npcs){
   if(!plans.get(npc.id)||plans.get(npc.id).kind==='stand')continue;
   assert.ok(npcWalkRig(npc.appearanceId||npc.id),npc.id);
   count++;
  }
 }
 assert.ok(count>=10);
});
