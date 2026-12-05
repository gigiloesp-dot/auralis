import {GAME_CONFIG} from '../config/gameConfig.js';
import {skillPointState} from './progressionPolicy.js';
import {maxResources} from './attributes.js';
import {xpForNextLevel} from './xpCurve.js';
export {xpForNextLevel};
export function grantXp(hero,amount){
 if(!Number.isFinite(amount)||amount<=0)return false;
 Object.assign(hero,skillPointState(hero));
 hero.xp=Math.min(Number.MAX_SAFE_INTEGER,Math.max(0,Number.isFinite(hero.xp)?hero.xp:0)+amount);
 let leveled=false;
 while(hero.level<GAME_CONFIG.maxLevel&&hero.xp>=xpForNextLevel(hero.level)){
  hero.xp-=xpForNextLevel(hero.level);hero.level++;hero.skillPoints=Math.min(Number.MAX_SAFE_INTEGER,(hero.skillPoints||0)+2);hero.attributePoints=(hero.attributePoints||0)+3;
  const resources=maxResources(hero);hero.maxHp=resources.maxHp;hero.maxMp=resources.maxMp;
  hero.hp=hero.maxHp;hero.mp=hero.maxMp;leveled=true;
 }
 return leveled;
}
