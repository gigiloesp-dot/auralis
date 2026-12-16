import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PALADIN_DIRECTIONS,PALADIN_GAIT_DIR,paladinGaitPose} from '../js/characters/animations/paladinGait.js';
import {heroNominalSpeed,heroJoystickScale,heroScreenPaceFactor} from '../js/input/heroJoystickScale.js';
import {nextStarterGift} from '../js/systems/starterGift.js';
import {itemDefinition} from '../js/equipment/items.js';
test('Paladin pose atlas uses approved gait in all facings and three distinct wider strikes',()=>{
 // Measured upper-arm angular extents in the previous released three-hit cycle.
 const priorAngles=[[0.9071, 0.7851, 0.8896], [0.6841, 0.597, 0.6701], [0.4704, 0.4159, 0.4594], [0.6844, 0.5949, 0.665], [0.9119, 0.7876, 0.8833], [0.6946, 0.6021, 0.668], [0.4711, 0.4101, 0.4582], [0.6905, 0.5968, 0.6791]];
 const ids=new Set(JSON.parse(readFileSync(PALADIN_GAIT_DIR+'atlas.json')).textures.flatMap(p=>p.frames.map(f=>f.filename)));
 assert.equal(ids.size,936);
 for(const d of PALADIN_DIRECTIONS){
  const s=(state,phase,pace,index,progress)=>paladinGaitPose(d,state,phase,pace,{index,progress,impactAt:.63},1);
  assert.ok(ids.has(s('idle',0,null,0,0).frame));
  for(const pace of ['walk','run'])for(let n=0;n<40;n++)assert.ok(ids.has(s('run',(n+.25)/40,pace,0,0).frame));
  const contact=[0,1,2].map(i=>s('attack',0,null,i,.63));
  assert.equal(new Set(contact.map(a=>a.frame)).size,3);
  assert.ok(contact.every(x=>ids.has(x.frame)&&Number.isFinite(x.bladeAngle)));
  assert.ok(Number.isFinite(contact[2].shieldAngle));
  assert.notDeepEqual(contact[0].anchors.rightHand,contact[1].anchors.rightHand);
  assert.notDeepEqual(contact[1].anchors.leftHand,contact[2].anchors.leftHand);
  const oldArcs=priorAngles[PALADIN_DIRECTIONS.indexOf(d)];
  for(let i=0;i<3;i++){
   const hand=i===2?'left':'right';
   const upperAngles=Array.from({length:12},(_,k)=>{
    const t=k/11,progress=t<=.64?t*.63/.64:.63+(t-.64)*.37/.36;
    const a=s('attack',0,null,i,progress).anchors,shoulder=a[hand+'Shoulder'],elbow=a[hand+'Elbow'];
    return Math.atan2(elbow.x-shoulder.x,elbow.y-shoulder.y);
   });
   const extent=Math.max(...upperAngles)-Math.min(...upperAngles);
   assert.ok(extent>oldArcs[i]*1.86&&extent<oldArcs[i]*2.15,d+':'+i+' angle '+extent);
  }
 }
});
test('Paladin walks and runs on the shared joystick pace, and starter shield is Paladin-only',()=>{
 for(const a of [[.33,0],[.2,.29],[0,.8],[1,0]]){
  assert.equal(heroJoystickScale('paladin',...a),heroJoystickScale('archer',...a));
  assert.equal(heroScreenPaceFactor('paladin',...a),heroScreenPaceFactor('archer',...a));
 }
 assert.equal(heroNominalSpeed('paladin',211.5),heroNominalSpeed('assassin',261));
 const gift=nextStarterGift({classId:'paladin'});
 assert.ok(gift.items.some(item=>item.id==='weapon_paladin_0'));
 const shield=gift.items.find(item=>item.id==='paladinStarterShield');
 assert.deepEqual(itemDefinition(shield).allowedClasses,['paladin']);
 assert.equal(itemDefinition(shield).level,1);
 assert.ok(!nextStarterGift({classId:'warrior'}).items.some(item=>item.id==='paladinStarterShield'));
});
