import test from 'node:test';
import assert from 'node:assert/strict';
import {MonsterSystem} from '../js/monsters/MonsterSystem.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {monsterKind} from '../js/monsters/monsters.js';
import {createCharacter} from '../js/characters/Character.js';
import {equipmentSummary} from '../js/ui/equipmentUiActions.js';
import {pveLevelMiss,pveScaledHit,pveEnemyPressure} from '../js/combat/pveLevelBalance.js';

const mantis=()=>{
 const spawn=getRegionContent('desert').camps.flatMap(c=>c.spawns).find(s=>s.speciesId==='desert-species-023'&&s.level===56);
 assert.ok(spawn);
 const kind=monsterKind(spawn);
 return {kind,id:spawn.id,key:'pve-fixture',hp:kind.hp,maxHp:kind.hp,alive:true,x:80,y:80};
};
function fight(hero,m,content={id:'desert',towns:[]}){
 return Object.assign(Object.create(MonsterSystem.prototype),{hero,buffs:{},scene:{},content,selected:m,monsters:[m],
  safe:()=>false,canSee:()=>true,label(){},sight:()=>true,alertPack(){},persistHealth(){},syncAnnotations(){},select(){},onChange(){}});
}
function equipmentFor(classId,tier=11){
 const epic=id=>({id,rarity:'epic',quantity:1});
 return Object.fromEntries([...['chest','pants','boots','gloves',...(classId==='paladin'?['shield']:[])].map(slot=>[slot,epic(slot+'_'+tier)]),['weapon',epic('weapon_'+classId+'_'+tier)]]);
}
const withRoll=(roll,fn)=>{const old=Math.random;Math.random=()=>roll;try{return fn();}finally{Math.random=old;}};

test('symmetric level miss and outgoing damage anchors never weaken equal-level hits',()=>{
 assert.equal(pveLevelMiss(9,14),.05);
 assert.equal(pveLevelMiss(9,20),.30);
 assert.equal(pveLevelMiss(9,50),.70);
 assert.equal(pveLevelMiss(50,9),0);
 assert.equal(pveLevelMiss(57,56),0);
 assert.equal(pveScaledHit(100,9,20),65);
 assert.equal(pveScaledHit(100,9,56),5);
 assert.equal(pveScaledHit(17.25,56,56),17.25);
 assert.equal(pveEnemyPressure(56,9),2.4);
});
test('live hurtHero on the real Lv56 mantis yields 100/190 with purple Lv56 gear and no stat spend',()=>{
 for(const [classId,want,defense] of [['paladin',100,1689.53],['cannoneer',190,976.75]]){
  const m=mantis(),h=createCharacter({level:56,classId,equipment:equipmentFor(classId)}),f=fight(h,m),before=h.hp;
  assert.equal(Number(equipmentSummary(h).defense.toFixed(2)),defense);
  assert.notEqual(f.hurtHero(m.kind.attack,2000,false,m),false);
  assert.equal(before-h.hp,want);
 }
});
test('level 9 armor cannot tank the endgame mantis; the lower monster can also miss',()=>{
 const m=mantis(),h=createCharacter({level:9,classId:'archer',equipment:equipmentFor('archer',2)}),f=fight(h,m);
 h.hp=h.maxHp=3000;
 f.hurtHero(m.kind.attack,2000,false,m);
 assert.ok(3000-h.hp>=900&&3000-h.hp<=1100,3000-h.hp);
 const lower={...m,kind:{...m.kind,level:9}};
 h.level=50;const hp=h.hp;
 assert.equal(withRoll(.69,()=>f.hurtHero(lower.kind.attack,2100,false,lower)),false);
 assert.equal(h.hp,hp);
});
test('ranged impact misses before any on-hit skill; a hit and direct damage/poison share the same level penalty',()=>{
 const m=mantis(),h=createCharacter({level:9,classId:'archer'}),f=fight(h,m),before=m.hp;
 f.damage=()=>({damage:200,magic:false,critical:false});
 f.launch=(target,impact)=>impact(target);
 let aftermath=0;
 withRoll(.69,()=>f.strike(m,2000,1,false,true,()=>aftermath++));
 assert.equal(m.hp,before);
 assert.equal(aftermath,0);
 withRoll(.71,()=>f.strike(m,2000,1,false,true,()=>aftermath++));
 assert.ok(before-m.hp>0&&before-m.hp<=10);
 assert.equal(aftermath,1);
 const beforePoison=m.hp;
 f.hit(m,200,3000);
 assert.equal(beforePoison-m.hp,10);
 m.returning=true;
 assert.equal(f.hit(m,200,3100),false);
 assert.equal(beforePoison-m.hp,10);
});

test('actual Lv42 Ancient and Lv56 Desert ordinary hits separate underleveled from suitably geared builds',()=>{
 const spawn=getRegionContent('ancient').camps.flatMap(c=>c.spawns).find(s=>s.speciesId==='ancient-species-036'&&s.level===42);
 assert.ok(spawn);
 const kind=monsterKind(spawn),m={id:spawn.id,kind},under=createCharacter({level:9,classId:'archer',equipment:equipmentFor('archer',2)});
 under.hp=under.maxHp=3000;
 fight(under,m,{id:'ancient',towns:[]}).hurtHero(kind.attack,2300,false,m);
 assert.ok(3000-under.hp>=500&&3000-under.hp<=700,3000-under.hp);
 const geared=createCharacter({level:42,classId:'archer',equipment:equipmentFor('archer',8)});
 const hp=geared.hp;
 fight(geared,m,{id:'ancient',towns:[]}).hurtHero(kind.attack,2300,false,m);
 assert.ok(hp-geared.hp>1&&hp-geared.hp<(3000-under.hp)/2,hp-geared.hp);
});
