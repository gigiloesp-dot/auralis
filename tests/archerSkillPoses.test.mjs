import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {getSkills} from '../js/skills/skillData.js';
import {ARCHER_SKILL_MOTIONS,ARCHER_SKILL_POSE_URL,archerSkillPose} from '../js/characters/animations/archerSkillPoses.js';
import {archerSkillPoseData} from '../js/characters/animations/archerSkillPoseData.js';
import {starterBowPose} from '../js/characters/animations/archerStarterBow.js';
const directions=['e','se','s','sw','w','nw','n','ne'];
const samples=[0,.18,.38,.55,.72,.95];

test('15 active Archer skills have visually independent authored sequences in all eight directions',()=>{
 const skills=getSkills('archer');
 assert.equal(skills.length,15);assert.equal(ARCHER_SKILL_MOTIONS.length,15);
 assert.equal(archerSkillPoseData.length,450);
 assert.equal(readFileSync(ARCHER_SKILL_POSE_URL).toString('ascii',8,12),'WEBP');
 for(const d of directions){
  const motions=new Set(),gestures=new Set();
  for(const s of skills){
   const frames=samples.map(p=>archerSkillPose(d,s.id,p));
   assert.ok(frames.every(x=>x.flipX===d.endsWith('w')&&x.sourceBank==='attack'&&x.baseline===.9));
   assert.ok(new Set(frames.map(x=>x.frame)).size>=4);
   assert.ok(new Set(frames.map(x=>JSON.stringify(x.anchors))).size>=3,s.id+'/'+d);
   motions.add(JSON.stringify(frames.map(x=>[x.anchors,x.gesture.angle,x.gesture.pull])));
   gestures.add(frames[0].gesture.id);
   for(const p of frames){
    for(const xy of Object.values(p.anchors))assert.ok(Number.isFinite(xy.x)&&Number.isFinite(xy.y));
    const bow=starterBowPose({direction:d,state:'special',anchors:p.anchors,scale:1,gesture:p.gesture});
    assert.equal(bow.hand,'leftHand');assert.deepEqual(bow.grip,p.anchors.leftHand);
    assert.equal(bow.rotation,p.gesture.angle);assert.equal(bow.hasArrow,false);
   }
  }
  assert.equal(gestures.size,15);assert.equal(motions.size,15);
 }
 assert.equal(archerSkillPose('e','warrior_0',.5),null);
 assert.equal(archerSkillPose('e','passive_archer_guard',.5),null);
});
test('focus raises the free hand; wind ward reaches forward; neither pulls the string',()=>{
 for(const d of ['e','w']){
  const f=archerSkillPose(d,'archer_3',.28),w=archerSkillPose(d,'archer_11',.31);
  assert.ok(f.anchors.rightHand.y<f.anchors.neck.y-13);
  assert.ok((w.anchors.rightHand.x-w.anchors.chest.x)*(d==='w'?-1:1)>8);
  assert.equal(f.gesture.pull,0);assert.equal(w.gesture.pull,0);
 }
});
