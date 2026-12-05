import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {swordsmanPose,SWORDSMAN_DIRECTIONS} from '../js/characters/animations/swordsmanGait.js';
import {SWORDSMAN_SKILL_TEXTURE,SWORDSMAN_SKILL_DIR,SWORDSMAN_SKILL_SAMPLES,swordsmanSkillPose} from '../js/characters/animations/swordsmanSkillPoses.js';

test('all 1200 poses have visible body and both calibrated arm layers in the shared atlas',()=>{
 const {textures}=JSON.parse(fs.readFileSync(SWORDSMAN_SKILL_DIR+'atlas.json'));
 const atlas=new Map();
 for(const tex of textures){
  assert.ok(fs.statSync(SWORDSMAN_SKILL_DIR+tex.image).size>50000);
  for(const entry of tex.frames){
   assert.ok(!atlas.has(entry.filename));
   atlas.set(entry.filename,entry);
   assert.ok(entry.frame.x+entry.frame.w<=tex.size.w&&entry.frame.y+entry.frame.h<=tex.size.h);
  }
 }
 const visited=new Set();
 for(const d of SWORDSMAN_DIRECTIONS){
  const basic=swordsmanPose(d,'attack',null,.45,.4);
  for(let i=0;i<15;i++)for(let n=0;n<SWORDSMAN_SKILL_SAMPLES;n++){
   const h=swordsmanSkillPose(d,'warrior_'+i,n/(SWORDSMAN_SKILL_SAMPLES-1),.4);
   assert.equal(h.key,SWORDSMAN_SKILL_TEXTURE);
   assert.equal(h.bank,'attack');
   assert.ok(Number.isFinite(h.bladeAngle)&&Math.abs(h.bladeAngle)<=Math.PI);
   assert.ok(h.baseline>.9&&h.baseline<1);
   if(i!==2)assert.equal(h.direction,d);
   assert.deepEqual(Object.keys(h.anchors),Object.keys(basic.anchors));
   for(const a of Object.values(h.anchors))assert.ok(Number.isFinite(a.x)&&Number.isFinite(a.y)&&Math.abs(a.x)<100&&Math.abs(a.y)<=130);
   assert.ok(!visited.has(h.frame));visited.add(h.frame);
   for(const f of [h.frame,'right/'+h.frame,'left/'+h.frame]){
    const record=atlas.get(f);
    assert.ok(record,f+' registered');
    assert.ok(record.frame.w>1&&record.frame.h>1);
   }
  }
 }
 assert.equal(visited.size,1200);assert.equal(atlas.size,3600);
});

test('each action has a different sword or pose from the other fourteen',()=>{
 for(const d of SWORDSMAN_DIRECTIONS){
  const signatures=new Set();
  for(let i=0;i<15;i++){
   const poses=Array.from({length:10},(_,p)=>swordsmanSkillPose(d,'warrior_'+i,p/9,.4));
   const signature=JSON.stringify(poses.map(p=>[p.anchors.hips,p.anchors.rightHand,p.anchors.leftHand,p.bladeAngle]));
   assert.ok(!signatures.has(signature),'reused pose sequence: '+d+'/'+i);
   signatures.add(signature);
  }
 }
 const s=(id,p=.5)=>swordsmanSkillPose('s','warrior_'+id,p,1);
 assert.ok(s(3).anchors.leftHand.y<s(3).anchors.neck.y,'cry free fist raised');
 assert.ok(s(8).anchors.hips.y>s(12).anchors.hips.y+16,'earth split kneels lower than second wind');
 assert.equal(new Set(Array.from({length:8},(_,n)=>s(2,n/9).direction)).size,8);
 assert.equal(swordsmanSkillPose('s','warrior_15',.5,.4),null);
 assert.equal(swordsmanSkillPose('s','assassin_1',.5,.4),null);
});
