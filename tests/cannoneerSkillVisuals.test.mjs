import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {CANNONEER_SKILL_DIR,CANNONEER_SKILL_KEY,CANNONEER_SKILL_BEATS,cannoneerSkillPose} from '../js/characters/animations/cannoneerSkillPoses.js';
import {paintCannoneerSkill} from '../js/characters/animations/cannoneerSkillVfx.js';
const dirs=['e','se','s','sw','w','nw','n','ne'];
const dir=new URL('../'+CANNONEER_SKILL_DIR,import.meta.url);
test('all 15 actives have two timed directional poses and calibrated hand/muzzle/armor anchors',()=>{
 const atlas=JSON.parse(readFileSync(new URL('atlas.json',dir))).textures;
 const frames=new Map(atlas.flatMap(page=>page.frames).map(f=>[f.filename,f]));
 assert.equal(frames.size,15*8*2);
 const used=new Set();
 for(const [d,dir] of dirs.entries())for(let i=0;i<15;i++){
  const name='cannoneer_'+i,picks=[.11,CANNONEER_SKILL_BEATS[i]+.024].map(p=>cannoneerSkillPose(dir,name,p,.4));
  for(const s of picks){
   assert.equal(s.key,CANNONEER_SKILL_KEY);
   const item=frames.get(s.frame);assert.ok(item,dir+'/'+i);
   assert.ok(item.sourceSize.w*s.pixelScale===192);
   assert.ok(item.sourceSize.h*s.pixelScaleY===262);
   assert.equal(s.muzzle,s.anchors.muzzle);
   assert.equal(Object.keys(s.anchors).length,19);
   for(const a of Object.values(s.anchors)){
    assert.ok(Number.isFinite(a.x)&&Number.isFinite(a.y));assert.ok(Math.abs(a.x)<70&&a.y<=4&&a.y>=-76);
   }
   assert.ok(s.anchors.head.y<s.anchors.neck.y&&s.anchors.hips.y<s.anchors.rightKnee.y);
   used.add(s.frame);
  }
  assert.notDeepEqual(picks[0].anchors,picks[1].anchors,dir+'/'+i);
 }
 assert.equal(used.size,240);
 assert.equal(cannoneerSkillPose('ne','cannoneer_p1',.5,.4),null);
 assert.equal(cannoneerSkillPose('invalid','cannoneer_0',.5,.4),null);
});
test('all active sigils have distinct finite ornament command tracks in every facing',()=>{
 for(const [d,dir] of dirs.entries()){
  const signatures=new Set();
  for(let i=0;i<15;i++){
   const p=CANNONEER_SKILL_BEATS[i]+.02,s=cannoneerSkillPose(dir,'cannoneer_'+i,p,.4),calls=[];
   const g=new Proxy({}, {get(_o,method){return (...args)=>{
    assert.ok(args.every(Number.isFinite));calls.push([method,...args]);return g;
   };}});
   paintCannoneerSkill(g,s,d*Math.PI/4);
   assert.ok(calls.length>6,dir+'/'+i);
   signatures.add(JSON.stringify(calls));
  }
  assert.equal(signatures.size,15);
 }
});
test('class gesture atlas remains mobile-sized',()=>{
 const atlas=JSON.parse(readFileSync(new URL('atlas.json',dir))).textures;
 const bytes=atlas.reduce((a,p)=>a+statSync(new URL(p.image,dir)).size,statSync(new URL('atlas.json',dir)).size);
 assert.ok(bytes<338000,`skill atlas takes ${bytes} bytes`);
});
