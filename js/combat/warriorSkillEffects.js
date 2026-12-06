import {blocksPoint} from './geometry.js';
import {isMonsterStunned} from './monsterStun.js';
import {cancelMonsterAbility} from '../monsters/movementProfiles.js';
import {warriorPassiveRank,warriorRankValues,WARRIOR_SKILL_RANGES as RANGE} from '../skills/warriorExpansion.js';

const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const seconds=n=>1000*n;
const alive=m=>!!m?.alive&&m.active!==false&&!m.returning;
const angleDiff=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
export const warriorAimedWithoutTarget=new Set(['warriorEarthSplit','warriorWide','warriorStorm']);
export const warriorSelfEffects=new Set(['warriorIntercept','warriorRhythm','warriorSecondWind','warriorBreakthrough']);
const guardAngle=Math.PI/3;
const sfx=(s,x,y,r,color=0xe6b973,duration=330)=>{
 if(!s.scene.add?.circle||!s.scene.tweens)return;
 const p=s.view(x,y),ring=s.scene.add.circle(p.x,p.y,r,color,.14).setDepth(s.depth(x,y)-1);
 if(s.scene.project)ring.setScale?.(1,.52);
 s.scene.tweens.add({targets:ring,alpha:0,duration,onComplete:()=>ring.destroy()});
};

export function warriorDamageTaken(hero,buffs,amount,now,magic,source){
 if(hero?.classId!=='warrior'||amount<=0)return amount;
 let damage=amount;
 const intercept=buffs.warriorIntercept;
 if(!magic){
  damage*=1-.02*warriorPassiveRank(hero,'firmStance');
  const dx=source?.x-hero.x,dy=source?.y-hero.y;
  if(intercept?.until>now&&Number.isFinite(dx)&&Number.isFinite(dy)&&(dx||dy)&&
    angleDiff(Math.atan2(dy,dx),intercept.facing)<=guardAngle){
   damage*=1-intercept.reduction;delete buffs.warriorIntercept;
   const reply=warriorPassiveRank(hero,'exactAnswer');
   if(reply)buffs.warriorExactAnswer={until:now+5000,bonus:.05*reply};
  }
 }
 const ls=warriorPassiveRank(hero,'lastStand');
 if(ls&&(buffs.warriorLastStandReady||0)<=now&&hero.hp-damage<=hero.maxHp*.30){
  buffs.warriorLastStand={until:now+3000,reduction:.05*ls};
  buffs.warriorLastStandReady=now+24000;
 }
 if(buffs.warriorLastStand?.until>now)damage*=1-buffs.warriorLastStand.reduction;
 return damage===amount?amount:Math.ceil(damage-1e-10);
}

export function warriorDamageDealt(hero,buffs,target,amount,now){
 if(hero?.classId!=='warrior')return amount;
 const reply=buffs.warriorExactAnswer;
 const armorBonus=target.armorBreakUntil>now?.02*warriorPassiveRank(hero,'breach'):0;
 let bonus=0;
 if(reply?.until>now){bonus=reply.bonus;delete buffs.warriorExactAnswer;}
 return armorBonus||bonus?Math.round(amount*(1+armorBonus+bonus)):amount;
}
export function warriorThirdHit(hero,third){return third?1+.04*warriorPassiveRank(hero,'steadyGrip'):1;}
export function warriorRhythmBonus(hero,now){
 return hero?.classId==='warrior'&&Number.isFinite(now)&&hero.warriorRhythm?.until>now?hero.warriorRhythm.bonus:0;
}

// Walk in bounded increments, not teleport or ordinary obstacle sliding:
// the dash must stop on the first blocking contact even on diagonal routes.
export function warriorDash(hero,angle,length,world,obstacles=[],radius=12){
 const start={x:hero.x,y:hero.y};
 if(!Number.isFinite(angle)||!Number.isFinite(length)||length<=0)return 0;
 const dx=Math.cos(angle),dy=Math.sin(angle);
 let distance=0;
 while(distance<length){
  const next=Math.min(length,distance+4),x=start.x+dx*next,y=start.y+dy*next;
  if(world?.isWalkable&&!world.isWalkable(x,y,radius)||obstacles.some(o=>blocksPoint(o,x,y,radius)))break;
  hero.x=x;hero.y=y;distance=next;
 }
 return distance;
}

export function castWarriorExpansion(s,cast,target,now,facing){
 const {effect,multiplier,rank}=cast,v=warriorRankValues(rank),h=s.hero;
 const liveTime=()=>s.now??now;
 const available=m=>alive(m)&&s.sight(h,m);
 const attack=(m,factor=1,after=()=>{})=>{
  if(available(m)){const at=liveTime();s.strike(m,at,multiplier*factor,false,false,t=>{if(t.alive)after(t,at);},false,undefined,{skill:true});}
 };
 const after=(delay,fn)=>s.schedule(now+delay,()=>{
  if(h.hp<=0||isMonsterStunned(h,liveTime()))return;
  fn(liveTime());
 });
 const front=(range,arc,cap)=>{
  return s.monsters.filter(m=>dist(m,h)<=range&&angleDiff(facing,Math.atan2(m.y-h.y,m.x-h.x))<=arc&&available(m))
   .sort((a,b)=>dist(h,a)-dist(h,b)).slice(0,cap);
 };
 const path=(range,width,cap)=>{
  const u=Math.cos(facing),v=Math.sin(facing);
  return s.monsters.filter(m=>{const x=m.x-h.x,y=m.y-h.y,along=x*u+y*v;return along>=0&&along<=range&&Math.abs(y*u-x*v)<=width&&available(m);})
   .sort((a,b)=>dist(h,a)-dist(h,b)).slice(0,cap);
 };
 const swing=(color,r=42,advance=22)=>sfx(s,h.x+Math.cos(facing)*advance,h.y+Math.sin(facing)*advance,r,color);
 const delay=Math.round(780*.43);
 if(effect==='warriorIntercept'){
  s.buffs.warriorIntercept={until:now+seconds(v.interceptSeconds),reduction:v.interceptReduction/100,facing};
  s.label(h.x,h.y,cast.skill.name,'#d7eaf6');swing(0xc3deed,34);return;
 }
 if(effect==='warriorRhythm'){
  h.warriorRhythm={until:now+seconds(v.rhythmSeconds),bonus:v.rhythmBonus/100};
  s.label(h.x,h.y,cast.skill.name,'#ffdea2');swing(0xe6ca8c,34);return;
 }
 if(effect==='warriorSecondWind'){
  // Fixed, positive upfront cost and cooldown. No self-discount or charge.
  after(delay,()=>{const before=h.mp;h.mp=Math.min(h.maxMp,h.mp+Math.floor(h.maxMp*v.secondWind/100));s.label(h.x,h.y,'+'+(h.mp-before),'#9fcfff');sfx(s,h.x,h.y,38,0x8bc4e5);s.onChange();});
  return;
 }
 if(effect==='warriorStorm'){
  for(const [i,pct]of [.33,.53,.73].entries())after(Math.round(1050*pct),()=>{
   swing(0xf8d486,55,36);front(RANGE.warriorStorm,.95,5).forEach(m=>attack(m,[.35,.35,.60][i]));
  });
  return;
 }
 after(delay,()=>{
  if(effect==='warriorBreakthrough'){
   warriorDash(h,facing,v.breakthroughTravel,s.scene.world,s.obstacles);
   swing(0xf4c977,48,30);front(104,1.10,4).forEach(m=>attack(m));s.onChange();return;
  }
  if(effect==='warriorEarthSplit'){
   for(const at of [32,72,112,148]){
    const p={x:h.x+Math.cos(facing)*at,y:h.y+Math.sin(facing)*at};
    if(!s.sight(h,p,5))break;sfx(s,p.x,p.y,25,0xbb976a,430);
   }
   path(RANGE.warriorEarthSplit,26,4).forEach(m=>attack(m));return;
  }
  if(effect==='warriorWide'){
   swing(0xf4cc83,54);front(RANGE.warriorWide,1.22,5).forEach(m=>attack(m));return;
  }
  if(!available(target)||dist(h,target)>(RANGE[effect]||104))return;
  if(effect==='warriorLunge'){
   const length=Math.min(v.lungeTravel,Math.max(0,dist(h,target)-51));
   warriorDash(h,facing,length,s.scene.world,s.obstacles);
   if(dist(h,target)<=100)attack(target);swing(0xf2ce87,32);s.onChange();
  }else if(effect==='warriorSweepLow'){
   attack(target,1,(m,at)=>{if(!m.kind?.boss)m.slowUntil=Math.max(m.slowUntil||0,at+seconds(v.slowSeconds));});
   swing(0xe9c58f,33);
  }else if(effect==='warriorInterrupt'){
   attack(target,1,(m,at)=>{
    if(m.kind?.boss||!(m.specialState?.releaseAt>at||m.windup?.at>at))return;
    if((m.warriorInterruptedUntil||0)>at)return;
    cancelMonsterAbility(m);s.cancelWindup(m);
    m.warriorInterruptedUntil=at+3000;m.abilityBlockedUntil=Math.max(m.abilityBlockedUntil||0,at+450);
    m.lastAttackAt=at;m.lastHit=at;
   });
   swing(0xf1ad79,28);
  }
 });
}
