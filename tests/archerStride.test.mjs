import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceArcherStride,archerStrideStep,ARCHER_STRIDE_STEPS,ARCHER_STRIDE_DISTANCE,archerFootAt,archerContactPixels,archerGroundProjection,GROUND_CONTACT} from '../js/characters/animations/archerFootPlant.js';

test('one continuous twelve-step loop is indexed by actual travel, not time',()=>{
 assert.equal(ARCHER_STRIDE_STEPS,12);
 for(let i=0;i<12;i++){
  const phase=(i+.25)/12;
  assert.equal(archerStrideStep(phase),i);
  assert.ok(Math.abs(advanceArcherStride(phase,0)-phase)<1e-10);
  assert.equal(archerStrideStep(advanceArcherStride(phase,ARCHER_STRIDE_DISTANCE)),i);
 }
 assert.equal(advanceArcherStride(.25,-4),.25);
});
test('planted shoe stays on the same ground point while the body passes it in eight directions',()=>{
 for(let octant=0;octant<8;octant++){
  const angle=octant*Math.PI/4,scale=.435;
  for(let foot=0;foot<2;foot++){
   const first=foot?.5:0;
   let before;
   for(let p=first;p<first+GROUND_CONTACT-.0001;p+=.017){
    const toe=archerContactPixels(p,foot,angle,scale);
    assert.equal(toe.planted,true);assert.equal(toe.lift,0);
    const root=archerGroundProjection(angle,p*ARCHER_STRIDE_DISTANCE);
    const contact=[root.x+toe.x*scale,root.y+toe.y*scale];
    if(before)assert.ok(Math.hypot(contact[0]-before[0],contact[1]-before[1])<1e-8);
    before=contact;
   }
  }
 }
});
test('the other shoe passes, lifts, then returns; contact never has both shoes airborne',()=>{
 let moving=0;
 for(let i=0;i<244;i++){
  const [a,b]=[0,1].map(foot=>archerFootAt(i/244,foot));
  assert.ok(a.planted||b.planted);
  if(!a.planted){assert.ok(a.lift>=0&&a.lift<=6.7);moving+=a.lift;}
 }
 assert.ok(moving>100);
 assert.ok(Math.abs(archerFootAt(GROUND_CONTACT-1e-10,0).along-archerFootAt(GROUND_CONTACT,0).along)<1e-6);
 assert.ok(Math.abs(archerFootAt(1-1e-10,0).along-archerFootAt(0,0).along)<1e-6);
});
