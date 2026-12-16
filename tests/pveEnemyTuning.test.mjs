import test from 'node:test';
import assert from 'node:assert/strict';
import {isOrdinaryPveEnemy,ordinaryEnemyAttack,armorCurveForLevel} from '../js/combat/pveEnemyTuning.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {monsterKind} from '../js/monsters/monsters.js';

const districts=['forest','north','ancient','desert'];
const worldKinds=region=>getRegionContent(region).camps.map(c=>monsterKind(c.spawns[0]));
const previewHit=(kind,defense,multiplier=1)=>Math.round(
 ordinaryEnemyAttack(kind)*Math.exp(-defense/armorCurveForLevel(kind.level))*multiplier
);

test('planned Lv56 mantis hit matches the two established full-power unenchanted defense totals',()=>{
 const mantis=worldKinds('desert').find(k=>k.level===56&&k.speciesId==='desert-species-023');
 assert.ok(mantis,'The calibrated species is actually spawned in the current world');
 assert.equal(ordinaryEnemyAttack(mantis),458);
 assert.equal(armorCurveForLevel(56),1111);
 assert.equal(previewHit(mantis,1689.5292),100);
 assert.equal(previewHit(mantis,976.746),190);
 assert.ok(Math.abs(previewHit(mantis,100,2.4)-1000)<15);
});

test('same-level ordinary attack grows over four maps without changing Lv1–9 starter values or boss values',()=>{
 const means=[];
 for(const region of districts){
  const kinds=worldKinds(region),attacks=kinds.map(k=>ordinaryEnemyAttack(k));
  assert.ok(attacks.every(n=>Number.isInteger(n)&&n>0));
  for(const kind of kinds)if(kind.level<=9)assert.equal(ordinaryEnemyAttack(kind),kind.attack);
  means.push(attacks.reduce((a,b)=>a+b,0)/attacks.length);
  for(const spawn of getRegionContent(region).bosses){
   const kind=monsterKind(spawn);
   assert.equal(isOrdinaryPveEnemy(kind),false);
   assert.equal(ordinaryEnemyAttack(kind),kind.attack);
  }
 }
 assert.ok(means.every((n,i)=>i===0||n>means[i-1]));
 assert.ok(Array.from({length:56},(_,i)=>i+1).every(level=>armorCurveForLevel(level)>0&&armorCurveForLevel(level+1)>=armorCurveForLevel(level)));
});

test('the four named hound variants get a 25% premium, not every wolf or lookalike name',()=>{
 const kinds=['forest','north'].flatMap(worldKinds);
 for(const speciesId of ['forest-species-042','north-species-037','north-species-048','north-species-064']){
  const kind=kinds.find(k=>k.speciesId===speciesId);
  assert.ok(kind,speciesId);
  const peer=ordinaryEnemyAttack({...kind,speciesId:undefined});
  assert.ok(Math.abs(ordinaryEnemyAttack(kind)-peer*1.25)<=1,speciesId);
 }
 const unrelated=worldKinds('desert').find(k=>k.speciesId==='desert-species-082');
 assert.ok(unrelated);
 assert.equal(ordinaryEnemyAttack(unrelated),ordinaryEnemyAttack({...unrelated,speciesId:undefined}));
});

test('the physical Lv30 control uses ordinary gear rather than an enchantment requirement',()=>{
 const frostPredator=worldKinds('north').find(k=>k.name==='Ледяной хищник'&&k.level===30);
 assert.ok(frostPredator);
 assert.equal(previewHit(frostPredator,490),80);
 assert.ok(previewHit(frostPredator,317)>=110&&previewHit(frostPredator,317)<=120);
 assert.ok(previewHit(frostPredator,301)>previewHit(frostPredator,317));
});
