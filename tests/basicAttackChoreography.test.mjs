import test from 'node:test';
import assert from 'node:assert/strict';
import {BASIC_ATTACK_REPERTOIRE,basicAttackMotion} from '../js/combat/attackChoreography.js';
import {AttackCycle,attackIntervalMs} from '../js/combat/attackTiming.js';
import {paintBasicAttack} from '../js/characters/BasicAttackEffects.js';
import {MonsterSystem} from '../js/monsters/MonsterSystem.js';
import {createCharacter} from '../js/characters/Character.js';
import {combatSpec} from '../js/combat/skillRuntime.js';

const recorder=()=>{const out=[],g=new Proxy({},{get:(target,name)=>(...args)=>{out.push([name,...args]);return g;}});return {out,g};};
for(const [id,moves] of Object.entries(BASIC_ATTACK_REPERTOIRE))test(id+' plays class-specific attack poses without changing cadence or gameplay impact count',()=>{
 const hero=createCharacter({classId:id}),cycle=new AttackCycle(),rendered=[];
 const expected=id==='archer'?3:['warrior','paladin','mage','assassin'].includes(id)?3:4;assert.equal(moves.length,expected);
 assert.equal(new Set(moves.map(m=>m.id)).size,expected);
 const interval=attackIntervalMs(hero);let start=1;
 for(const [index,move] of moves.entries()){
  assert.equal(cycle.start(start,hero),true);assert.equal(cycle.interval,interval);
  const state=cycle.state(start);assert.equal(state.index,index);
  assert.equal(cycle.state(start+Math.ceil(interval*state.impactAt)-1).impact,false);
  assert.equal(cycle.state(start+Math.ceil(interval*state.impactAt)).impact,true);
  assert.equal(cycle.state(start+Math.ceil(interval*state.impactAt)+1).impact,false);
  const {out,g}=recorder();
  for(const p of [.1,.4,.58,.67,.75,.9]){
   const motion=basicAttackMotion(id,index,p,state.impactAt);
   assert.equal(motion.move,move);for(const n of [motion.arc,motion.pulse,motion.lean,motion.recoil])assert.equal(Number.isFinite(n),true);
   if(p===.75)paintBasicAttack(g,id,motion,0,{x:20,y:-30});
  }
  assert.ok(out.length>8);rendered.push(JSON.stringify(out));start+=interval;
 }
 assert.equal(new Set(rendered).size,expected,'actual render commands must distinguish each variant');
 assert.equal(cycle.start(start,hero),true);assert.equal(cycle.state(start).index,0);
 if(id==='paladin')assert.equal(moves[2].id,'shield-bash');
});
test('only actual motion reduces the already agreed archer/mage damage, not pressure into a wall',()=>{
 const previous=Math.random;Math.random=()=>.99;
 try{
  for(const [id,want]of Object.entries({warrior:0,paladin:0,assassin:0,archer:.20,mage:.30,cannoneer:0})){
   const mock={hero:createCharacter({classId:id,level:25}),scene:{axis:{x:1,y:0}},buffs:{}},roll=()=>MonsterSystem.prototype.damage.call(mock,1,false,0).damage;
   assert.equal(combatSpec(id).movingPenalty||0,want);
   mock.scene.heroMovedThisFrame=false;const standing=roll();
   mock.scene.axis.x=0;assert.equal(roll(),standing); // no movement and no stick
   mock.scene.heroMovedThisFrame=true;const moving=roll();
   assert.ok(Math.abs(moving-standing*(1-want))<=1);
  }
 }finally{Math.random=previous;}
});

test('Archer loops the unmodified shot, backstep and folded knee',()=>{
 const first=basicAttackMotion('archer',0,.52,.63);
 assert.equal(first.move.id,'bow-long-draw');assert.equal(first.archerShot,undefined);
 assert.equal(basicAttackMotion('archer',3,.52,.63).move,first.move);
 for(const [index,id,impact] of [[1,'bow-backstep-shot',.65],[2,'bow-folded-knee-shot',.70]]){
  const shot=p=>basicAttackMotion('archer',index,p,impact);
  assert.equal(shot(0).move.id,id);
  assert.deepEqual(shot(0).archerShot,{variant:index-1,frame:0,draw:0,hasArrow:false});
  assert.ok(shot(.58).archerShot.draw>.25&&shot(.58).archerShot.hasArrow);
  assert.deepEqual(shot(impact).archerShot,{variant:index-1,frame:10,draw:0,hasArrow:false});
  assert.equal(shot(1).archerShot.frame,15);
 }
});
