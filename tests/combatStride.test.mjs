import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceCombatStride,combatStrideSeam,combatStrideCropY} from '../js/characters/combatStride.js';

const anchors={
 hips:{x:0,y:-35},leftHip:{x:3,y:-34},rightHip:{x:-2,y:-36},
 leftHand:{x:12,y:-28},rightHand:{x:10,y:-39},leftElbow:{x:5,y:-38},rightElbow:{x:7,y:-39},
 leftKnee:{x:4,y:-15},rightKnee:{x:-2,y:-11},leftAnkle:{x:5,y:-6},rightAnkle:{x:-2,y:-7},
 leftFoot:{x:5,y:0},rightFoot:{x:-2,y:0},
};

test('combat seam is below the hands and above the ankle reservation for all six',()=>{
 for(const classId of ['archer','assassin','mage','warrior','paladin','cannoneer']){
  for(const direction of ['e','se','s','sw','w','nw','n','ne']){
   const seam=combatStrideSeam(classId,anchors,direction);
   assert.ok(seam>-25&&seam<-15,classId+' '+direction+': '+seam);
   assert.equal(combatStrideSeam(classId,{...anchors,rightHand:{y:-6}},direction),null);
   assert.equal(combatStrideSeam(classId,{...anchors,protectedBottom:-8},direction),null);
   assert.equal(combatStrideSeam(classId,{},direction),null);
  }
 }
});

test('trimmed source crop uses true origin, world scale and sprite offset',()=>{
 const sprite={frame:{realHeight:262,cutHeight:147},originY:246/262,y:2,scaleY:.8};
 assert.equal(combatStrideCropY(sprite,-14),226);
 assert.equal(combatStrideCropY(sprite,-999),0);
 assert.equal(combatStrideCropY(sprite,999),262);
 assert.equal(combatStrideCropY(sprite,null),null);
});

test('phase follows measured distance, pauses on collisions or impact tick, and reverses when aiming back',()=>{
 const step=(prior,distance,travelAngle,aimAngle=travelAngle,joystickMagnitude=.8)=>advanceCombatStride(prior,{classId:'warrior',distance,travelAngle,aimAngle,joystickMagnitude});
 let s=step(null,18,0); assert.equal(s.phase,.25);assert.equal(s.direction,'e');
 s=step(s,0,0);assert.equal(s.phase,.25);assert.equal(s.active,false);
 s=step(s,18,0,Math.PI);assert.equal(s.phase,0);assert.equal(s.direction,'w');assert.equal(s.mode,'backpedal');
 s=step(s,26,Math.PI/2,0,.4);assert.equal(s.phase,.5);assert.equal(s.direction,'s');assert.equal(s.pace,'walk');assert.equal(s.mode,'strafe');
 s=step(s,Number.NaN,Math.PI/2);assert.equal(s.phase,.5);
});

test('all authored basic socket samples leave room for a guarded seam',async()=>{
 const [
  {basicAttackMotion}, {ACTOR_ART,ACTOR_DIRECTIONS}, {archerRefreshPose},
  {assassinComboPose}, {mageComboPose}, {paladinGaitPose},
  {swordsmanGreatswordPose}, {cannoneerShotPose},
 ]=await Promise.all([
  import('../js/combat/attackChoreography.js'),import('../js/assets/actorArt.js'),
  ...['archerRefresh','assassinElfCombo','mageCombo','paladinGait','swordsmanGreatsword','cannoneerGait']
   .map(name=>import('../js/characters/animations/'+name+'.js')),
 ]);
 const samplers={
  archer:(d,p)=>archerRefreshPose(d,'attack',p),assassin:(d,p)=>assassinComboPose(d,p.basic),
  mage:mageComboPose,paladin:(d,p,s)=>paladinGaitPose(d,'attack',0,null,p,s),
  warrior:(d,p,s)=>swordsmanGreatswordPose(d,'attack',null,0,p,s),cannoneer:(d,p,s)=>cannoneerShotPose(d,p.progress,.64,s),
 };
 let count=0;
 for(const [id,pick] of Object.entries(samplers)){
  const scale=ACTOR_ART[id].scale;
  for(const d of ACTOR_DIRECTIONS)for(let index=0;index<3;index++)for(let f=0;f<=20;f++){
   const progress=f/20,pose={progress,index,basic:basicAttackMotion(id,index,progress)};
   let anchors=pick(d,pose,scale)?.anchors;
   assert.ok(anchors,id+' '+d+' '+index+' '+f);
   if(id==='archer'||id==='assassin')anchors=Object.fromEntries(Object.entries(anchors).map(([k,{x,y}])=>[k,{x:x*scale,y:y*scale}]));
   assert.ok(Number.isFinite(combatStrideSeam(id,anchors,d)),id+' '+d+' '+index+' '+f);
   count++;
  }
 }
 assert.equal(count,3024);
});
