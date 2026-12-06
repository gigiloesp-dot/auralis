import test from 'node:test';
import assert from 'node:assert/strict';
import {createCharacter} from '../js/characters/Character.js';
import {calculateDamage,equipmentLifeSteal} from '../js/combat/combat.js';
import {attackIntervalMs} from '../js/combat/attackTiming.js';
import {maxResources} from '../js/systems/attributes.js';
import {equipmentStats} from '../js/equipment/items.js';
import {gearRows,gearValue,itemRarityLabel} from '../js/ui/gearLabels.js';
import {equipFromBag,unequipFromSlot,equipmentSummary} from '../js/ui/equipmentUiActions.js';

const item=(id,rarity='common',affix)=>({id,rarity,quantity:1,...(affix?{affix}:{})});

test('armor HP changes load and equip ceilings without healing, including rollback',()=>{
 const vest=item('chest_10','epic');
 const h=createCharacter({classId:'archer',level:56,hp:245,inventory:[vest]});
 const before=h.maxHp;
 assert.equal(equipFromBag(h,0,()=>true).ok,true);
 assert.equal(h.maxHp,maxResources(h).maxHp);
 assert.ok(h.maxHp>before);
 assert.equal(h.hp,245);
 const restored=createCharacter(JSON.parse(JSON.stringify(h)));
 assert.equal(restored.maxHp,h.maxHp);assert.equal(restored.hp,245);
 h.hp=h.maxHp;
 const snapshot=structuredClone(h);
 assert.equal(unequipFromSlot(h,'chest',()=>false).reason,'save');
 assert.deepEqual(h,snapshot);
 assert.equal(unequipFromSlot(h,'chest',()=>true).ok,true);
 assert.equal(h.maxHp,before);assert.equal(h.hp,before);
});

test('purple adds real attack speed and displayed chance, not visual/animation changes',()=>{
 const gray=createCharacter({classId:'paladin',level:20,equipment:{weapon:item('weapon_paladin_3'),chest:item('chest_3')}});
 const purple=createCharacter({classId:'paladin',level:20,equipment:{weapon:item('weapon_paladin_3','epic'),chest:item('chest_3','epic')}});
 const bonus=equipmentStats(purple);
 assert.ok(bonus.criticalChance>0&&bonus.attackSpeedBonus>0);
 assert.ok(attackIntervalMs(purple,0)<attackIntervalMs(gray,0));
 assert.equal(equipmentSummary(purple).criticalChance,equipmentSummary(gray).criticalChance+bonus.criticalChance);
 assert.equal(itemRarityLabel(purple.equipment.chest,'ru'),'Мощный');
 assert.equal(itemRarityLabel(purple.equipment.chest,'es'),'Poderoso');
});

test('legendary crit is multiplicative only on a crit; life steal uses dealt HP and respects max/death',()=>{
 assert.equal(calculateDamage({attack:100,critical:false,criticalDamageBonus:.2}),100);
 assert.equal(calculateDamage({attack:100,critical:true,criticalDamageBonus:.1}),165);
 assert.equal(calculateDamage({attack:100,critical:true,criticalDamageBonus:.2}),180);
 const h={hp:40,maxHp:100};
 assert.equal(equipmentLifeSteal(h,25,.02),.5);assert.equal(h.hp,40.5);
 assert.equal(equipmentLifeSteal(h,3000,.02),59.5);assert.equal(h.hp,100);
 h.hp=0;assert.equal(equipmentLifeSteal(h,50,.02),0);assert.equal(h.hp,0);
 const legend=item('weapon_archer_11','legendary','vampirism2'),rows=gearRows(legend,'archer','ru').filter(r=>r.value);
 const affix=rows.find(x=>x.key==='lifeSteal');assert.equal(affix.value,.03);
 assert.equal(gearValue(affix.key,affix.value,'ru',true),'+3%');assert.ok(!rows.some(x=>x.key==='criticalDamageBonus'));
});

test('the actual monster hit handler applies the saved vampirism affix',async()=>{
 const {MonsterSystem}=await import('../js/monsters/MonsterSystem.js');
 const hero=createCharacter({classId:'archer',level:56,hp:245,equipment:{weapon:item('weapon_archer_11','legendary','vampirism2')}});
 const m={id:'fixture',kind:{},alive:true,hp:100,maxHp:100,x:40,y:40};
 let changed=0;const labels=[];
 const fight=Object.create(MonsterSystem.prototype);
 Object.assign(fight,{hero,buffs:{},scene:{},selected:m,monsters:[m],alertPack(){},label(...args){labels.push(args);},persistHealth(){},syncAnnotations(){},select(){},onChange(){changed++;}});
 fight.hit(m,25,100,false,false);
 assert.equal(m.hp,75);assert.equal(hero.hp,245.75);assert.equal(changed,1);assert.deepEqual(labels[0],[hero.x,hero.y,"+0,75","#88f39f",{size:11,offsetX:14}]);
 hero.hp=hero.maxHp;labels.length=0;fight.hit(m,25,200);assert.equal(labels.length,1);
});
