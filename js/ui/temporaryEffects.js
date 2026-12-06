import {WIND_POTION_ICON,WIND_POTION_NAMES} from '../equipment/windPotionItem.js';
import {WIND_POTION_ID,windPotionRemaining} from '../systems/quickItems.js';
import {getRankedPassives} from '../skills/skillData.js';
import {monsterStunRemaining} from '../combat/monsterStun.js';
import {getSkills} from '../skills/skillData.js';
import {skillEffect} from '../combat/skillRuntime.js';
const timed=new Set(['guard','rage','focus','aura','evade','veil','smokeScreen','hunterFocus','warriorIntercept','warriorRhythm','paladinSeal','paladinOath','mageIceStep','mageMirror','mageAurora','cannonSteamStep','cannonCinders','cannonBeacon','cannonAnchor','cannonOverheat','cannonPatch']);
const names={ru:{poison:'Яд',slow:'Замедление',stun:'Оглушение'},en:{poison:'Poison',slow:'Slow',stun:'Stun'},es:{poison:'Veneno',slow:'Ralentización',stun:'Aturdimiento'}};
const cache=new Map();
const skills=(id,lang)=>{const key=id+':'+lang;if(!cache.has(key))cache.set(key,getSkills(id,lang));return cache.get(key);};
export function effectTime(ms){const seconds=Math.ceil(Math.max(0,ms)/1000);return seconds>=60?Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'):String(seconds);}
// Read the existing simulation clocks; this module never grants or extends a buff.
export function temporaryEffects(hero,buffs={},now=0,language='ru',wallNow=Date.now()){
 if(!(hero?.hp>0))return [];
 const result=[];
 const wind=windPotionRemaining(hero,wallNow);
 if(wind>0)result.push({id:WIND_POTION_ID,name:WIND_POTION_NAMES[language]||WIND_POTION_NAMES.ru,iconSvg:'<svg viewBox="0 0 32 32" aria-hidden="true"><image href="'+WIND_POTION_ICON+'" width="32" height="32"/></svg>',until:hero.windPotionUntil,remaining:wind,time:effectTime(wind),negative:false});
 for(const skill of skills(hero.classId,language)){
  const effect=skillEffect(hero.classId,skill.index),until=effect==='veil'?buffs.archerVeil?.until:effect==='smokeScreen'?buffs.assassinSmoke?.until:effect==='hunterFocus'?buffs.assassinFocus?.until:effect==='warriorIntercept'?buffs.warriorIntercept?.until:effect==='warriorRhythm'?hero.warriorRhythm?.until:effect==='paladinSeal'?(buffs.paladinSeal?.capacity>0?buffs.paladinSeal.until:0):effect==='paladinOath'?(buffs.paladinAnswer??buffs.paladinOath)?.until:effect==='mageIceStep'?buffs.mageFrostStep?.until:effect==='mageMirror'?(buffs.mageMirror?.capacity>0?buffs.mageMirror.until:0):effect==='mageAurora'?buffs.mageAurora?.until:effect==='cannonOverheat'?hero.cannoneerHeat?.until:effect==='cannonPatch'?(buffs.cannonPatch?.capacity>0?buffs.cannonPatch.until:0):effect?.startsWith('cannon')?buffs[effect]?.until:buffs[effect];
  if(timed.has(effect)&&Number.isFinite(until)&&until>now)result.push({id:skill.id,name:skill.name,iconSvg:skill.iconSvg,until,remaining:until-now,time:effectTime(until-now),negative:false});
 }
 if(['warrior','paladin','cannoneer'].includes(hero.classId)){
  const passives=getRankedPassives(hero.classId,language);
  const active=hero.classId==='cannoneer'?[['rivet',buffs.cannonRivet?.capacity>0?buffs.cannonRivet.until:0]]:hero.classId==='paladin'?[['lastLight',buffs.paladinLastLight?.until]]:[['exactAnswer',buffs.warriorExactAnswer?.until],['lastStand',buffs.warriorLastStand?.until]];
  for(const [key,until] of active){
   const skill=passives.find(s=>s.key===key);
   if(Number.isFinite(until)&&until>now&&skill)result.push({id:skill.id,name:skill.name,iconSvg:skill.iconSvg,until,remaining:until-now,time:effectTime(until-now),negative:false});
  }
 }
 for(const [effect,source,index]of [['poison','assassin',2],['slow','mage',2]]){
  const until=hero.monsterAfflictions?.[effect]?.until;
  if(Number.isFinite(until)&&until>now){const skill=skills(source,language)[index];result.push({id:'affliction-'+effect,name:(names[language]||names.ru)[effect],iconSvg:skill.iconSvg,until,remaining:until-now,time:effectTime(until-now),negative:true});}
 }
 const remaining=monsterStunRemaining(hero,now);if(remaining>0){const skill=skills('warrior',language)[2];result.push({id:'affliction-stun',name:(names[language]||names.ru).stun,iconSvg:skill.iconSvg,until:now+remaining,remaining,time:effectTime(remaining),negative:true});}
 return result;
}
