import {blocksPoint} from './geometry.js';
import {isMonsterStunned} from './monsterStun.js';
import {cancelMonsterAbility} from '../monsters/movementProfiles.js';
import {CANNONEER_AREAS as AREA,CANNONEER_RELEASE as TIME,CANNONEER_SKILL_RANGES as RANGE,cannoneerRankValues,cannoneerPassiveRank as passive} from '../skills/cannoneerExpansion.js';

export const cannoneerSelfEffects=new Set(['guard','rage','cannonSteamStep','cannonCinders','cannonAnchor','cannonOverheat','cannonPatch']);
export const cannoneerAimedWithoutTarget=new Set(['cone','cannonThunder','cannonForgeWave']);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const active=m=>m?.alive&&m.active!==false&&!m.returning;
const ordinary=m=>!!m&&!m.kind?.boss&&!m.kind?.bossType&&!m.bossType;
const originOf=({x,y})=>({x,y});

export const cannoneerHeatBonus=(hero,now)=>hero?.classId==='cannoneer'&&hero.cannoneerHeat?.until>now?hero.cannoneerHeat.bonus:0;
export const cannoneerMissChance=(hero,base,moving)=>Math.max(0,base-(moving?0:.01*passive(hero,'sighting')));
export function cannoneerEnemySpeed(system,m,speed,now){
 const zone=system.buffs.cannonAnchor;
 return ordinary(m)&&zone?.until>now&&distance(m,zone)<=AREA.anchor&&system.sight(zone,m)?speed*zone.multiplier:speed;
}
export function cannoneerEvades(system,source,now,random=Math.random){
 if(system.hero.classId!=='cannoneer'||!source)return false;
 const buffs=system.buffs,cinders=buffs.cannonCinders,step=buffs.cannonSteamStep;
 const miss=ordinary(source)&&cinders?.until>now&&distance(source,cinders)<=AREA.cinders&&system.sight(cinders,source)?cinders.miss:0;
 const dodge=step?.until>now?step.dodge:0;
 return (miss||dodge)?random()<1-(1-miss)*(1-dodge):false;
}
export function cannoneerDamageTaken(hero,buffs,amount,now,periodic=false){
 if(hero.classId!=='cannoneer'||amount<=0)return amount;
 let damage=periodic?Math.ceil(amount*(1-.03*passive(hero,'skin'))-1e-10):amount;
 for(const shield of [buffs.cannonPatch,buffs.cannonRivet]){
  if(!(shield?.until>now)||shield.capacity<=0)continue;
  const absorbed=Math.min(shield.capacity,damage);shield.capacity-=absorbed;damage-=absorbed;
 }
 const r=passive(hero,'rivet');
 if(r&&damage>0&&hero.hp-damage>0&&hero.hp-damage<=hero.maxHp*.30&&(buffs.cannonRivetReady||0)<=now){
  buffs.cannonRivet={capacity:Math.max(1,Math.round(hero.maxHp*(.03+.01*r))),until:now+3400};
  buffs.cannonRivetReady=now+35000;
 }
 return damage;
}
export function cannoneerBoostForMark(hero,buffs,target,now){
 const mark=buffs.cannonBeacon;return mark?.target===target&&mark.until>now?1+mark.bonus+.02*passive(hero,'echo'):1;
}
export function clearCannoneerEffects(system){
 delete system.hero.cannoneerHeat;delete system.hero.cannoneerAnchor;
 for(const k of ['cannonCinders','cannonAnchor','cannonSteamStep','cannonPatch','cannonBeacon','cannonRivet','cannonRivetReady'])delete system.buffs[k];
 for(const item of system.cannoneerFx||[])item.destroy?.();
 system.cannoneerFx?.clear();
}
function fade(system,item,duration){
 const active=system.cannoneerFx??=new Set();active.add(item);
 system.scene.tweens.add({targets:item,alpha:0,duration,onComplete:()=>{if(active.delete(item))item.destroy?.();}});
}
function ring(system,point,radius,color,duration,alpha=.18){
 if(!system.scene?.add?.circle||!system.scene.tweens?.add)return;
 const p=system.view(point.x,point.y),item=system.scene.add.circle(p.x,p.y,radius,color,alpha).setDepth(system.depth(point.x,point.y)-1);
 if(system.scene.project)item.setScale?.(1,.5);
 fade(system,item,duration);
}
function beam(system,from,to,color,width=4,height=28){
 if(!system.scene?.add?.graphics||!system.scene.tweens?.add)return;
 const a=system.view(from.x,from.y),b=system.view(to.x,to.y),g=system.scene.add.graphics().setDepth(system.depth(to.x,to.y)+7);
 g.lineStyle(width+5,color,.34).beginPath().moveTo(a.x,a.y-height).lineTo(b.x,b.y-height).strokePath();
 g.lineStyle(width,color,.92).beginPath().moveTo(a.x,a.y-height).lineTo(b.x,b.y-height).strokePath();
 fade(system,g,330);
}
export function steamStep(hero,facing,length,{world,obstacles=[]}={}){
 const x0=hero.x,y0=hero.y,angle=facing+Math.PI/2,dx=Math.cos(angle),dy=Math.sin(angle);
 if(!Number.isFinite(angle)||!Number.isFinite(length)||length<=0)return 0;
 let i=0;
 while(i<length){
  const next=Math.min(i+3,length),x=x0+dx*next,y=y0+dy*next;
  if((world?.isWalkable&&!world.isWalkable(x,y,12))||obstacles.some(o=>blocksPoint(o,x,y,12)))break;
  hero.x=x;hero.y=y;i=next;
 }
 return i;
}

export function castCannoneerSkill(system,cast,target,now,facing=0){
 const h=system.hero,point=target?originOf(target):originOf(h),origin=originOf(h),v=cannoneerRankValues(cast.rank),{effect,multiplier,duration}=cast;
 const color=0xffa66c,light=0xe6b679,blue=0x9bd6db;
 const after=(delay,fn)=>system.schedule(now+delay,()=>{
  const at=Math.max(now+delay,system.now??0);
  if(h.hp>0&&!isMonsterStunned(h,at))fn(at);
 });
 const label=()=>system.label(h.x,h.y,cast.skill.name,'#ffd3a0');
 const visible=m=>active(m)&&system.sight(h,m)&&system.sight(origin,m);
 const ordered=(mobs,center=origin)=>mobs.sort((a,b)=>distance(a,center)-distance(b,center));
 const strike=(m,at,scale=1,onHit=()=>{},magic=false,projectile=false)=>{
  if(system.safe?.()||!visible(m))return;
  const power=t=>multiplier*scale*cannoneerBoostForMark(h,system.buffs,t,system.now??at);
  system.strike(m,at,power,false,projectile,t=>{
   if(system.buffs.cannonBeacon?.target===t)delete system.buffs.cannonBeacon;
   if(t.alive)onHit(t);
  },magic,undefined,{skill:true});
 };
 const area=(center,r,at,scale,shade,hit=()=>{},cap=8)=>{
  if(system.safe?.()||!system.sight(origin,center))return;
  ring(system,center,r,shade,470,.26);
  ordered(system.monsters.filter(m=>visible(m)&&distance(m,center)<=r&&system.sight(center,m)),center)
   .slice(0,cap).forEach(m=>strike(m,at,scale,hit));
 };
 const line=(range,half,at,shade,onHit,cap=5)=>{
  if(system.safe?.())return;
  const dx=Math.cos(facing),dy=Math.sin(facing);let stop=0;
  for(let i=1;i<=24;i++){const j=i*range/24;if(!system.sight(origin,{x:origin.x+dx*j,y:origin.y+dy*j}))break;stop=j;}
  if(stop)beam(system,origin,{x:origin.x+dx*stop,y:origin.y+dy*stop},shade,half*.28,12);
  ordered(system.monsters.filter(m=>{
   const x=m.x-origin.x,y=m.y-origin.y,along=x*dx+y*dy;
   return along>=0&&along<=range&&Math.abs(x*dy-y*dx)<=half&&visible(m);
  })).slice(0,cap).forEach(m=>strike(m,at,1,onHit));
 };
 if(effect==='charged'){
  label();
  after(TIME.charged,at=>area(point,AREA.charged,at,1.3,color,m=>{
   if(!ordinary(m))return;
   const a=distance(m,point)>.1?Math.atan2(m.y-point.y,m.x-point.x):facing;
   system.move(m,m.x+Math.cos(a)*60,m.y+Math.sin(a)*60,60);
  }));
  return;
 }
 if(effect==='meteor'||effect==='cannonHeart'){
  const meteor=effect==='meteor',radius=meteor?AREA.meteor:AREA.heart,delay=meteor?TIME.meteor:TIME.heart;
  if(!system.safe?.()&&system.sight(origin,point))ring(system,point,radius,meteor?color:0xe69651,delay,.22);
  after(delay,at=>area(point,radius,at,1,meteor?color:0xe9a64e,m=>{if(meteor&&ordinary(m))m.stunUntil=Math.max(m.stunUntil||0,at+800);}));
  return;
 }
 // The original guard and powder buffs took effect on button press.
 // Keep that timing for old characters; only their visible gesture is delayed.
 if(effect==='guard'||effect==='rage'){
  system.buffs[effect]=now+duration;
  if(effect==='guard'){
   system.buffs.guardRank=cast.rank;system.buffs.guardCharges=1+Math.floor(cast.rank/2);
  }else system.buffs.powder=now+duration;
  after(TIME.standard,()=>{ring(system,h,effect==='guard'?53:51,effect==='guard'?light:color,400);label();});
  return;
 }
 after(TIME.standard,at=>{
  if(effect==='cone'){
   const inCone=m=>Math.abs(Math.atan2(Math.sin(Math.atan2(m.y-origin.y,m.x-origin.x)-facing),Math.cos(Math.atan2(m.y-origin.y,m.x-origin.x)-facing)))<.60;
   ordered(system.monsters.filter(m=>visible(m)&&distance(m,origin)<=RANGE.cone&&inCone(m)))
    .slice(0,6).forEach(m=>strike(m,at,1,()=>{},false,true));
  }else if(effect==='cannonRicochet'){
   if(system.safe?.()||!visible(target)||distance(origin,target)>RANGE[effect])return;
   const second=ordered(system.monsters.filter(m=>m!==target&&visible(m)&&distance(m,target)<=AREA.ricochet&&system.sight(target,m)),target)[0];
   beam(system,origin,target,light);strike(target,at,1,()=>{},true);
   if(second){beam(system,target,second,light,3);strike(second,at,.62,()=>{},true);}
  }else if(effect==='cannonSteamStep'){
   steamStep(h,facing,v.steamDistance,{world:system.scene?.world,obstacles:system.obstacles});
   system.buffs.cannonSteamStep={until:at+v.steamMs,dodge:v.steamEvade};
   ring(system,origin,48,0xb7d3c8,430);label();system.onChange?.();
  }else if(effect==='cannonCinders'){
   system.buffs.cannonCinders={...origin,until:at+v.cindersMs,miss:v.cinderMiss};
   ring(system,origin,AREA.cinders,0x927c66,v.cindersMs,.32);label();
  }else if(effect==='cannonBeacon'){
   if(system.safe?.()||!visible(target)||distance(origin,target)>RANGE[effect])return;
   system.buffs.cannonBeacon={target,until:at+v.beaconMs,bonus:v.beaconBonus};
   ring(system,target,27,light,560,.33);label();
  }else if(effect==='cannonAnchor'){
   const anchor={...origin,until:at+v.anchorMs,multiplier:v.anchorSlow};
   system.buffs.cannonAnchor=anchor;h.cannoneerAnchor=anchor;
   ring(system,origin,AREA.anchor,light,v.anchorMs,.25);label();
  }else if(effect==='cannonThunder'){
   line(RANGE[effect],AREA.thunderWidth,at,blue,m=>{
    if(!ordinary(m))return;
    if(m.specialState||m.windup){cancelMonsterAbility(m);system.cancelWindup?.(m);}
    m.abilityBlockedUntil=Math.max(m.abilityBlockedUntil||0,at+450);
   });
  }else if(effect==='cannonOverheat'){
   h.cannoneerHeat={until:at+v.overheatMs,bonus:v.overheatBonus};
   ring(system,h,47,color,430);label();
  }else if(effect==='cannonPatch'){
   system.buffs.cannonPatch={until:at+v.patchMs,capacity:Math.max(1,Math.round(h.maxHp*v.patchHp))};
   ring(system,h,49,light,420);label();
  }else if(effect==='cannonForgeWave'){
   line(RANGE[effect],AREA.waveWidth,at,color,m=>{if(ordinary(m))m.slowUntil=Math.max(m.slowUntil||0,at+v.waveSlowMs);});
  }
 });
}
