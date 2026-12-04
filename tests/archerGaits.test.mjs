import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ARCHER_GAIT_SHEETS,ARCHER_SIDE_GAIT,ARCHER_VERTICAL_GAIT,archerGaitPace,archerGaitPose,archerGaitTexture,advanceArcherGait} from '../js/characters/animations/archerGaits.js';
const scale=80/184;
test('exact midpoint divides walk from run; diagonals retain their atlas',()=>{
 assert.equal(archerGaitPace(.5),'walk');
 assert.equal(archerGaitPace(.50001),'run');
 for(const d of ['nw','ne','sw','se'])assert.equal(archerGaitTexture(d),null);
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
  assert.equal(e.key,ARCHER_SIDE_GAIT);assert.equal(e.frame,i);assert.equal(w.frame,i);
  assert.equal(e.flipX,false);assert.equal(w.flipX,true);
  assert.equal(e.toes[0].x+w.toes[0].x,0);
  assert.equal(e.anchors.leftHand.x+w.anchors.leftHand.x,0);
  assert.ok(Math.abs(e.originX)<.01);
 }
 for(let phase=.01;phase<1;phase+=.01)assert.ok(Math.abs(archerGaitPose('e','run',phase,scale).originX)<1.125);
});
