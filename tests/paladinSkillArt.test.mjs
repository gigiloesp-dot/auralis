import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {paladinSkillPose,PALADIN_SKILL_ATLASES,PALADIN_SKILL_DIRECTIONS,PALADIN_SKILL_SAMPLES} from '../js/characters/animations/paladinSkillPoses.js';
import {skillIcon} from '../js/assets/skillIcons.js';

const close=(a,b,tol=.5)=>Math.abs(a-b)<=tol;
const bounds=(url)=>JSON.parse(readFileSync(new URL('../'+url,import.meta.url))).frames;
const picture=(url)=>statSync(new URL('../'+url,import.meta.url));

test('paladin atlas covers 15 distinct casts in 8 directions and stays under ~3.5 MiB',()=>{
 const banks=Object.fromEntries(PALADIN_SKILL_ATLASES.map(s=>[s.key,bounds(s.atlasURL)]));
 assert.ok(PALADIN_SKILL_ATLASES.reduce((a,b)=>a+picture(b.textureURL).size,0)<3.5*1024*1024);
 const distinct=new Set();
 const uniqueFrame=(key,f)=>[key,f.frame.x,f.frame.y].join(':');
 for(const d of PALADIN_SKILL_DIRECTIONS){
  const motions=new Set();
  for(let i=0;i<15;i++){
   const track=[];
   for(let f=0;f<PALADIN_SKILL_SAMPLES;f++){
    const pose=paladinSkillPose(d,'paladin_'+i,f/(PALADIN_SKILL_SAMPLES-1),1);
    const record=banks[pose.key][pose.frame];
    assert.ok(record, d+':'+i+':'+f);
    assert.deepEqual(record.sourceSize,{w:96,h:131});
    const {x,y,w,h}=record.frame;
    assert.ok(x>0&&y>0&&w>0&&h>0&&x+w<=1536&&y+h<=1536);
    assert.equal(pose.baseline,246/262);
    assert.equal(pose.direction,d);
    assert.ok(Number.isFinite(pose.bladeAngle)&&Number.isFinite(pose.shieldAngle));
    assert.ok(!distinct.has(pose.frame));
    distinct.add(pose.frame);
    track.push([uniqueFrame(pose.key,record),pose]);
   }
   assert.deepEqual(track[0][1].anchors,track.at(-1)[1].anchors,'cast returns to registered idle');
   assert.equal(track[0][0],track.at(-1)[0]);
   assert.ok(new Set(track.map(t=>t[0])).size>=7,'distinct drawn changes, not merely FX');
   const trajectory=track.map(([,p])=>JSON.stringify([p.anchors.hips,p.anchors.rightHand,p.anchors.leftHand])).join('');
   assert.ok(!motions.has(trajectory),'each cast has its own body trajectory');
   motions.add(trajectory);
   // Independent of body angle and motion, the shoulder–elbow and
   // elbow–hand chains must not suddenly grow or shrink during a cast.
   for(const side of ['right','left']){
    const length=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
    const reach=([,p])=>[length(p.anchors[side+'Shoulder'],p.anchors[side+'Elbow']),length(p.anchors[side+'Elbow'],p.anchors[side+'Hand'])];
    const ref=reach(track[1]);
    for(const frame of track.slice(2,-1))reach(frame).forEach((len,j)=>assert.ok(close(len,ref[j],.7)));
   }
  }
 }
 assert.equal(distinct.size,1200);
 assert.equal(paladinSkillPose('s','paladin_15',.5,1),null);
 assert.equal(paladinSkillPose('s','passive_paladin_mercy',.5,1),null);
 assert.equal(paladinSkillPose('invalid','paladin_1',.5,1),null);
});

test('each of the 15 active and 6 passive paladin skills has its own vector motif',()=>{
 const all=new Set(Array.from({length:21},(_,index)=>skillIcon({classId:'paladin',index})));
 assert.equal(all.size,21);
});
