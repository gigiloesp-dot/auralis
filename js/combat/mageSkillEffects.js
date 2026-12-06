import {isMonsterStunned} from './monsterStun.js';
import {MAGE_AREAS as AREA,MAGE_SKILL_RANGES as RANGE,MAGE_SKILL_RELEASE as TIME,mageRankValues,magePassiveRank as passive} from '../skills/mageExpansion.js';

export const mageSelfEffects=new Set(['mageIceStep','mageMirror','mageRenewal','mageAurora']);
export const mageAimedWithoutTarget=new Set(['magePrism']);
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const live=m=>m?.alive&&m.active!==false&&!m.returning;
const ordinary=m=>!m.kind?.boss&&!m.bossType;
const slow=(m,until)=>{if(ordinary(m))m.slowUntil=Math.max(m.slowUntil||0,until);};
export function mageDamageTaken(hero,buffs,amount,now,magic){
 if(hero.classId!=='mage'||amount<=0)return amount;
 let damage=amount*(1-(magic?.02*passive(hero,'insulation'):0));
 if(buffs.mageFrostStep?.until>now)damage*=1-buffs.mageFrostStep.reduction;
 damage=Math.ceil(damage-1e-10);
 const mirror=buffs.mageMirror;
 if(mirror?.until>now&&mirror.capacity>0){
  // Never trivialize a hit: the shield may offset at most half of it.
  const absorbed=Math.min(Math.floor(damage/2),mirror.capacity);
  damage-=absorbed;mirror.capacity-=absorbed;
 }
 return damage;
}
export function mageDamageDealt(hero,buffs,target,amount,now,magic){
 if(hero.classId!=='mage'||!magic||amount<=0)return amount;
 const bonus=.02*passive(hero,'sparkcraft')
  +((target.slowUntil||0)>now?.02*passive(hero,'resonance'):0)
  +(buffs.mageAurora?.until>now?buffs.mageAurora.bonus:0);
 return bonus?Math.round(amount*(1+bonus)):amount;
}
export function clearMageEffects(system){
 for(const prop of ['mageFrostStep','mageMirror','mageAurora'])delete system.buffs[prop];
 for(const item of system.mageMarks||[]){item.destroy?.();}
 system.mageMarks?.clear();
}
function ring(system,point,radius,color,duration,alpha=.16){
 const screen=system.view?.(point.x,point.y),scene=system.scene;
 if(!screen||!scene?.add?.circle||!scene.tweens?.add)return;
 const item=scene.add.circle(screen.x,screen.y,radius,color,alpha).setDepth(system.depth(point.x,point.y));
 if(scene.project)item.setScale?.(1,.5);
 const active=system.mageMarks??=new Set();active.add(item);
 scene.tweens.add({targets:item,alpha:0,duration,onComplete:()=>{if(active.delete(item))item.destroy();}});
}
function beam(system,from,to,color,wide=3){
 const scene=system.scene;
 if(!scene?.add?.graphics||!scene.tweens?.add)return;
 const a=system.view(from.x,from.y),b=system.view(to.x,to.y),image=scene.add.graphics().setDepth(system.depth(to.x,to.y)+7);
 image.lineStyle(wide+5,color,.25).beginPath().moveTo(a.x,a.y-32).lineTo(b.x,b.y-23).strokePath();
 image.lineStyle(wide,0xe2f8ff,.9).beginPath().moveTo(a.x,a.y-32).lineTo(b.x,b.y-23).strokePath();
 const active=system.mageMarks??=new Set();active.add(image);
 scene.tweens.add({targets:image,alpha:0,duration:260,onComplete:()=>{if(active.delete(image))image.destroy();}});
}
export function castMageExpansion(system,cast,target,now,facing=0){
 const h=system.hero,v=mageRankValues(cast.rank),{effect,multiplier}=cast,origin={x:h.x,y:h.y};
 const point=target?{x:target.x,y:target.y}:origin;
 const action=(delay,fn,afterRelease=false)=>system.schedule(now+delay,()=>{
  const at=system.now??now+delay;
  if(h.hp>0&&(afterRelease||!isMonsterStunned(h,at)))fn(at);
 });
 const label=()=>system.label(h.x,h.y,cast.skill.name,'#c7e4ff');
 const find=(center,r,n)=>system.monsters.filter(m=>live(m)&&dist(center,m)<=r&&system.sight(center,m))
  .sort((a,b)=>dist(center,a)-dist(center,b)).slice(0,n);
 const strike=(m,at,scale=1,after=()=>{})=>system.strike(m,at,multiplier*scale,false,false,t=>{if(t.alive)after(t);},true,undefined,{skill:true});
 function area(center,r,at,scale,color,after=()=>{},n=5){
  if(system.safe?.()||!system.sight(origin,center))return;
  ring(system,center,r,color,410,.23);find(center,r,n).forEach(m=>strike(m,at,scale,after));
 }
 if(effect==='mageRune'){
  let armed=false;
  action(TIME.rune,()=>{if(system.safe?.()||!system.sight(origin,point))return;armed=true;ring(system,point,AREA.rune,0xbe86ff,TIME.runeBlast-TIME.rune,.34);});
  action(TIME.runeBlast,at=>{if(armed)area(point,AREA.rune,at,1,0xd18aff);},true);
  return;
 }
 if(effect==='mageVortex'){
  let active=false;
  for(const [i,t] of TIME.vortex.entries())action(t,at=>{
   if(i===0)active=!system.safe?.()&&system.sight(origin,point);
   if(active)area(point,AREA.vortex,at,[.32,.32,.5][i],0xaa9efa);
  },i!==0);
  return;
 }
 if(effect==='mageEclipse'){
  action(250,()=>{if(!system.safe?.()&&system.sight(origin,point))ring(system,point,AREA.eclipse,0x6a6bcb,510,.4);});
  action(TIME.eclipse,at=>area(point,AREA.eclipse,at,1,0xc086ff,()=>{},6));
  return;
 }
 action(TIME.standard,at=>{
  if(effect==='mageIceStep'){
   system.buffs.mageFrostStep={until:at+v.stepMs,reduction:v.stepReduction/100};
   if(!system.safe?.()){
    ring(system,origin,AREA.step,0x79dfff,650,.24);
    find(origin,AREA.step,5).forEach(m=>slow(m,at+v.frostSlowMs));
   }
   label();
  }else if(effect==='mageMirror'){
   const pct=v.mirrorHp+passive(h,'refraction');
   system.buffs.mageMirror={until:at+v.mirrorMs,capacity:Math.max(1,Math.round(h.maxHp*pct/100))};
   ring(system,h,48,0xb6b8ff,480,.3);label();
  }else if(effect==='mageRenewal'){
   const before=h.mp,pct=v.renewalMp+passive(h,'reservoir');
   h.mp=Math.min(h.maxMp,h.mp+Math.round(h.maxMp*pct/100));
   system.label(h.x,h.y,'+'+(h.mp-before),'#93d9ff');system.onChange();
  }else if(effect==='mageAurora'){
   system.buffs.mageAurora={until:at+v.auroraMs,bonus:v.auroraBonus/100};
   ring(system,h,55,0x8be4c4,600,.28);label();
  }else if(effect==='mageGravity'){
   area(point,AREA.gravity,at,1,0x8786db,m=>slow(m,at+v.gravitySlowMs));
  }else if(effect==='magePrism'){
   if(system.safe?.())return;
   const u=Math.cos(facing),w=Math.sin(facing),length=RANGE[effect];
   const end={x:origin.x+u*length,y:origin.y+w*length};
   // Stop the visible ray at the same obstacle that disallows its hits.
   let stop=origin;
   for(let j=1;j<=16;j++){const p={x:origin.x+(end.x-origin.x)*j/16,y:origin.y+(end.y-origin.y)*j/16};if(!system.sight(origin,p))break;stop=p;}
   if(stop!==origin)beam(system,origin,stop,0x72ddff,3);
   system.monsters.filter(m=>{
    const d={x:m.x-origin.x,y:m.y-origin.y},along=d.x*u+d.y*w;
    return live(m)&&along>=0&&along<=length&&Math.abs(d.y*u-d.x*w)<=AREA.prismHalfWidth&&system.sight(origin,m);
   }).sort((a,b)=>dist(origin,a)-dist(origin,b)).slice(0,4).forEach(m=>strike(m,at));
  }else if(effect==='mageChain'){
   if(system.safe?.()||!live(target)||dist(origin,target)>RANGE[effect]||!system.sight(origin,target))return;
   let from=origin,next=target;
   const visited=new Set();
   for(const strength of [1,.67,.47]){
    if(!next)break;
    visited.add(next);beam(system,from,next,0xacb8ff,2);
    strike(next,at,strength);from=next;
    next=system.monsters.filter(m=>live(m)&&!visited.has(m)&&dist(from,m)<=AREA.chainHop&&system.sight(from,m)&&system.sight(origin,m))
     .sort((a,b)=>dist(from,a)-dist(from,b))[0];
   }
  }
 });
}
