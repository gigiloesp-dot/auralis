/** Approved Auralis concept parts over the registered Swordsman sockets.
 * Entire wardrobe uses one immutable texture. Updating a pose only changes
 * image position, rotation and scale: no Canvas, texture upload or tint by rarity.
 */
import {swordsmanArmorFrames} from './swordsmanArmorFrames.js';
import {SWORDSMAN_TIER_KEY,swordsmanTier,swordsmanTierArtIcon} from './SwordsmanTierProfile.js';

export const SWORDSMAN_ARMOR_SLOTS=Object.freeze(['chest','pants','boots','gloves']);
const COLS={chest:0,pants:1,gloves:2,boots:3};
const SLOT_PARTS={
 chest:['chest','shoulder-left','shoulder-right'],
 pants:['waist','thigh-left','thigh-right','shin-left','shin-right'],
 boots:['calf-left','calf-right','boot-left','boot-right'],
 gloves:['bracer-left','bracer-right'],
};
const DEPTH={e:'right',se:'right',s:'left',sw:'left',w:'left',nw:'left',n:'right',ne:'right'};
const LEFT_FACING=new Set(['w','nw','sw']);
const SIDE_VIEW=new Set(['w','e']);
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const between=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
const toSegment=(a,b)=>{const theta=angle(a,b);return dist(a,b)<.3?0:theta-Math.PI/2;};
export function swordsmanArmorTier(item,slot){
 return Object.hasOwn(COLS,slot)?swordsmanTier(item,slot):0;
}
export function swordsmanArmorIcon(item,definition,classId){
 if(classId!=='warrior')return null;
 const slot=definition?.slot,t=swordsmanArmorTier(item,slot);
 if(!t)return null;
 return {theme:'warrior',key:'tier-'+t+'-'+slot,shape:swordsmanTierArtIcon(t,COLS[slot])};
}
export function registerSwordsmanArmorFrames(textures){
 if(!textures?.exists(SWORDSMAN_TIER_KEY))return false;
 const texture=textures.get(SWORDSMAN_TIER_KEY);
 for(const [tier,frames]of swordsmanArmorFrames.entries())for(const [part,box]of Object.entries(frames)){
  const name='armor/'+(tier+1)+'/'+part;
  if(!texture.has(name))texture.add(name,0,...box);
 }
 return true;
}
export class SwordsmanTierWardrobe{
 constructor(scene,front,entry,hero){
  this.scene=scene;this.front=front;this.hero=hero;
  this.scale=entry.scale;this.eligible=!!entry.refreshWarrior;
  this.nodes={};this.active=new Set();this.ready=false;
  this.bodyLayer=null;this.bracerLayer=null;
 }
 canFit(slot){
  return this.eligible&&!!swordsmanArmorTier(this.hero.equipment?.[slot],slot)&&this.scene.textures.exists(SWORDSMAN_TIER_KEY);
 }
 getImages(){return Object.values(this.nodes);}
 image(nodeKey,tier,part,layer){
  const frame='armor/'+tier+'/'+part;
  let n=this.nodes[nodeKey];
  if(!n){n=this.nodes[nodeKey]=this.scene.add.image(0,0,SWORDSMAN_TIER_KEY,frame);layer.add(n);}
  else if(n.frame.name!==frame)n.setFrame(frame);
  return n;
 }
 place(nodeKey,tier,part,layer,point,width,height,rotation=0,ox=.5,oy=.5,mirror=false,rear=false){
  const n=this.image(nodeKey,tier,part,layer);
  n.setOrigin(ox,oy).setPosition(point.x,point.y).setDisplaySize(Math.max(1,width),Math.max(1,height))
   .setRotation(rotation).setFlipX(mirror).setVisible(true);
  if(this.tint!==null)n.setTint(this.tint);
  else if(rear)n.setTint(0xd0c6c1);else n.clearTint();
  this.visibleParts++;
  return n;
 }
 update(direction,a,body){
  this.active.clear();this.visibleParts=0;
  if(!a||!SWORDSMAN_ARMOR_SLOTS.some(slot=>this.canFit(slot))) {
   for(const n of this.getImages())if(n.visible)n.setVisible(false);
   return this.active;
  }
  if(!this.ready)this.ready=registerSwordsmanArmorFrames(this.scene.textures);
  if(!this.ready)return this.active;
  if(!this.bodyLayer){
   this.bodyLayer=this.scene.add.container(0,0);
   this.bracerLayer=this.scene.add.container(0,0);
   this.front.add([this.bodyLayer,this.bracerLayer]);
  }
  const sc=this.scale,nearSide=DEPTH[direction]||'left',farSide=nearSide==='left'?'right':'left';
  const narrow=SIDE_VIEW.has(direction),toLeft=LEFT_FACING.has(direction),rear=direction.startsWith('n');
  this.tint=body?.isTinted?body.tintTopLeft:null;
  // Source plates are photographed at 3/4; point their long axis at the
  // live limb, and project the same view tighter in strict profile.
  const sides=[farSide,nearSide];
  for(const slot of SWORDSMAN_ARMOR_SLOTS){
   const tier=swordsmanArmorTier(this.hero.equipment?.[slot],slot);
   if(!tier){for(const id of SLOT_PARTS[slot])this.nodes[id]?.setVisible(false);continue;}
   this.active.add(slot);
   if(slot==='chest'){
    const n=a.neck,h=a.hips,span=dist(a.leftShoulder,a.rightShoulder),angle=toSegment(n,h);
    const length=dist(n,h)+13*sc,width=narrow?44*sc:clamp(span+25*sc,55*sc,79*sc);
    const c=between(n,h,.12);
    this.place('chest',tier,'torso',this.bodyLayer,c,width,length,angle,.5,.13,toLeft,rear);
    for(const side of sides){
     const sh=a[side+'Shoulder'],e=a[side+'Elbow'],near=side===nearSide;
     const center=between(sh,e,.19),m=near?1:.86;
     this.place('shoulder-'+side,tier,near?'nearShoulder':'farShoulder',this.bodyLayer,center,
      (narrow&&!near?26:34)*sc*m,32*sc*m,toSegment(sh,e),.5,.32,
      side==='left'?!toLeft:toLeft,rear||!near);
    }
   }else if(slot==='pants'){
    const span=dist(a.rightHip,a.leftHip),axis=toSegment(a.neck,a.hips);
    const center=between(a.neck,a.hips,.9);
    this.place('waist',tier,'waist',this.bodyLayer,center,
     narrow?38*sc:clamp(span+30*sc,39*sc,59*sc),23*sc,axis,.5,.4,toLeft,rear);
    for(const side of sides){
     const hip=a[side+'Hip'],k=a[side+'Knee'],ankle=a[side+'Ankle'],near=side===nearSide;
     const legWidth=(near?29:26)*sc,mirror=side==='right'?toLeft:!toLeft;
     this.place('thigh-'+side,tier,'thigh',this.bodyLayer,hip,legWidth,dist(hip,k)+13*sc,toSegment(hip,k),.5,.15,mirror,rear||!near);
     this.place('shin-'+side,tier,'shin',this.bodyLayer,k,legWidth*.81,dist(k,ankle)+10*sc,toSegment(k,ankle),.5,.14,mirror,rear||!near);
    }
   }else if(slot==='boots'){
    for(const side of sides){
     const k=a[side+'Knee'],ankle=a[side+'Ankle'],foot=a[side+'Foot'],near=side===nearSide;
     const m=near?1:.90,mirror=side==='left'?!toLeft:toLeft;
     this.place('calf-'+side,tier,'calf',this.bodyLayer,between(k,ankle,.68),
      28*sc*m,Math.max(14*sc,dist(k,ankle)*.63),toSegment(k,ankle),.5,.46,mirror,rear||!near);
     // Neutral art toe runs left, hence PI from its longitudinal axis.
     const footAngle=dist(ankle,foot)<sc*4?0:angle(ankle,foot)+(mirror?0:Math.PI);
     this.place('boot-'+side,tier,'foot',this.bodyLayer,ankle,
      Math.max(26*sc,dist(ankle,foot)*1.28)*m,20*sc*m,footAngle,mirror?.31:.69,.5,mirror,rear||!near);
    }
   }else if(slot==='gloves'){
    for(const side of sides){
     const e=a[side+'Elbow'],f=a[side+'Hand'],near=side===nearSide;
     const scSide=near?1:.87;
     this.place('bracer-'+side,tier,'bracer',this.bracerLayer,between(e,f,.6),
      26*sc*scSide,Math.max(19*sc,dist(e,f)*.92),toSegment(e,f),.5,.49,
      side==='left'?!toLeft:toLeft,rear||!near);
    }
   }
  }
  return this.active;
 }
 bringBracersToTop(){
  if(this.active.has('gloves')&&this.bracerLayer)this.front.bringToTop(this.bracerLayer);
 }
 destroy(){this.bodyLayer?.destroy();this.bracerLayer?.destroy();this.nodes={};this.active.clear();}
}
