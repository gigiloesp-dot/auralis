import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {heroJoystickScale,heroScreenPaceFactor,ARCHER_SIDE_PACE_FACTOR} from '../js/input/heroJoystickScale.js';
import {APPROVED_ARCHER_RUN_KEY,APPROVED_ARCHER_RUN_URL,APPROVED_ARCHER_STEP,advanceApprovedArcherRun,approvedArcherRunPose} from '../js/characters/animations/approvedArcherRun.js';

test('analog Archer pace ramps continuously and retains the previous full speed',()=>{
 assert.equal(heroJoystickScale('archer',.08,0),0);
 assert.ok(heroJoystickScale('archer',.081,0)<.01);
 assert.ok(heroJoystickScale('archer',.33,0)<heroJoystickScale('archer',.55,0));
 assert.ok(heroJoystickScale('archer',.55,0)<heroJoystickScale('archer',.85,0));
 assert.equal(heroJoystickScale('archer',1,0),1);
 assert.ok(Math.abs(heroJoystickScale('archer',Math.SQRT1_2,Math.SQRT1_2)-1)<1e-10);
 for(const id of ['warrior','mage','paladin','assassin','cannoneer'])assert.equal(heroJoystickScale(id,.33,0),1);
});
test('all eight exact approved side cells are ground-pinned for both facings',()=>{
 const scale=80/184;
 assert.equal(readFileSync(APPROVED_ARCHER_RUN_URL).toString('ascii',8,12),'WEBP');
 assert.equal(approvedArcherRunPose('se',.3,scale),null);
 for(const [dir,angle,sign] of [['e',0,1],['w',Math.PI,-1]]){
  const frames=new Set();
  for(let foot=0;foot<2;foot++){
   const first=foot/2;
   let before;
   for(let dist=0;dist<APPROVED_ARCHER_STEP;dist+=.3){
    const pose=approvedArcherRunPose(dir,advanceApprovedArcherRun(first,dist,angle),scale);
    frames.add(pose.frame);assert.equal(pose.key,APPROVED_ARCHER_RUN_KEY);assert.equal(pose.flipX,sign<0);
    assert.ok(Math.abs(pose.originX)<9);
    const footX=sign*dist+pose.toes[0].x*scale;
    if(before!==undefined)assert.ok(Math.abs(footX-before)<1e-6);
    before=footX;
   }
  }
  assert.equal(frames.size,8);
 }
});

test('Archer sideways movement matches diagonal screen pace and blends smoothly toward diagonals',()=>{
 assert.ok(Math.abs(heroScreenPaceFactor('archer',1,0)-Math.sqrt(.4))<1e-12);
 assert.equal(heroScreenPaceFactor('archer',-.4,0),ARCHER_SIDE_PACE_FACTOR);
 assert.equal(heroScreenPaceFactor('archer',0,1),1);
 for(const d of [-1,1])for(const a of [-1,1])assert.equal(heroScreenPaceFactor('archer',d,a),1);
 assert.ok(heroScreenPaceFactor('archer',1,.15)>ARCHER_SIDE_PACE_FACTOR);
 assert.ok(heroScreenPaceFactor('archer',1,.4)>.99);
 assert.ok(Math.abs(heroScreenPaceFactor('archer',1,Math.tan(Math.PI/8)-1e-6)-1)<1e-9);
 for(const id of ['warrior','mage','paladin','assassin','cannoneer'])assert.equal(heroScreenPaceFactor(id,1,0),1);
});
