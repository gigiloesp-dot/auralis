import {equipmentStats,weaponAttackRange} from '../equipment/items.js';
import {derivedAttributes} from '../systems/attributes.js';
import {combatSpec} from './skillRuntime.js';

export function heroAttackRange(hero,magic=false,attrs=derivedAttributes(hero),gear=equipmentStats(hero),spec=combatSpec(hero.classId)){
 const weapon=weaponAttackRange(hero.equipment?.weapon,hero);
 const base=12+hero.level*2+gear.attack+(magic?attrs.magicAttack:attrs.physicalAttack);
 return {min:base*spec.attackMultiplier,max:(base+weapon.max-weapon.min)*spec.attackMultiplier};
}
export function rollAttack({min,max},random=Math.random){
 return max>min?min+(max-min)*Math.max(0,Math.min(1,random())):min;
}

export function skillDamageTick(hero,coefficient){
 const {min,max}=heroAttackRange(hero,hero.classId==='mage');
 return Math.max(1,Math.round((min+max)*.5*coefficient));
}
