import {skillDamagePercent} from './skillDamage.js';
import {CANNONEER_EXPANSION,cannoneerSkillValues} from '../skills/cannoneerExpansion.js';
import {MAGE_EXPANSION,mageSkillValues} from '../skills/mageExpansion.js';
import {PALADIN_EXPANSION,paladinSkillValues} from '../skills/paladinExpansion.js';
import {WARRIOR_EXPANSION,warriorSkillValues} from '../skills/warriorExpansion.js';
import {ASSASSIN_EXPANSION,assassinSkillValues} from '../skills/assassinExpansion.js';
import {ARCHER_EXPANSION,archerSkillValues} from '../skills/archerExpansion.js';
import {isMonsterStunned} from './monsterStun.js';
import {getSkills,skillRank} from '../skills/skillData.js';
export const CLASS_COMBAT=Object.freeze({
 warrior:{attackIntervalMultiplier:1,range:100,color:0xffd47b,attackMultiplier:1,defense:10,magicDefense:5},paladin:{attackIntervalMultiplier:1.08,range:95,color:0xfff3ad,attackMultiplier:.9,defense:14,magicDefense:12},assassin:{attackIntervalMultiplier:.82,range:80,color:0xbb8cff,attackMultiplier:1.06,defense:6,magicDefense:4},
 archer:{attackIntervalMultiplier:.88,range:340,projectile:'arrow',color:0xe9cf93,attackMultiplier:1.12,defense:4,magicDefense:4,movingPenalty:.2,missChance:.02},mage:{attackIntervalMultiplier:1.1,range:300,projectile:'magic',color:0x85cfff,attackMultiplier:1.22,defense:1,magicDefense:10,movingPenalty:.3},cannoneer:{attackIntervalMultiplier:1.2,range:290,projectile:'cannonball',color:0xffa15c,attackMultiplier:1.1,defense:8,magicDefense:4}
});
const EFFECTS={warrior:['strike','guard','area','rage','execute'],archer:['precise','root','volley','focus','area'],mage:['burn','guard','slow','area','meteor'],paladin:['holy','guard','heal','aura','judgment'],assassin:['backstab','evade','poison','dash','execute'],cannoneer:['charged','guard','cone','rage','meteor']};
export const skillEffect=(classId,index)=>EFFECTS[classId]?.[index]||(classId==='archer'?ARCHER_EXPANSION[index-5]?.effect:classId==='assassin'?ASSASSIN_EXPANSION[index-5]?.effect:classId==='warrior'?WARRIOR_EXPANSION[index-5]?.effect:classId==='paladin'?PALADIN_EXPANSION[index-5]?.effect:classId==='mage'?MAGE_EXPANSION[index-5]?.effect:classId==='cannoneer'?CANNONEER_EXPANSION[index-5]?.effect:null)||'strike';
export function combatSpec(classId){return CLASS_COMBAT[classId]||CLASS_COMBAT.warrior;}
export const activeSkillCosts=(skill,hero)=>hero?.classId==='cannoneer'?cannoneerSkillValues(skill,hero):hero?.classId==='mage'?mageSkillValues(skill,hero):hero?.classId==='paladin'?paladinSkillValues(skill,hero):hero?.classId==='warrior'?warriorSkillValues(skill,hero):skill.expansionFamily==='assassin'?assassinSkillValues(skill,hero):archerSkillValues(skill,hero);
export function prepareSkill(hero,id,now,cooldowns=new Map()){
 const skill=getSkills(hero.classId).find(s=>s.id===id),rank=Math.min(5,skillRank(hero,id));
 if(!skill||rank<1||hero.level<skill.level)return {ok:false,reason:'unlearned'};
 if(hero.hp<=0)return {ok:false,reason:'dead'};
 if(isMonsterStunned(hero,now))return {ok:false,reason:'stun'};
 if((cooldowns.get(id)||0)>now)return {ok:false,reason:'cooldown'};
 const costs=activeSkillCosts(skill,hero);
 if(hero.mp<costs.mana)return {ok:false,reason:'mana'};
 return {ok:true,skill:skill.expansion||['warrior','paladin','cannoneer'].includes(hero.classId)?{...skill,...costs}:skill,rank,effect:skillEffect(hero.classId,skill.index),multiplier:skillDamagePercent(skill,rank)/100,duration:3000+rank*1000};
}
export function commitSkill(hero,cast,now,cooldowns){hero.mp-=cast.skill.mana;cooldowns.set(cast.skill.id,now+cast.skill.cooldown*1000);}
