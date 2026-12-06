import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {CANNONEER_DIRECTIONS,cannoneerGaitPose,cannoneerShotPose,CANNONEER_ARMED_FRAMES,CANNONEER_BARE_FRAMES,CANNONEER_SHOT_FRAMES,CANNONEER_HINGED_SHOT_START,cannoneerShotSample} from '../js/characters/animations/cannoneerGait.js';
const at=JSON.parse(fs.readFileSync(new URL('../assets/actors/heroes/base/cannoneer-gait/atlas.json',import.meta.url)));
const frames=new Set(at.textures.flatMap(p=>p.frames.map(f=>f.filename)));
test('Cannoneer: every armed and unarmed pose is addressable at one scale',()=>{
 assert.equal(frames.size,16+16*(CANNONEER_ARMED_FRAMES+CANNONEER_BARE_FRAMES)+16*CANNONEER_SHOT_FRAMES);
 for(const d of CANNONEER_DIRECTIONS){
  const bare=cannoneerGaitPose(d,null,0,.4);
  const armed=cannoneerGaitPose(d,null,0,.4,true);
  assert.notEqual(bare.frame,armed.frame);
  assert.ok(frames.has(armed.frame));
  assert.ok(Math.hypot(armed.anchors.rightHand.x-armed.anchors.leftHand.x,armed.anchors.rightHand.y-armed.anchors.leftHand.y)>3);
  assert.notDeepEqual(armed.muzzle,armed.anchors.rightHand);
  for(const p of ['walk','run'])for(let i=0;i<20;i++)for(const visible of[true,false]){
   const f=cannoneerGaitPose(d,p,i/20,.4,visible);
   assert.ok(frames.has(f.frame));
   assert.ok(Number.isFinite(f.anchors.leftFoot.x));
   assert.equal(f.pixelScale,2);
  }
 }
});
test('strong backward recoil keeps both grips and leaves the feet planted',()=>{
 for(const d of CANNONEER_DIRECTIONS){
  const i=CANNONEER_DIRECTIONS.indexOf(d),angle=i*Math.PI/4;
  const a=cannoneerShotPose(d,0,.64,.4),b=cannoneerShotPose(d,.70,.64,.4);
  assert.notEqual(a.frame,b.frame);assert.ok(+a.frame>=CANNONEER_HINGED_SHOT_START);
  assert.ok(frames.has(a.frame)&&frames.has(b.frame));
  const dist=(r,s)=>Math.hypot(r.x-s.x,r.y-s.y);
  const dx=b.muzzle.x-a.muzzle.x,dy=b.muzzle.y-a.muzzle.y;
  assert.ok(dx*Math.cos(angle)+dy*Math.sin(angle)<-4.5,d+' should move back, not sideways or forward');
  assert.deepEqual(cannoneerShotPose(d,1,.64,.4).muzzle,a.muzzle,'upper body returns to its first pose');
  for(const key of ['rightFoot','leftFoot','rightAnkle','leftAnkle'])assert.deepEqual(a.anchors[key],b.anchors[key]);
  for(const key of ['rightHand','leftHand'])assert.ok(Math.abs(dist(a.muzzle,a.anchors[key])-dist(b.muzzle,b.anchors[key]))<.18);
 }
});

test('at the existing impact time, the arms are tucked but neither torso nor feet has recoiled',()=>{
 for(const d of CANNONEER_DIRECTIONS){
  const angle=CANNONEER_DIRECTIONS.indexOf(d)*Math.PI/4,y=Math.sin(angle),x=Math.cos(angle);
  const a=cannoneerShotPose(d,0,.63,.4),b=cannoneerShotPose(d,.63,.63,.4),c=cannoneerShotPose(d,.64,.63,.4);
  for(const key of ['head','neck','hips','rightShoulder','leftShoulder','rightFoot','leftFoot'])assert.deepEqual(a.anchors[key],b.anchors[key],d+' '+key);
  assert.notDeepEqual(a.anchors.rightHand,b.anchors.rightHand,d);
  assert.notDeepEqual(a.anchors.leftHand,b.anchors.leftHand,d);
  const projection=(before,after)=>(after.muzzle.x-before.muzzle.x)*x+(after.muzzle.y-before.muzzle.y)*y;
  assert.ok(projection(a,b)<-.5,d+' tucks inward before flash');
  assert.ok(projection(b,c)<-.5,d+' starts recoil after flash');
  assert.equal(cannoneerShotSample(.63,.63),7);
  assert.equal(cannoneerShotSample(.64,.63),8);
 }
});
