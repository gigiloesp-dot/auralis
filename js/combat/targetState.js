export const TARGET_LINGER_MS=4000;
const alive=monster=>!!monster&&monster.alive!==false&&Number.isFinite(monster.hp)&&monster.hp>0;
const snapshot=monster=>({id:monster.id,key:monster.key,type:monster.type,kind:monster.kind,name:monster.name,level:monster.level,hp:monster.hp,maxHp:monster.maxHp,alive:true});
// Even a ranged boss attack should still be close to the hero to pin the HUD.
const BOSS_HUD_RANGE=480;
export function isBossHudCombat(hero,monster,isCombatHot){
 return !!monster?.kind?.boss&&alive(monster)&&hero?.hp>0&&monster.active!==false&&!monster.returning&&
  Math.hypot(hero.x-monster.x,hero.y-monster.y)<=BOSS_HUD_RANGE&&isCombatHot(monster);
}
// Visibility alone is not a combat action: it must never keep this timer alive.
// A lost target exposes only its last observed values for the brief linger time.
export class TargetState{
 constructor({lingerMs=TARGET_LINGER_MS}={}){this.lingerMs=lingerMs;this.clear();}
 engage(monster,now=0){
  if(!alive(monster)||!Number.isFinite(now))return false;
  if(this.target!==monster)this.bossCombatAt=-Infinity;
  this.target=monster;this.engagedAt=now;this.lastVisible=snapshot(monster);return true;
 }
 clear(monster){
  if(monster&&this.target!==monster)return false;
  this.target=null;this.engagedAt=-Infinity;this.bossCombatAt=-Infinity;this.lastVisible=null;return true;
 }
 update(now,{hero,monsters=[],visible=()=>true,bossCombat=()=>false}={}){
  const target=this.target;
  if(!target)return null;
  if(!hero||hero.hp<=0||!alive(target)||!Number.isFinite(now)||now<Math.max(this.engagedAt,this.bossCombatAt)){this.clear();return null;}
  const loaded=target.active!==false&&monsters.includes(target);
  // Boss pursuit/windups count even between player swings; checking a
  // hidden boss's combat state does not expose its hidden HP or position.
  if(loaded&&target.kind?.boss&&bossCombat(target))this.bossCombatAt=now;
  if(now-Math.max(this.engagedAt,this.bossCombatAt)>=this.lingerMs){this.clear();return null;}
  if(loaded&&visible(target)){this.lastVisible=snapshot(target);return target;}
  return this.lastVisible;
 }
}
