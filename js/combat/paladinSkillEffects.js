import {isMonsterStunned} from './monsterStun.js';
import {cancelMonsterAbility} from '../monsters/movementProfiles.js';
import {paladinPassiveRank as passive,paladinRankValues,PALADIN_SKILL_RANGES as RANGE} from '../skills/paladinExpansion.js';

export const paladinSelfEffects=new Set(['paladinCleanse','paladinSeal','paladinOath','paladinSanctuary','paladinBell','paladinBeacon']);
export const paladinAimedWithoutTarget=new Set(['paladinArc','paladinLance','paladinVerdict']);
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const ordinary=m=>!m.kind?.boss&&!m.bossType;
const live=m=>m?.alive&&m.active!==false&&!m.returning;
const angleDiff=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));

export function paladinHealing(hero,raw){
 return Math.round(raw*(1+.03*passive(hero,'mercy')));
}
export function paladinShieldSwing(hero){
 return 1.45*(1+.04*passive(hero,'shieldTraining'));
}
export function paladinDamageDealt(hero,buffs,amount,now,magic){
 if(hero.classId!=='paladin'||amount<=0)return amount;
 let bonus=magic?.02*passive(hero,'radiance'):0;
 if(buffs.paladinAnswer?.until>now){bonus+=buffs.paladinAnswer.bonus;delete buffs.paladinAnswer;}
 return bonus?Math.round(amount*(1+bonus)):amount;
}
export function paladinDamageTaken(hero,buffs,amount,now,magic){
 if(hero.classId!=='paladin'||amount<=0)return amount;
 let damage=magic?amount:Math.ceil(amount*(1-.02*passive(hero,'bulwark'))-1e-10);
 const seal=buffs.paladinSeal;
 if(seal?.until>now&&seal.capacity>0){const absorbed=Math.min(damage,seal.capacity);seal.capacity-=absorbed;damage-=absorbed;}
 if(magic&&damage>0){
  const rank=passive(hero,'lastLight');
  if(rank&&(buffs.paladinLastLightReady||0)<=now&&hero.hp-damage<=hero.maxHp*.30){
   buffs.paladinLastLight={until:now+3000,reduction:.05*rank};buffs.paladinLastLightReady=now+24000;
  }
  if(buffs.paladinLastLight?.until>now)damage=Math.ceil(damage*(1-buffs.paladinLastLight.reduction)-1e-10);
 }
 if(damage>0&&buffs.paladinOath?.until>now){
  buffs.paladinAnswer={until:now+5000,bonus:buffs.paladinOath.bonus};delete buffs.paladinOath;
 }
 return damage;
}
export function clearPaladinEffects(buffs){
 for(const key of ['paladinSeal','paladinOath','paladinAnswer','paladinLastLight','paladinLastLightReady'])delete buffs[key];
}
export function castPaladinExpansion(system,cast,target,now,facing=0){
 const h=system.hero,v=paladinRankValues(cast.rank),{effect,multiplier}=cast,origin={x:h.x,y:h.y};
 const sight=m=>live(m)&&system.sight(h,m);
 const action=(delay,fn,whileStunned=false)=>system.schedule(now+delay,()=>{
  const at=system.now??now+delay;
  if(h.hp>0&&(whileStunned||!isMonsterStunned(h,at)))fn(at);
 });
 const front=(range,diff,limit=5)=>system.monsters.filter(m=>dist(m,h)<=range&&sight(m)&&angleDiff(facing,Math.atan2(m.y-h.y,m.x-h.x))<=diff)
  .sort((a,b)=>dist(h,a)-dist(h,b)).slice(0,limit);
 const strike=(m,at,scale=1,magic=true,after=()=>{})=>system.strike(m,at,multiplier*scale,false,false,t=>{if(t.alive)after(t);},magic,undefined,{skill:true});
 const heal=pct=>{const before=h.hp;h.hp=Math.min(h.maxHp,h.hp+paladinHealing(h,h.maxHp*pct/100));if(h.hp>before)system.label(h.x,h.y,'+'+(h.hp-before),'#9ff1ad');system.onChange();};
 const label=()=>system.label(h.x,h.y,cast.skill.name,'#ffe7a5');
 if(effect==='paladinSanctuary'){
  for(let i=0;i<4;i++)action(400+1000*i,()=>{if(dist(h,origin)<=v.sanctuaryRadius&&system.sight(origin,h))heal(v.sanctuaryHp);},i>0);
  return;
 }
 if(effect==='paladinVerdict'){
  for(const [i,t] of [345,555,765].entries())action(t,at=>front(RANGE[effect],1.05).forEach(m=>strike(m,at,[.34,.34,.62][i])));
  return;
 }
 action(335,at=>{
  if(effect==='paladinCleanse'){
   delete h.monsterAfflictions?.poison;delete h.monsterAfflictions?.slow;heal(v.cleanseHp);label();
  }else if(effect==='paladinSeal'){
   system.buffs.paladinSeal={until:at+v.sealMs,capacity:Math.max(1,Math.round(h.maxHp*v.sealHp/100))};label();
  }else if(effect==='paladinOath'){
   system.buffs.paladinOath={until:at+5000,bonus:v.oathDamage/100};label();
  }else if(effect==='paladinBeacon'){
   const before=h.mp;h.mp=Math.min(h.maxMp,h.mp+Math.round(h.maxMp*v.beaconMp/100));system.label(h.x,h.y,'+'+(h.mp-before),'#9fcfff');system.onChange();
  }else if(effect==='paladinRam'){
   if(!sight(target)||dist(h,target)>RANGE[effect])return;
   strike(target,at,1,false,t=>{
    if(!ordinary(t)||(t.abilityBlockedUntil||0)>at||(t.stunUntil||0)>at)return;
    cancelMonsterAbility(t);system.cancelWindup(t);t.stunUntil=at+v.ramMs;
   });
  }else if(effect==='paladinArc'){
   front(RANGE[effect],1.25).forEach(m=>strike(m,at,1,false));
  }else if(effect==='paladinLance'){
   const u=Math.cos(facing),w=Math.sin(facing);
   system.monsters.filter(m=>{const x=m.x-h.x,y=m.y-h.y,a=x*u+y*w;return a>=0&&a<=RANGE[effect]&&Math.abs(y*u-x*w)<=23&&sight(m);})
    .sort((a,b)=>dist(h,a)-dist(h,b)).slice(0,4).forEach(m=>strike(m,at));
  }else if(effect==='paladinBell'){
   system.monsters.filter(m=>dist(m,h)<=118&&sight(m)).sort((a,b)=>dist(h,a)-dist(h,b)).slice(0,5)
    .forEach(m=>strike(m,at,1,true,t=>{if(ordinary(t))t.slowUntil=Math.max(t.slowUntil||0,at+v.bellSlowMs);}));
  }
 });
}
