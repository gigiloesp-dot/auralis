import test from 'node:test';
import assert from 'node:assert/strict';
import {CLASSES} from '../js/characters/classes.js';
import {createCharacter} from '../js/characters/Character.js';
import {MonsterSystem} from '../js/monsters/MonsterSystem.js';
import {getRegionContent} from '../js/world/regionContent.js';

const byDefense=['paladin','warrior','assassin','archer','mage'];
const byAttack=['mage','archer','assassin','warrior','paladin'];
const rank=(values,order,metric)=>{
 for(let i=1;i<order.length;i++)assert.ok(values[order[i-1]]>values[order[i]],
  metric+' '+JSON.stringify(values)+' expected '+order.join(' > '));
};
function combat(hero,content=null){
 return Object.assign(Object.create(MonsterSystem.prototype),{
  hero,content,scene:{axis:{x:0,y:0}},monsters:[],buffs:{},label(){},onChange(){}
 });
}
test('AUR-043: real base attacks, physical defense and speed preserve class roles at equal levels',t=>{
 t.mock.method(Math,'random',()=>.99);
 for(const level of [1,25,42,56]){
  const damage={},defense={},speed={};
  for(const id of Object.keys(CLASSES)){
   const h=createCharacter({classId:id,level,region:'forest',x:2000,y:2000});
   const system=combat(h,{towns:[],portals:[]});
   damage[id]=system.damage(1,false,10).damage;
   const before=h.hp;system.hurtHero(70,10);
   defense[id]=70-(before-h.hp);speed[id]=h.speed;
  }
  rank(damage,byAttack,'unbuffed damage, equal attributes');
  rank(defense,byDefense,'unbuffed physical mitigation, equal gear');
  for(const id of Object.keys(CLASSES).filter(id=>id!=='assassin'))assert.ok(speed.assassin>speed[id],id);
  assert.equal(Math.max(...Object.values(defense)),defense.paladin);
  assert.equal(Math.max(...Object.values(damage)),damage.mage);
  assert.ok(damage.cannoneer>damage.assassin&&damage.cannoneer<damage.archer);
 }
});
test('AUR-019: in all eight real settlements, an identical hostile hit cannot hurt inside the authored safe circle',()=>{
 let count=0;
 for(const id of ['forest','north','ancient','desert']){
  const content=getRegionContent(id);
  for(const town of content.towns){
   count++;
   const center=town.spawn||town;
   const h=createCharacter({region:id,level:10,x:center.x,y:center.y});
   const system=combat(h,content), hp=h.hp;
   assert.ok(town.safeRadius>=120,town.id);
   for(const [x,y] of [[0,0],[town.safeRadius-1,0],[0,-town.safeRadius+1]]){
    Object.assign(h,{x:center.x+x,y:center.y+y});
    assert.equal(system.safe(),true,town.id);
    for(const magic of [false,true])system.hurtHero(70,10,magic);
    assert.equal(h.hp,hp,town.id);
   }
   Object.assign(h,{x:center.x+town.safeRadius+1,y:center.y});
   assert.equal(system.safe(),false,town.id);
   system.hurtHero(70,20);
   assert.ok(h.hp<hp,town.id);
  }
 }
 assert.equal(count,8);
});
