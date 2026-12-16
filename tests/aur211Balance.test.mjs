import test from 'node:test';
import assert from 'node:assert/strict';
import {monsterKind,encounterHpFactor,encounterAttackFactor} from '../js/monsters/monsters.js';
import {restoredLivingHp} from '../js/monsters/health.js';
import {normalizeWorldState} from '../js/systems/progressState.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {DUNGEONS,createDungeonContent} from '../js/dungeons/dungeonData.js';

test('AUR-211 scales regular HP only, starting at displayed level 10 inclusive',()=>{
 const l9=monsterKind({type:'forestWolf',level:9}),l10=monsterKind({type:'forestWolf',level:10});
 assert.deepEqual([l9.hp,l9.attack,l9.xp,l9.gold],[193,20,111,10]);
 assert.deepEqual([l10.hp,l10.attack,l10.xp,l10.gold],[657,22,123,11]);
 assert.equal(encounterAttackFactor(false),1);
});
test('boss damage is halved after mode and bespoke tuning while AUR-211 HP stays untouched',()=>{
 for(const t of ['mini','world','dungeon','arena']){
  const k=monsterKind({type:'forestWolf',level:1,bossType:t,maxHp:101,hpMultiplier:1.3,damageMultiplier:1.3});
  assert.deepEqual([k.hp,k.attack,k.xp,k.gold],[1310,15,45,14],t);
 }
 assert.equal(encounterAttackFactor(true),3);
 const native=monsterKind({type:'forestGuardian'});
 assert.deepEqual([native.hp,native.attack],[7500,60]);
 for(const d of DUNGEONS)for(const mode of ['easy','medium','hard'])for(const boss of createDungeonContent(d.id,mode).bosses){
  const k=monsterKind(boss);assert.equal(encounterHpFactor(k.boss,k.level),10);assert.ok(k.hp>=1000,mode);assert.equal(k.respawnMs,3600000);
 }
});
test('the Giant alone uses its calibrated maximum, preserves the wounded percentage and still respawns after 40 minutes',()=>{
 const giant=getRegionContent('desert').bosses.find(d=>d.encounter==='stoneGiant');
 const kind=monsterKind(giant);
 assert.deepEqual([kind.hp,kind.attack,kind.respawnMs],[3750000,450,2400000]);
 assert.equal(restoredLivingHp({hp:5475000,maxHp:10950000,healthAt:1000,recoverAfter:6000},kind.hp,6000),kind.hp/2);
});
test('AUR-211 old injured saves scale once and preserve dead flags and recovery',()=>{
 const old={hp:40,healthAt:1000,recoverAfter:6000};
 assert.equal(restoredLivingHp(old,300,6000,100),120);
 assert.equal(restoredLivingHp(old,300,7000,100),150);
 const input={monsters:{a:{...old,hp:120,maxHp:300},b:{hp:0,killedAt:1000,deadUntil:9999}}};
 const saved=normalizeWorldState(input).monsters;
 assert.equal(saved.a.maxHp,300);
 assert.equal(restoredLivingHp(saved.a,300,6000,100),120);
 assert.equal(saved.b.deadUntil,9999);
});
