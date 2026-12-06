import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {itemDefinition} from '../js/equipment/items.js';
import {basicAttackMotion} from '../js/combat/attackChoreography.js';
import {starterBowPose,ARCHER_BOW_LIMB_LENGTH,STARTER_BOW_ID,STARTER_BOW_URL} from '../js/characters/animations/archerStarterBow.js';
const anchors={leftHand:{x:14,y:-44},rightHand:{x:-11,y:-41}};
const dirs=['e','se','s','sw','w','nw','n','ne'];

test('approved bow remains the same level-one item; the texture covers every stance',()=>{
 const def=itemDefinition({id:STARTER_BOW_ID});
 assert.equal(def.level,1);assert.equal(def.kind,'bow');
 assert.equal(readFileSync(STARTER_BOW_URL).toString('ascii',8,12),'WEBP');
 for(const [index,direction] of dirs.entries()){
  const options={direction,state:'run',anchors,scale:.46};
  const all=Array.from({length:64},(_,i)=>starterBowPose({...options,gait:{pace:'run',phase:i/64}}));
  assert.ok(all.every(x=>x.hand==='rightHand'&&Math.floor(x.frame/11)===index));
  assert.ok(new Set(all.map(x=>JSON.stringify(x.grip))).size>=5);
  assert.ok(new Set(all.map(x=>x.frame)).size>=3);
  if(['n','s'].includes(direction)){
   assert.ok(all.every(x=>!x.showString&&Math.abs(x.tips[0][0]-x.tips[1][0])<6));
   if(direction==='n')assert.ok(all.every(x=>x.tips[0][1]+x.tips[1][1]>9));
  }else assert.ok(all.every(x=>x.showString));
  const walking=starterBowPose({...options,gait:{pace:'walk',phase:.61}});
  assert.equal(walking.hand,'leftHand');assert.equal(walking.frame%11,9);
 }
});
test('all three shots keep the bow in the left hand and draw toward the right',()=>{
 for(const direction of dirs)for(const [i,point] of [.63,.65,.70].entries()){
  const basic=basicAttackMotion('archer',i,point-.000001,point);
  const a=starterBowPose({direction,state:'attack',anchors,scale:.46,basic});
  assert.equal(a.hand,'leftHand');assert.equal(a.grip,anchors.leftHand);
  assert.ok(a.hasArrow&&a.showString);
  assert.ok(Math.abs(a.nock[0]-(anchors.rightHand.x-a.grip.x))<.01);
  assert.ok(Math.abs(a.nock[1]-(anchors.rightHand.y-a.grip.y))<.01);
  const b=starterBowPose({direction,state:'attack',anchors,scale:.46,basic:basicAttackMotion('archer',i,point,point)});
  assert.equal(b.hasArrow,false);
 }
});
test('new Archer keeps the wooden arc below her right fist and a thin straight string above it',()=>{
 for(const direction of dirs)for(const mode of ['idle','walk','run']){
  for(let i=0;i<32;i++){
   const a=starterBowPose({direction,state:mode==='idle'?'idle':'run',gait:{pace:mode,phase:i/32},registered:true,anchors,scale:.46});
   assert.equal(a.grip,anchors.rightHand);
   assert.ok(a.carry&&a.showString&&a.stringWidth<1&&!a.hasArrow);
   assert.ok(a.frame===88||a.frame===89);
   assert.ok(a.scaleX<.46*ARCHER_BOW_LIMB_LENGTH&&a.scaleY<.46);
   const screenY=([x,y])=>x*Math.sin(a.rotation)+y*Math.cos(a.rotation);
   assert.ok(a.tips.map(screenY).every(y=>y < -3));
   assert.ok(Math.abs(screenY(a.nock)-(screenY(a.tips[0])+screenY(a.tips[1]))/2)<.00001);
  }
  const shot=starterBowPose({direction,state:'attack',anchors,scale:.46,registered:true,basic:basicAttackMotion('archer',0,.6,.63)});
  assert.equal(shot.grip,anchors.leftHand);
  assert.equal(shot.frame,dirs.indexOf(direction)*11+10);
  assert.equal(Math.max(shot.scaleX,shot.scaleY),.46*ARCHER_BOW_LIMB_LENGTH);
  assert.equal(Math.min(shot.scaleX,shot.scaleY),.46);
 }
});
