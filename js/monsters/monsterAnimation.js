import {ACTOR_DIRECTIONS} from '../assets/actorArt.js';
import {projectAngle} from '../world/projection.js';

const TAU=Math.PI*2;
const clamp=t=>Math.max(0,Math.min(1,t));
const ease=t=>{t=clamp(t);return t*t*(3-2*t);};
const out=t=>1-(1-clamp(t))**3;
// Distance per stride, lift, sway, lunge reach, recoil, fall time, fall style.
// The short-cycle six/eight-legged gait is deliberately different from a
// quadruped gallop, a giant's weight transfer and a hovering spirit.
const anatomy=Object.freeze({
 wolf:[31,3.8,.045,12,5,740,'fold'],
 boar:[39,2.4,.032,17,4,850,'spill'],
 bear:[53,3.2,.085,10,5,1050,'fold'],
 raider:[44,2.2,.040,7,6,820,'topple'],
 skeleton:[39,2.8,.075,9,7,770,'topple'],
 orc:[49,2.9,.062,12,6,930,'topple'],
 snake:[31,.75,.104,16,6,810,'coil'],
 spider:[26,1.0,.030,10,5,770,'fold'],
 scarab:[31,1.0,.051,12,4,880,'spill'],
 bat:[33,6.0,.058,15,7,890,'drop'],
 gargoyle:[58,5.0,.093,12,6,1030,'drop'],
 ghost:[57,5.1,.048,8,4,950,'dissolve'],
 elemental:[49,4.2,.080,6,5,920,'dissolve'],
 golem:[67,2.4,.060,10,3,1110,'collapse'],
 sentinel:[64,2.8,.050,10,4,1070,'collapse'],
 treant:[65,3,.073,8,4,1120,'topple'],
});
const fallback={heavy:'golem',winged:'bat',hover:'ghost',crawler:'spider',serpent:'snake',quadruped:'wolf',biped:'orc'};
const swings=Object.freeze({
 bite:[1,1,.05],pounce:[1.28,1.2,.14],charge:[1.35,.55,.09],dive:[1.2,.7,.25],
 cleave:[.79,.65,.26],sweep:[.85,.85,.32],slam:[.31,1.48,.10],stomp:[.24,1.52,.08],
 hammer:[.51,1.62,.12],quake:[.27,1.45,.09],doubleQuake:[.28,1.53,.10],faultLines:[.37,1.22,.13],
 shot:[-.39,.52,.06],venom:[.46,.63,.11],fan:[-.31,.84,.12],volley:[-.42,.76,.14],
 web:[.32,.56,.11],boulders:[-.34,1.26,.14],rockfall:[-.20,1.30,.16],burrow:[.77,-1.27,.14],
 haunt:[.38,1.10,.12],blink:[-.34,1.08,.22],frost:[.24,1.08,.20],roots:[.16,.65,.14],guard:[0,.12,.02]
});
const frames=Object.fromEntries(['idle','run-a','run-b','attack','hurt','death'].map(bank=>[bank,ACTOR_DIRECTIONS.map(dir=>bank+'/'+dir)]));
const signature=id=>{
 let hash=2166136261;
 for(let i=0;i<id.length;i++)hash=Math.imul(hash^id.charCodeAt(i),16777619);
 return (hash>>>0)/4294967296;
};
export function monsterMotionProfile(kind={},descriptor={},movement={}){
 const baseFamily=anatomy[kind.family]?kind.family:fallback[movement.locomotion]||'orc';
 const identity=(kind.boss?descriptor.id:null)||kind.speciesId||descriptor.speciesId||descriptor.plannedSpeciesId||descriptor.type||baseFamily;
 const family=identity==='desert-species-000'?'spider':identity==='desert-species-001'?'treant':baseFamily;
 const [stride,lift,sway,reach,recoil,deathMs,fall]=anatomy[family],variant=signature(identity);
 const rate=.92+variant*.16;
 return {family,identity,variant,stride:stride*rate,lift:lift*rate,sway:sway/rate,reach:reach/rate,recoil:recoil*rate,deathMs:Math.round((deathMs+(kind.boss?115:0))*rate),fall,flight:movement.movement==='flight',elevation:movement.elevation||0};
}
export function createMonsterAnimation(m,descriptor,movement){
 const profile=monsterMotionProfile(m.kind,descriptor,movement);
 return {profile,phase:(m.phase||0)+profile.variant*TAU,impactAt:-Infinity,impactHeading:null,style:null,pose:{}};
}
export function markMonsterAnimationAttack(m,now,style,heading=null){
 const anim=m.animation;
 if(anim){anim.impactAt=now;anim.style=style;anim.impactHeading=heading;}
}
export function resetMonsterAnimation(m){
 const {animation:a}=m;if(!a)return;
 a.phase=(m.phase||0)+a.profile.variant*TAU;a.impactAt=-Infinity;a.style=null;a.impactHeading=null;
}
export function monsterDeathDuration(m){return m.animation?.profile.deathMs||850;}

// Sample by the game clock (never the wall clock or accumulated frame count).
// The caller passes a persistent scratch object, even on crowded maps.
export function sampleMonsterMotion(p,state,progress,phase,heading,ability,drawn,outPose={}){
 const t=clamp(progress),sin=Math.sin,dir=Math.cos(heading),vertical=sin(heading);
 let bank='idle',dx=0,dy=0,sx=1,sy=1,angle=0,alpha=1,shadowScale=1,shadowFade=1,limb=0;
 if(state==='run'){
  bank=sin(phase)>=0?'run-a':'run-b';
  const gait=sin(phase),step=sin(phase*2);
  if(p.family==='snake'){
   angle=p.sway*gait;dx=-vertical*gait*2.6;dy=p.lift*step;sx=1+.07*gait;sy=1-.045*gait;
  }else if(p.flight){
   dy=-p.lift*step;angle=p.sway*gait;sy=1+.028*step;
  }else{
   // Feet use the measured planted point for each drawn key pose.
   dy=-p.lift*Math.max(0,Math.abs(gait)-.32);angle=p.sway*step;
   sy=1-((p.family==='golem'||p.family==='sentinel') ? .035 : .024)*Math.max(0,-step);
  }
  limb=1;
 }else if(state==='idle'){
  dy=p.flight?sin(phase)*p.lift*.46:0;
  sy=1+sin(phase)*.012;angle=(p.flight||p.family==='snake')?sin(phase)*p.sway*.36:0;
 }else if(state==='windup'||state==='attack'){
  const shape=swings[ability]||swings.bite;
  const wind=state==='windup';
  // Windup holds clearly; contact pose releases into a short follow-through.
  const anticipation=wind?ease(t):0;
  const impact=wind?0:(1-ease(t))*(.84+.16*ease(t*5));
  const shove=wind?-p.reach*.38*anticipation:p.reach*shape[0]*impact;
  dx=dir*shove;dy=vertical*shove*.64;
  dy+=(wind?p.elevation*.045*anticipation:-p.lift*shape[1]*impact);
  sy=1-(wind?.15*anticipation:.10*shape[1]*impact);
  sx=1+(wind?.075*anticipation:.10*impact);
  angle=(Math.abs(dir)>.12?dir:vertical*.5)*(wind?-shape[2]*anticipation:shape[2]*impact);
  if(ability==='guard'||(wind?t>.42:t<.78))bank='attack';
  limb=wind?-.6*anticipation:.7*impact;
 }else if(state==='hurt'){
  bank=drawn.hurt?'hurt':'idle';
  const jolt=sin(t*Math.PI)*(1-t*.58);
  dx=-dir*p.recoil*jolt;dy=-vertical*p.recoil*jolt*.5;
  angle=-dir*.15*jolt;sy=1-.11*jolt;sx=1+.06*jolt;
  limb=-jolt*.7;
 }else if(state==='death'){
  const sink=ease((t-.10)/.60),settle=ease((t-.67)/.33);
  // Blend the authored hurt silhouette into the authored landing silhouette,
  // instead of flashing the completed corpse or dropping it in one frame.
  const landing=t>=.25;
  bank=landing&&drawn.death?'death':drawn.hurt?'hurt':'idle';
  if(p.fall==='dissolve'){
   dy=-12*sink;angle=dir*.22*sink;sy=1+.12*sink;sx=1-.27*sink;
   dx=-dir*9*sink;alpha=1-ease((t-.16)/.84);shadowScale=1-.54*sink;
  }else if(p.fall==='drop'){
   dy=p.elevation*out(t/.54);dx=dir*15*sink;
   angle=(dir<0?-1:1)*(.35*sink+(drawn.death?0:.66*sink));sy=1-.22*sink;
   shadowScale=1+.28*sink;alpha=1-settle;
  }else{
   const fall=p.fall==='spill'?.54:p.fall==='topple'?.60:p.fall==='collapse'?.25:p.fall==='coil'?.30:.23;
   angle=(dir<0?-1:1)*(fall*(drawn.death?.28:1)+(drawn.death?0:.43))*sink;
   sy=1-(p.fall==='collapse'?.39:p.fall==='coil'?.28:.30)*sink;
   sx=1+(p.fall==='fold'?.09:.18)*sink;
   dx=(p.fall==='spill'?dir:-dir)*p.recoil*sink*1.6;
   dy=-(p.fall==='collapse'?2:1.6)*sin(Math.PI*sink);
   shadowScale=1+.25*sink;alpha=1-settle;
  }
  limb=-sink;
  shadowFade=alpha;
 }
 return Object.assign(outPose,{bank,dx,dy,sx,sy,angle,alpha,shadowFade,shadowScale,limb});
}

export function paintMonsterAnimation(m,now,point,depth,travel=0,tactic=null){
 const a=m.animation, p=a.profile, sprite=m.painted?.sprite, entry=m.painted?.entry;
 if(sprite&&a.entry!==entry){a.entry=entry;a.hurt=!!entry.poseBanks?.includes('hurt');a.death=!!entry.poseBanks?.includes('death');}
 let heading=m.facing||0,state='idle',progress=0,style;
 if(!m.alive){state='death';progress=1-(m.dyingUntil-now)/p.deathMs;}
 else if(m.hurtUntil>now){state='hurt';progress=1-(m.hurtUntil-now)/180;}
 else{
  // Visuals are observers: impact and windup times belong to the simulation.
  const special=m.specialState,giant=m.giantEncounter?.attack,windup=m.windup;
  const pending=giant?.events.find(e=>!e.fired);
  if(now-a.impactAt<320){
   state='attack';progress=(now-a.impactAt)/320;style=a.style;heading=a.impactHeading??heading;
  }else if(special||pending||windup||tactic?.startsWith('guard')){
   state='windup';style=special?.ability||giant?.name||windup?.effect||'guard';
   const target=special?.target||giant?.aim||windup;
   if(target)heading=Math.atan2(target.y-m.y,target.x-m.x);
   const from=special?m.lastAbilityAt:pending?pending.at-giant.windup:windup?m.lastSlam:now-50;
   const until=special?.releaseAt??pending?.at??windup?.at??now+100;
   progress=1-(until-now)/Math.max(1,until-from);
   if(pending&&giant.events[0]!==pending)progress=1-(until-now)/Math.max(1,pending.offset-giant.events[0].offset);
  }else if(travel>.01){a.phase=(a.phase+Math.min(travel,15)/p.stride*TAU)%TAU;state='run';}
 }
 const screenAngle=projectAngle(heading),pos=(Math.round(screenAngle/(Math.PI/4))+8)%8;
 const phase=state==='idle'?now*(p.flight?.006:.003)+a.phase:a.phase;
 const pose=sampleMonsterMotion(p,state,progress,phase,screenAngle,style,a,a.pose);
 const base=m.kind.visualScale||(m.kind.boss?1.45:1);
 if(sprite){
  const frame=frames[pose.bank][pos];
  if(sprite.frame.name!==frame){
   sprite.setFrame(frame);
   sprite.setOrigin(.5,(entry.footlines?.[frame]??entry.baselines?.[pose.bank]??225)/(entry.frameHeight||256));
  }
  if(a.tintState!==state||a.tintStyle!==style){
   if(state==='hurt')sprite.setTint(0xffc7b5);
   else if(state==='windup'&&(style==='haunt'||style==='blink'||style==='frost'))sprite.setTint(0xc9e8ff);
   else if(Number.isInteger(m.kind.bodyTint))sprite.setTint(m.kind.bodyTint);
   else sprite.clearTint();
   a.tintState=state;a.tintStyle=style;
  }
  m.painted.currentFrame=frame;m.painted.poseBank=pose.bank;m.painted.directionAngle=screenAngle;
 }
 m.body.alpha=pose.alpha;
 m.body.rotation=pose.angle;
 m.body.scaleX=(sprite?1:Math.cos(heading)<0?-1:1)*base*pose.sx;
 m.body.scaleY=base*pose.sy;
 m.body.setPosition(point.x+pose.dx*base,point.y-p.elevation+pose.dy*(state==='death'&&p.fall==='drop'?1:base)).setDepth(depth);
 m.shadow.scaleX=(p.flight?.72:1)*pose.shadowScale;
 m.shadow.alpha=(p.flight?.24:.35)*pose.shadowFade;
 m.shadow.setPosition(point.x,point.y+5).setDepth(depth-1);
 a.state=state;
 return pose;
}
