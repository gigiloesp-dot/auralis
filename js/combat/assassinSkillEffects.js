import {physicalSkillTick} from './heroAttackRange.js';
import {assassinPassiveRank,assassinRankValues,ASSASSIN_SKILL_RANGES as RANGE} from '../skills/assassinExpansion.js';
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const low=m=>m.hp/Math.max(1,m.maxHp)<.35;
const seconds=n=>1000*n;
const alive=m=>!!m?.alive&&m.active!==false&&!m.returning;
const area=(s,x,y,r,color=0xc398e8,duration=420)=>{
 if(!s.scene.add?.circle||!s.scene.tweens)return;
 const p=s.view(x,y),ring=s.scene.add.circle(p.x,p.y,r,color,.14).setDepth(s.depth(x,y)-1);
 if(s.scene.project)ring.setScale(1,.52);
 s.scene.tweens.add({targets:ring,alpha:0,duration,onComplete:()=>ring.destroy()});
};
export const assassinSelfEffects=new Set(['smokeScreen','bladeRing','hunterFocus','eclipseDance']);
export function assassinSealDamage(hero,m,amount,now){
 return hero?.classId==='assassin'&&m.assassinSeal?.until>now?Math.round(amount*(1+m.assassinSeal.bonus)):amount;
}
export function assassinSmokeDamage(hero,buffs,amount,now){
 const smoke=buffs.assassinSmoke;
 return hero?.classId==='assassin'&&smoke?.until>now?Math.ceil(amount*(1-smoke.reduction)):amount;
}
export function assassinCriticalBonus(hero,buffs,now,magic){
 if(magic||hero?.classId!=='assassin')return 0;
 return assassinPassiveRank(hero,'style')+(buffs.assassinFocus?.until>now?buffs.assassinFocus.bonus:0);
}
export function castAssassinExpansion(s,cast,target,now,retreat){
 const {effect,multiplier,rank}=cast,v=assassinRankValues(rank),h=s.hero;
 const liveTime=()=>s.now??now;
 const available=m=>alive(m)&&s.sight(h,m);
 const around=(p,r)=>s.monsters.filter(m=>available(m)&&dist(m,p)<=r&&(p===h||s.sight(p,m))).sort((a,b)=>dist(a,p)-dist(b,p));
 const reward=(m,at)=>{
  const n=assassinPassiveRank(h,'recovery');
  if(m.alive||!n||(s.buffs.assassinRecoveryReady||0)>at)return;
  s.buffs.assassinRecoveryReady=at+4000;h.mp=Math.min(h.maxMp,h.mp+n);s.onChange();
 };
 const attack=(m,factor=1,after=()=>{},crit=false)=>{
  if(!available(m))return;
  const at=liveTime(),bonus=low(m)?1+.02*assassinPassiveRank(h,'ambush'):1;
  s.strike(m,at,multiplier*factor*bonus,crit,false,t=>{reward(t,at);if(t.alive)after(t,at);},false,undefined,{skill:true});
 };
 if(effect==='smokeScreen'){
  s.buffs.assassinSmoke={until:now+seconds(v.smokeSeconds),reduction:v.smokeReduction/100};
  area(s,h.x,h.y,53,0xa69ab3,700);s.label(h.x,h.y,cast.skill.name,'#d7c9e6');return;
 }
 if(effect==='hunterFocus'){
  s.buffs.assassinFocus={until:now+seconds(v.focusSeconds),bonus:v.focusCrit};
  area(s,h.x,h.y,40,0xffbb89);s.label(h.x,h.y,cast.skill.name,'#ffe0b0');return;
 }
 if(effect==='bladeRing'){
  area(s,h.x,h.y,RANGE.bladeRing);
  around(h,RANGE.bladeRing).slice(0,4).forEach(m=>attack(m));return;
 }
 if(effect==='eclipseDance'){
  for(let i=0;i<3;i++)s.schedule(now+i*380,()=>{
   area(s,h.x,h.y,RANGE.eclipseDance,0xb586de);
   around(h,RANGE.eclipseDance).slice(0,5).forEach(m=>attack(m,.48));
  });return;
 }
 if(!target)return;
 s.scene.facing=Math.atan2(target.y-h.y,target.x-h.x);
 if(effect==='duskCut'){
  attack(target,1,(m,at)=>{m.slowUntil=Math.max(m.slowUntil||0,at+seconds(v.slowSeconds));});
 }else if(effect==='shadowSeal'){
  attack(target,1,(m,at)=>{m.assassinSeal={until:at+seconds(v.sealSeconds),bonus:v.sealBonus/100};area(s,m.x,m.y,37);});
 }else if(effect==='quickCuts'){
  let interrupted=false;
  for(const [i,factor] of [.55,.48,.42].entries()){
   const cut=()=>{
    if(interrupted||!available(target)||dist(h,target)>RANGE.quickCuts){interrupted=true;return;}
    attack(target,factor);
   };
   if(i===0)cut();else s.schedule(now+i*160,cut);
  }
 }else if(effect==='fadeCut'){
  attack(target);retreat(v.retreat);area(s,h.x,h.y,30);
 }else if(effect==='venomEcho'){
  const affected=[target,...around(target,82).filter(m=>m!==target).slice(0,2)];
  attack(target);
  // Only the original target takes immediate damage. Nearby enemies get the
  // same finite poison, not free extra direct-hit/kill procs.
  const at=liveTime(),damage=physicalSkillTick(h,multiplier*v.poisonFactor);
  for(const m of affected){
   if(!available(m))continue;
   if(!m.poison||m.poison.until<=at||m.poison.damage<=damage)
    m.poison={damage,next:at+1000,until:at+seconds(v.poisonSeconds),ticks:v.poisonSeconds};
   area(s,m.x,m.y,31,0xacc770);
  }
 }else if(effect==='sealBreak'){
  const sealed=target.assassinSeal?.until>liveTime();
  if(sealed)delete target.assassinSeal;
  attack(target,sealed?1+v.ruptureBonus/100:1);
  if(sealed)area(s,target.x,target.y,49,0xead6ff);
 }
}
