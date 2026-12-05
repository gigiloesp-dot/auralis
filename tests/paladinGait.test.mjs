import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PALADIN_DIRECTIONS,PALADIN_GAIT_DIR,paladinGaitPose} from '../js/characters/animations/paladinGait.js';
import {heroNominalSpeed,heroJoystickScale,heroScreenPaceFactor} from '../js/input/heroJoystickScale.js';
import {nextStarterGift} from '../js/systems/starterGift.js';
import {itemDefinition} from '../js/equipment/items.js';
test('Paladin pose atlas uses approved gait in all facings and three distinct short strikes',()=>{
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
