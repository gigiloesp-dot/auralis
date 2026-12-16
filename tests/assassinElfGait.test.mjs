import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {ACTOR_ART,LEGACY_HERO_ART,ACTOR_DIRECTIONS,actorPose} from '../js/assets/actorArt.js';
import {assassinGaitPose,advanceAssassinGait,ASSASSIN_ELF_CELL,ASSASSIN_ELF_SAMPLES,ASSASSIN_ELF_GAIT_URL,assassinGaitPace} from '../js/characters/animations/assassinElfGait.js';
import {heroNominalSpeed,heroJoystickScale,heroScreenPaceFactor} from '../js/input/heroJoystickScale.js';
test('all assassin gameplay states are on the new elf with the original class identity',()=>{
 const elf=ACTOR_ART.assassin;
 assert.equal(elf.bodyType,'adult-elf');assert.equal(elf.key,'actor-assassin-base');
 assert.equal(elf.weaponType,'dagger');assert.equal(LEGACY_HERO_ART.assassin,undefined);
 assert.ok(!existsSync('assets/actors/heroes/assassin.png')&&!existsSync('assets/actors/heroes/assassin.json'));
 const raw=JSON.parse(readFileSync(elf.atlasURL)).frames;
 for(let i=0;i<8;i++)for(const state of ['idle','run','attack','special','hurt','death']){
  const p=actorPose(state,i*Math.PI/4,.5,.5);
  assert.equal(raw[p.frame].frame.w,192);
  assert.ok(elf.attachments[p.frame].leftHand&&elf.attachments[p.frame].rightHand);
 }
});
test('native scale and all 320 exact gait frames have finite independent sockets',()=>{
 const cells=new Set();assert.equal(ASSASSIN_ELF_CELL.frameWidth,80);
 assert.equal(ASSASSIN_ELF_CELL.frameHeight,112);
 assert.ok(readFileSync(ASSASSIN_ELF_GAIT_URL).length>300000);
 for(const d of ACTOR_DIRECTIONS)for(const mode of ['walk','run'])for(let i=0;i<ASSASSIN_ELF_SAMPLES;i++){
  const p=assassinGaitPose(d,mode,(i+.25)/ASSASSIN_ELF_SAMPLES);
  cells.add(p.frame);assert.equal(p.pixelScale,2);
  for(const key of ['neck','chest','hips','rightHand','leftHand','rightFoot','leftFoot']){
   const {x,y}=p.anchors[key];assert.ok(Number.isFinite(x)&&Number.isFinite(y)&&Math.abs(x)<85&&Math.abs(y)<200);
  }
  assert.notDeepEqual(p.anchors.leftHand,p.anchors.rightHand);
 }
 assert.equal(cells.size,320);
});
test('elf follows Archer analog world pace at the same input without changing other classes',()=>{
 assert.equal(assassinGaitPace(.5),'walk');assert.equal(assassinGaitPace(.51),'run');
 for(const m of [.15,.36,.72,1])for(let i=0;i<8;i++){
  const a=i*Math.PI/4,x=Math.cos(a)*m,y=Math.sin(a)*m;
  assert.equal(heroNominalSpeed('assassin',261),240.75);
  assert.equal(heroJoystickScale('assassin',x,y),heroJoystickScale('archer',x,y));
  assert.equal(heroScreenPaceFactor('assassin',x,y),heroScreenPaceFactor('archer',x,y));
  const rate=heroScreenPaceFactor('assassin',x,y);
  assert.ok(Math.abs(advanceAssassinGait(0,'n','walk',.2*rate,a)-advanceAssassinGait(0,'e','walk',.2*heroScreenPaceFactor('assassin',m,0),0))<1e-8);
 }
 assert.equal(heroJoystickScale('mage',.3,0),1);
});
