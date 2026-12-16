export const TARGET_LINGER_MS=4000;
const alive=monster=>!!monster&&monster.alive!==false&&Number.isFinite(monster.hp)&&monster.hp>0;
const snapshot=monster=>({id:monster.id,key:monster.key,type:monster.type,kind:monster.kind,name:monster.name,level:monster.level,hp:monster.hp,maxHp:monster.maxHp,alive:true,poison:monster.poison&&!monster.poison.magic?{until:monster.poison.until,ticks:monster.poison.ticks}:undefined});
// Keep live combat targets, including evasive ranged mobs, within local range.
const COMBAT_HUD_RANGE=480;
export function isHudCombat(hero,monster,isCombatHot){
 return alive(monster)&&hero?.hp>0&&monster.active!==false&&!monster.returning&&
  Math.hypot(hero.x-monster.x,hero.y-monster.y)<=COMBAT_HUD_RANGE&&isCombatHot(monster);
}
// A chase can start before the first hit. Only pick a nearby active threat
// the player can actually see when there is no existing target.
export function nearestHudThreat(hero,monsters,combat,visible){
 let target=null,nearest=Infinity;
 for(const m of monsters){
  const distance=(hero.x-m.x)**2+(hero.y-m.y)**2;
  if(distance<nearest&&combat(m)&&visible(m)){target=m;nearest=distance;}
 }
 return target;
}
// Visibility alone is not a combat action: it must never keep this timer alive.
// A lost target exposes only its last observed values for the brief linger time.
export class TargetState{
 constructor({lingerMs=TARGET_LINGER_MS}={}){this.lingerMs=lingerMs;this.clear();}
 engage(monster,now=0){
  if(!alive(monster)||!Number.isFinite(now))return false;
  if(this.target!==monster)this.combatAt=-Infinity;
  this.target=monster;this.engagedAt=now;this.lastVisible=snapshot(monster);return true;
 }
 clear(monster){
  if(monster&&this.target!==monster)return false;
  this.target=null;this.engagedAt=-Infinity;this.combatAt=-Infinity;this.lastVisible=null;return true;
 }
 update(now,{hero,monsters=[],visible=()=>true,combat=()=>false}={}){
  const target=this.target;
  if(!target)return null;
  if(!hero||hero.hp<=0||!alive(target)||!Number.isFinite(now)||now<Math.max(this.engagedAt,this.combatAt)){this.clear();return null;}
  const loaded=target.active!==false&&monsters.includes(target),seen=loaded&&visible(target);
  // Pursuit and windups keep the panel open without leaking hidden HP.
  if(loaded&&(seen||target.kind?.boss)&&combat(target))this.combatAt=now;
  if(now-Math.max(this.engagedAt,this.combatAt)>=this.lingerMs){this.clear();return null;}
  if(seen){this.lastVisible=snapshot(target);return target;}
  return this.lastVisible;
 }
}
