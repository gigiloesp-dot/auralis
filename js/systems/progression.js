import {GAME_CONFIG} from '../config/gameConfig.js';
import {skillPointState} from './progressionPolicy.js';
import {maxResources} from './attributes.js';
import {xpForNextLevel} from './xpCurve.js';
export {xpForNextLevel};
export function grantXp(hero,amount,{onAward}={}){
 if(!Number.isFinite(amount)||amount<=0)return false;
 Object.assign(hero,skillPointState(hero));
 const oldXp=Math.max(0,Number.isFinite(hero.xp)?hero.xp:0),startedAtCap=hero.level>=GAME_CONFIG.maxLevel;
 hero.xp=Math.min(Number.MAX_SAFE_INTEGER,oldXp+amount);
 const credited=Math.max(0,hero.xp-oldXp);
 let leveled=false;
 while(hero.level<GAME_CONFIG.maxLevel&&hero.xp>=xpForNextLevel(hero.level)){
  hero.xp-=xpForNextLevel(hero.level);hero.level++;hero.skillPoints=Math.min(Number.MAX_SAFE_INTEGER,(hero.skillPoints||0)+2);hero.attributePoints=(hero.attributePoints||0)+3;
  const resources=maxResources(hero);hero.maxHp=resources.maxHp;hero.maxMp=resources.maxMp;
  hero.hp=hero.maxHp;hero.mp=hero.maxMp;leveled=true;
 }
 // Legacy raw XP beyond max level is retained for saves, but it does not
 // contribute to any progression. Report only usable XP to the game log.
 const awarded=startedAtCap?0:hero.level>=GAME_CONFIG.maxLevel?Math.max(0,credited-hero.xp):credited;
 if(awarded>0)onAward?.(awarded);
 return leveled;
}
