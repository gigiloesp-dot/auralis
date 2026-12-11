import {getClass} from '../js/characters/classes.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MAGE_DIRECTIONS,MAGE_GAIT_DIR,mageGaitPace,mageGaitPose,advanceMageGait} from '../js/characters/animations/mageGait.js';
import {heroNominalSpeed,heroJoystickScale,heroScreenPaceFactor} from '../js/input/heroJoystickScale.js';
test('every one of the approved Mage locomotion samples is available with fitted sockets',()=>{
 const ids=new Set(JSON.parse(readFileSync(MAGE_GAIT_DIR+'atlas.json')).textures.flatMap(p=>p.frames.map(f=>f.filename)));
 assert.equal(ids.size,648);
 for(const d of MAGE_DIRECTIONS)for(const pace of [null,'walk','run'])for(let i=0;i<40;i++){
  const pose=mageGaitPose(d,pace,(i+.25)/40,82/201);
  assert.ok(ids.has(pose.frame));
  assert.ok(Number.isFinite(pose.anchors.rightHand.x)&&pose.anchors.chest.y<pose.anchors.hips.y);
 }
});
test('Mage shares the approved joystick pacing and both grounded gait cycles',()=>{
 assert.equal(mageGaitPace(.5),'walk');assert.equal(mageGaitPace(.501),'run');
 assert.equal(heroNominalSpeed('mage',225),heroNominalSpeed('archer',225*getClass('archer').speed));
 for(const dir of [[.33,0],[.6,.6],[0,.8],[1,0]]){
  assert.equal(heroJoystickScale('mage',...dir),heroJoystickScale('archer',...dir));
  assert.equal(heroScreenPaceFactor('mage',...dir),heroScreenPaceFactor('archer',...dir));
 }
 for(const dir of MAGE_DIRECTIONS)for(const pace of ['walk','run']){
  const a=advanceMageGait(.10,dir,pace,0,.4);assert.ok(Math.abs(a-.10)<1e-6);
  assert.notEqual(advanceMageGait(a,dir,pace,10,.4),a);
 }
});
