import {archerPassiveRank,archerRankValues} from '../skills/archerExpansion.js';
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const awake=m=>m.alive&&m.active!==false;
const major=m=>!!(m.kind?.boss||m.bossType);
const colors={pierce:0xe9df9c,venomArrow:0x9aca63,retreatShot:0xf2cc87,huntMark:0xf0b95b,ricochet:0xb8e0a1,frostBurst:0x83dcf7,veil:0xc2eadc,finishingArrow:0xf2bc71,bindCircle:0x91cf86,emberField:0xf68350};
const hpRatio=m=>m.hp/Math.max(1,m.maxHp);
const reward=(s,m,now)=>{
 const rank=archerPassiveRank(s.hero,'breath');
 if(m.alive||!rank||(s.buffs.archerBreathReady||0)>now)return;
 s.buffs.archerBreathReady=now+4000;s.hero.mp=Math.min(s.hero.maxMp,s.hero.mp+rank);s.onChange();
};
const visual=(s,p,r,c,ms=430)=>{
 if(!s.scene.add?.circle||!s.scene.tweens)return;
 const v=s.view(p.x,p.y),d=s.scene.add.circle(v.x,v.y,r,c,.22).setDepth(s.depth(p.x,p.y)-1);
 if(s.scene.project)d.setScale(1,.52);
 s.scene.tweens.add({targets:d,alpha:0,duration:ms,onComplete:()=>d.destroy()});
};
const ray=(s,a,b,c)=>{
 if(!s.scene.add?.graphics||!s.scene.tweens)return;
 const p=s.view(a.x,a.y),q=s.view(b.x,b.y),g=s.scene.add.graphics().setDepth(s.depth(b.x,b.y)+7);
 g.lineStyle(2,c,.85).lineBetween(p.x,p.y-22,q.x,q.y-22);
 s.scene.tweens.add({targets:g,alpha:0,duration:260,onComplete:()=>g.destroy()});
};
export function archerLineTargets(origin,target,monsters,range,canSee){
 const len=dist(origin,target);if(len<.1)return [target];
 const ux=(target.x-origin.x)/len,uy=(target.y-origin.y)/len;
 const candidates=monsters.filter(awake).map(m=>{
  const x=m.x-origin.x,y=m.y-origin.y;
  return {m,along:x*ux+y*uy,off:Math.abs(-x*uy+y*ux)};
 }).filter(p=>p.along>0&&p.along<=range&&p.off<=24&&canSee(origin,p.m)).sort((a,b)=>a.along-b.along);
 // Preserve manual/auto target if the line was already full before reaching it.
 const picks=candidates.slice(0,3).map(p=>p.m);
 return picks.includes(target)?picks:[...picks.slice(0,2),target];
}
export function archerMarkedDamage(hero,monster,amount,now){
 return hero?.classId==='archer'&&monster.archerMark?.until>now?Math.round(amount*(1+monster.archerMark.bonus)):amount;
}
export function archerVeilDamage(buffs,damage,now){
 const ward=buffs.archerVeil;
 if(!ward||damage<=0||ward.until<=now)return damage;
 delete buffs.archerVeil;
 return Math.ceil(damage*(1-ward.reduction));
}
export function castArcherExpansion(s,cast,target,now,range,retreat){
 const {effect,multiplier,rank}=cast,c=colors[effect],v=archerRankValues(rank),h=s.hero;
 const liveTime=()=>s.now??now;
 const far=m=>dist(h,m)>=220?1+.03*archerPassiveRank(h,'distance'):1;
 const around=(p,r)=>s.monsters.filter(m=>awake(m)&&dist(m,p)<=r&&s.sight(p,m)&&s.sight(h,m));
 const attack=(m,value=multiplier,projectile=true,after=()=>{},direct=true)=>{
  if(!awake(m))return;
  const bonus=direct?far(m):1;
  s.strike(m,liveTime(),typeof value==='function'?t=>value(t)*bonus:value*bonus,false,projectile,t=>{
   if(direct)reward(s,t,liveTime());after(t);
  },false,projectile?c:undefined,{skill:true});
 };
 if(effect==='veil'){
  s.buffs.archerVeil={until:now+5000,reduction:v.wardReduction/100};
  visual(s,h,45,c,750);s.label(h.x,h.y,cast.skill.name,'#d7f0e2');return;
 }
 s.scene.facing=Math.atan2(target.y-h.y,target.x-h.x);
 if(effect==='pierce'){
  const dir=s.scene.facing,end={x:h.x+Math.cos(dir)*range,y:h.y+Math.sin(dir)*range};
  ray(s,h,s.sight(h,end)?end:target,c);
  archerLineTargets(h,target,s.monsters,range,(a,b)=>s.sight(a,b)).forEach((m,i)=>attack(m,multiplier*[1,.70,.48][i],false));
 }else if(effect==='venomArrow'){
  attack(target,multiplier,true,t=>{
   if(!t.alive)return;
   const at=liveTime(),damage=Math.max(2,Math.round(s.damage(multiplier*v.poisonPerTick,false,at,false,true).damage));
   if(!t.poison||t.poison.until<=at||t.poison.damage<=damage)t.poison={damage,next:at+1000,until:at+v.poisonSeconds*1000,ticks:v.poisonSeconds};
   visual(s,t,37,c);
  });
 }else if(effect==='retreatShot'){
  attack(target);retreat(v.retreat);visual(s,h,30,c);
 }else if(effect==='huntMark'){
  attack(target,multiplier,true,t=>{
   if(t.alive)t.archerMark={until:liveTime()+v.markSeconds*1000,bonus:v.markBonus/100};
   visual(s,t,48,c,660);
  });
 }else if(effect==='ricochet'){
  attack(target,multiplier,true,first=>{
   const used=new Set([first]);let previous=first;
   for(const factor of [.64,.42]){
    const next=around(previous,108).filter(m=>!used.has(m)).sort((a,b)=>dist(a,previous)-dist(b,previous))[0];
    if(!next)break;
    ray(s,previous,next,c);attack(next,multiplier*factor,false,undefined,false);used.add(next);previous=next;
   }
  });
 }else if(effect==='frostBurst'){
  attack(target,multiplier,true,t=>{
   const until=liveTime()+v.slowSeconds*1000;visual(s,t,85,c);
   for(const m of around(t,85)){
    m.slowUntil=Math.max(m.slowUntil||0,until);
    if(m!==t)attack(m,multiplier*.38,false,undefined,false);
   }
  });
 }else if(effect==='finishingArrow'){
  attack(target,t=>multiplier*(hpRatio(t)<.30?1+v.finishBonus/100:1),true,t=>visual(s,t,38,c,290));
 }else if(effect==='bindCircle'){
  attack(target,multiplier,true,t=>{
   visual(s,t,110,c);
   for(const m of around(t,110)){
    if(m!==t&&!major(m))s.move(m,t.x,t.y,v.pull);
    if(!major(m))m.slowUntil=Math.max(m.slowUntil||0,liveTime()+1500);
   }
  });
 }else if(effect==='emberField'){
  const point={x:target.x,y:target.y};
  visual(s,point,104,c,2200);
  for(let i=0;i<3;i++)s.schedule(now+350+i*1000,()=>{
   visual(s,point,104,c,370);
   for(const m of around(point,104))attack(m,multiplier*.40,false,undefined,false);
  });
 }
}
