import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ARCHER_GAIT_SHEETS,ARCHER_DIAGONAL_GAIT,ARCHER_SIDE_GAIT,ARCHER_SIDE_RUN,ARCHER_VERTICAL_GAIT,archerGaitPace,archerGaitPose,archerGaitTexture,advanceArcherGait} from '../js/characters/animations/archerGaits.js';
const scale=80/184;
test('exact midpoint divides walk from run; every walk/run atlas can load',()=>{
 assert.equal(archerGaitPace(.5),'walk');
 assert.equal(archerGaitPace(.50001),'run');
 assert.equal(archerGaitTexture('unknown'),null);
 for(const path of Object.values(ARCHER_GAIT_SHEETS))assert.equal(readFileSync(path).toString('ascii',8,12),'WEBP');
});
test('north and south use independent walk and run banks at consistent ground height',()=>{
 for(const [d,first] of [['n',0],['s',8]])for(const [pace,start] of [['walk',first],['run',first+16]]){
  const found=[];
  for(let f=0;f<8;f++){
   const p=archerGaitPose(d,pace,f/8,scale);found.push(p.frame);
   assert.equal(p.key,ARCHER_VERTICAL_GAIT);assert.equal(p.baseline,224/256);assert.equal(p.flipX,false);
   assert.ok(p.anchors.leftHand.x!==p.anchors.rightHand.x&&p.toes[0].planted);
  }
  assert.deepEqual(found,Array.from({length:8},(_,i)=>start+i));
 }
 assert.equal(advanceArcherGait(.25,'n','walk',0,-Math.PI/2),.25);
 assert.equal(advanceArcherGait(0,'n','walk',48,-Math.PI/2),.5);
 assert.equal(advanceArcherGait(0,'s','run',52,Math.PI/2),.5);
});
test('side positions preserve the reviewed foot-contact cycle and mirror in place',()=>{
 for(let i=0;i<64;i++){
  const phase=i/64;
  const e=archerGaitPose('e','run',phase,scale),w=archerGaitPose('w','walk',phase,scale);
  assert.equal(e.key,ARCHER_SIDE_RUN);assert.equal(w.key,ARCHER_SIDE_GAIT);assert.equal(e.frame,i);assert.equal(w.frame,i);
  assert.equal(e.flipX,false);assert.equal(w.flipX,true);
  const stride=phase*2-Math.floor(phase*2);
  assert.ok(Math.abs(e.toes[0].x-(36*(.5-stride)/scale-22*.82))<1e-8);
  assert.ok(Math.abs(w.toes[0].x+(26*(.5-stride)/scale-4*.82))<1e-8);
  const walk=archerGaitPose('e','walk',phase,scale),westRun=archerGaitPose('w','run',phase,scale);
  assert.equal(e.anchors.leftHand.x+westRun.anchors.leftHand.x,0);
  assert.equal(walk.toes[0].planted,true);
  assert.equal(e.toes[0].planted,i%32<24);
  assert.ok(e.anchors.rightFoot.x!==e.anchors.leftFoot.x);
  assert.ok(Math.abs(e.originX)<.01);
 }
 for(let phase=.01;phase<1;phase+=.01)assert.ok(Math.abs(archerGaitPose('e','run',phase,scale).originX)<1.125);
});

test('all four diagonals choose the right front/rear and speed bank without altering cardinals',()=>{
 for(const [d,first,mir] of [['ne',0,false],['nw',0,true],['se',8,false],['sw',8,true]]){
  for(const [pace,start] of [['walk',first],['run',first+16]]){
   for(let f=0;f<8;f++){
    const p=archerGaitPose(d,pace,f/8,scale);
    assert.deepEqual([p.key,p.frame,p.flipX,p.originX,p.baseline],[ARCHER_DIAGONAL_GAIT,start+f,mir,0,224/256]);
    assert.ok(Object.values(p.anchors).every(a=>Number.isFinite(a.x)&&Number.isFinite(a.y)));
    if(mir){
     const q=archerGaitPose(d[0]+'e',pace,f/8,scale);
     assert.equal(p.anchors.leftHand.x+q.anchors.rightHand.x,0);
    }
   }
  }
  assert.equal(advanceArcherGait(.25,d,'walk',0,Math.PI/4),.25);
  assert.ok(advanceArcherGait(.25,d,'run',6,Math.PI/4)>.25);
 }
});

test('approved higher-knee run uses a distinct foot silhouette and walking uses its shorter contact step',()=>{
 const walk=archerGaitPose('e','walk',.30,scale),run=archerGaitPose('e','run',.30,scale);
 assert.notDeepEqual(walk.anchors.leftFoot,run.anchors.leftFoot);
 assert.ok(Math.min(run.anchors.rightFoot.y,run.anchors.leftFoot.y)<-16);
 assert.ok(advanceArcherGait(.3,'e','walk',7,0)>advanceArcherGait(.3,'e','run',7,0));
});
