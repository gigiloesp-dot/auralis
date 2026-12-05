import {registerWarriorLinenGait,warriorLinenGaitFrame,WARRIOR_LINEN_GAIT_SLOTS} from './warriorLinenGaitAtlas.js';
import atlas from './warriorLinenFrames.js';

export const WARRIOR_LINEN_KEY='equipment-warrior-linen-a';
export const WARRIOR_LINEN_URL='assets/equipment/warrior-linen/linen-a.webp';
export const WARRIOR_LINEN_PIECES=Object.freeze({
 chest:['chest_0','leatherVest'],pants:['pants_0','leatherPants'],
 boots:['boots_0','leatherBoots'],gloves:['gloves_0','leatherGloves'],
});
export const WARRIOR_STARTER_SWORD='weapon_warrior_0';
export const WARRIOR_STARTER_SWORD_TEXTURE='equipment-warrior-starter-greatsword';
export const WARRIOR_STARTER_SWORD_URL='assets/equipment/warrior-starter/sword.png';
const W=200,H=224;
const nearer={
 e:['right'],se:['right','left'],s:['left','right'],sw:['right','left'],
 w:['left'],nw:['left'],n:[],ne:['right'],
};
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const between=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
// Draw the same little painted textile pieces at the registered skeleton
// sockets, so wardrobe changes never swap the underlying gait or cast frame.
export class WarriorLinenWardrobe{
 constructor(scene,container,entry,hero){
  this.scene=scene;this.container=container;this.scale=entry.scale;this.hero=hero;
  this.key='warrior-linen-render-'+(++WarriorLinenWardrobe.next);
  this.slots=new Set();this.stamp='';this.gait={};this.renderMode='none';
 }
 clear(){
  this.slots.clear();this.sprite?.setVisible(false);this.stamp='';this.renderMode='none';this.hideBakedGait();
 }
 update(frame,direction,state,pose,transform,a,body){
  this.slots.clear();
  if(!this.scene.textures.exists(WARRIOR_LINEN_KEY)||!a){this.clear();return this.slots;}
  for(const [slot,ids] of Object.entries(WARRIOR_LINEN_PIECES))
   if(ids.includes(this.hero.equipment?.[slot]?.id))this.slots.add(slot);
  if(!this.slots.size){this.clear();return this.slots;}
  if(state==='run'&&this.updateBakedGait(body)){
   this.sprite?.setVisible(false);this.stamp='';this.renderMode='baked-gait';return this.slots;
  }
  this.hideBakedGait();this.renderMode='painter';
  const scale=this.scale;
  if(!this.sprite){
   this.render=this.scene.textures.createCanvas(this.key,W,H);
   this.sprite=this.scene.add.image(0,0,this.key).setOrigin(.5,1);
   this.container.add(this.sprite);
  }
  this.sprite.setVisible(true).setScale(scale).setPosition(0,0);
  if(body?.isTinted)this.sprite.setTint(body.tintTopLeft);else this.sprite.clearTint();
  const stamp=JSON.stringify([frame,body?.texture?.key,body?.frame?.name,state,[...this.slots]]);
  if(this.stamp===stamp)return this.slots;
  this.stamp=stamp;
  const c=this.render.context,src=this.scene.textures.get(WARRIOR_LINEN_KEY).getSourceImage();
  const A=Object.fromEntries(Object.entries(a).map(([k,p])=>[k,{x:W*.5+p.x/scale,y:H+p.y/scale}]));
  c.save();c.clearRect(0,0,W,H);c.imageSmoothingEnabled=true;
  const front=!direction.startsWith('n'),side=direction==='e'||direction==='w';
  const image=(name,p,ang,w,h,ox=.5,oy=.1,fade=1,flip=false)=>{
   const q=atlas[name];if(!q||w<1||h<1)return;
   c.save();c.translate(p.x,p.y);c.rotate(ang);if(flip)c.scale(-1,1);
   if(fade<1)c.filter='brightness('+fade+')';
   c.drawImage(src,q.x,q.y,q.w,q.h,-w*ox,-h*oy,w,h);
   c.restore();
  };
  const chain=(name,a,b,w,factor=1,offset=.13,minH=5,shade=1)=>
   image(name,a,angle(a,b)-Math.PI/2,w,Math.max(minH,dist(a,b)*factor),.5,offset,shade);
  const sample=this.sampleBody(body);
  if(this.slots.has('pants')||this.slots.has('boots'))this.paintLegs(c,A,sample);
  if(this.slots.has('chest')){
   const n=A.neck,h=A.hips;
   const bodyAxis=angle(n,h)-Math.PI/2,span=Math.abs(A.rightShoulder.x-A.leftShoulder.x);
   const sides=nearer[direction]||[];
   const sleeve=s=>{
    const a=A[s+'Shoulder'],b=A[s+'Elbow'];
    chain('sleeve',between(a,b,-.08),between(a,b,.68),24,1.05,.08,17,sides.includes(s)?1:.93);
   };
   for(const s of ['right','left'])if(!sides.includes(s))sleeve(s);
   const name=side?'tunic-side':front?'tunic':'tunic-back';
   const width=side?43:clamp(span+18,51,75);
   image(name,between(n,h,.023),bodyAxis,width,clamp(dist(n,h)+15,65,95),.5,.077,1,direction==='w');
   for(const s of sides)sleeve(s);
   // Clip the shoulder area, not the hanging hem, to the actual posed
   // body. This keeps the shirt attached instead of floating as the arm turns.
   if(sample){
    const limit=clamp(Math.round(A.neck.y+dist(n,h)*.54),0,H);
    c.save();c.beginPath();c.rect(0,0,W,limit);c.clip();c.globalCompositeOperation='destination-in';
    c.drawImage(sample.canvas,0,0);c.restore();
   }
   // Shoulder cloth never paints over the exposed forearm and fingers
   // when the game sprite crosses them in front of the chest.
   const crossed=state==='attack'||state==='special';
   if(front&&crossed){
    c.globalCompositeOperation='destination-out';c.strokeStyle='#000';c.fillStyle='#000';c.lineJoin='round';c.lineCap='round';
    for(const s of sides){
     const e=A[s+'Elbow'],f=A[s+'Hand'],start=between(e,f,.2);
     c.beginPath();c.moveTo(start.x,start.y);c.lineTo(f.x,f.y);c.lineWidth=9.0;c.stroke();
     c.beginPath();c.ellipse(f.x,f.y,6.1,5.25,angle(e,f)-Math.PI/2,0,Math.PI*2);c.fill();
    }
    c.globalCompositeOperation='source-over';
   }
  }
  if(this.slots.has('gloves'))this.paintGloves(c,A,sample,direction,state);
  c.restore();this.render.refresh();
  return this.slots;
 }
 sampleBody(body){
  if(!this.sample){
   const el=this.sample=document.createElement('canvas');el.width=W;el.height=H;
   this.sampleContext=el.getContext('2d',{willReadFrequently:true});
  }
  const c=this.sampleContext,f=body.frame,sc=body.scaleX/this.scale;
  c.clearRect(0,0,W,H);
  c.drawImage(f.source.image,f.cutX,f.cutY,f.cutWidth,f.cutHeight,
   W*.5+(f.x-f.realWidth*body.originX)*sc,H+(f.y-f.realHeight*body.originY)*sc,
   f.cutWidth*sc,f.cutHeight*sc);
  return c;
 }
 paintGloves(out,A,sample,direction,state){
  const front=!direction.startsWith('n'),crossed=state==='attack'||state==='special';
  // Fingers and leather follow the painted hand; never hang a rectangle
  // outside the knuckles or draw a far hand over the actor's back.
  for(const side of ['left','right']){
   if(!front&&crossed&&!nearer[direction].includes(side))continue;
   const hand=A[side+'Hand'],elbow=A[side+'Elbow'],delta=angle(elbow,hand);
   const cx=Math.cos(delta),sy=Math.sin(delta);
   const left=clamp(Math.floor(hand.x-13),0,W-1),top=clamp(Math.floor(hand.y-13),0,H-1);
   const w=Math.min(W-left,27),h=Math.min(H-top,27);
   const cell=sample.getImageData(left,top,w,h),px=cell.data;
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=4*(y*w+x);if(!px[i+3])continue;
    const dx=x+left-hand.x,dy=y+top-hand.y,pos=dx*cx+dy*sy,span=dx*sy-dy*cx;
    const cap=(pos+.5)**2/96+span**2/54;
    const skin=px[i]>px[i+2]+24&&px[i]>px[i+1]+10;
    if(cap>1.03||pos>7.5||!skin){px[i+3]=0;continue;}
    const v=.39*px[i]+.37*px[i+1]+.24*px[i+2],seam=pos<-5?pos<-7?-5:7:0;
    px[i]=Math.round(30+.50*v+seam);px[i+1]=Math.round(18+.34*v+seam);px[i+2]=Math.round(12+.25*v+seam);
   }
   // Source-over keeps the tunic under the new glove mask where they overlap.
   if(!this.gloveMask){this.gloveMask=document.createElement('canvas');this.gloveMask.width=27;this.gloveMask.height=27;}
   const g=this.gloveMask.getContext('2d');g.clearRect(0,0,27,27);g.putImageData(cell,0,0);out.drawImage(this.gloveMask,left,top);
  }
 }
 paintLegs(out,A,c){
  const x0=clamp(Math.floor(Math.min(A.rightHip.x,A.leftHip.x,A.rightFoot.x,A.leftFoot.x,A.rightKnee.x,A.leftKnee.x)-24),0,W-1);
  const xmax=clamp(Math.ceil(Math.max(A.rightHip.x,A.leftHip.x,A.rightFoot.x,A.leftFoot.x,A.rightKnee.x,A.leftKnee.x)+24),x0+1,W);
  const y0=clamp(Math.floor(Math.min(A.rightHip.y,A.leftHip.y,A.hips.y)-22),0,H-1);
  const section=c.getImageData(x0,y0,xmax-x0,H-y0),px=section.data,ww=section.width;
  const seg=(a,b)=>{const dx=b.x-a.x,dy=b.y-a.y;return [a.x,a.y,dx,dy,1/Math.max(1,dx*dx+dy*dy)];};
  const axes=['right','left'].map(s=>[
   seg(A[s+'Hip'],A[s+'Knee']),seg(A[s+'Knee'],A[s+'Ankle']),seg(A[s+'Ankle'],A[s+'Foot']),
  ]);
  const pants=this.slots.has('pants'),boots=this.slots.has('boots');
  for(let y=0;y<section.height;y++)for(let x=0;x<ww;x++){
   const k=(y*ww+x)*4;
   if(!px[k+3])continue;
   const r=px[k],g=px[k+1],b=px[k+2],x1=x+x0,y1=y+y0;
   // The blade and its trail can cross the legs. They're never dyed.
   const warm=r>b+22&&r>g+11;
   const hipsBand=y1>A.hips.y-17&&y1<A.hips.y+23&&Math.abs(x1-A.hips.x)<26;
   if(!warm&&!(hipsBand&&r<110&&g<100&&b<88)){px[k+3]=0;continue;}
   let best=Infinity,part=-1,along=0;
   for(const chain of axes)for(let i=0;i<chain.length;i++){
    const [x0,y0,dx,dy,inv]=chain[i],vx=x1-x0,vy=y1-y0;
    const t=clamp((vx*dx+vy*dy)*inv,0,1),dist=(vx-dx*t)**2+(vy-dy*t)**2;
    if(dist<best){best=dist;part=i;along=t;}
   }
   const boot=part===2||part===1&&along>.69;
   if((!hipsBand&&best>(boot?475:342))||(boot?!boots&&!pants:!pants)){px[k+3]=0;continue;}
   if(boot&&!boots&&(part===2||part===1&&along>.96)){px[k+3]=0;continue;}
   // If a raised or resting wrist crosses the shin, retain that hand.
   if(y1<A.hips.y+26&&['rightHand','leftHand'].some(key=>(x1-A[key].x)**2+(y1-A[key].y)**2<72)){px[k+3]=0;continue;}
   const luma=r*.35+g*.45+b*.20;
   const crease=Math.sin(y1*.41+x1*.14)*2.1+Math.cos(x1*.69+y1*.05)*1.6;
   const tone=luma*(boot&&boots?.39:.44)+crease;
   const edge=boot&&boots?part===2&&along>.89?12:part===1&&along<.75?9:0:0;
   px[k]=clamp(tone+(boot&&boots?42:34)-edge,0,255);
   px[k+1]=clamp(tone*.78+(boot&&boots?22:26)-edge,0,255);
   px[k+2]=clamp(tone*.59+(boot&&boots?12:20)-edge,0,255);
  }
  out.putImageData(section,x0,y0);
 }
 updateBakedGait(body){
  if(!registerWarriorLinenGait(this.scene.textures))return false;
  const rows=WARRIOR_LINEN_GAIT_SLOTS.filter(slot=>this.slots.has(slot)).map(slot=>[slot,warriorLinenGaitFrame(body.texture.key,body.frame.name,slot)]);
  if(rows.some(([,pose])=>!pose))return false;
  for(const [slot,n] of Object.entries(this.gait))if(!this.slots.has(slot))n.setVisible(false);
  for(const [slot,pose] of rows){
   let n=this.gait[slot];
   if(!n){n=this.gait[slot]=this.scene.add.image(0,0,pose.key,pose.frame).setOrigin(.5,1);this.container.add(n);}
   else if(n.texture.key!==pose.key||n.frame.name!==pose.frame)n.setTexture(pose.key,pose.frame);
   n.setVisible(true);
   if(body.isTinted)n.setTint(body.tintTopLeft);else n.clearTint();
  }
  return true;
 }
 hideBakedGait(){for(const n of Object.values(this.gait))if(n.visible)n.setVisible(false);}
 place(transform){
  const scale=this.scale,sy=(transform.scaleY||1)/(this.container.scaleY||1),rot=transform.rotation||0;
  if(this.renderMode==='baked-gait'){
   for(const slot of [...WARRIOR_LINEN_GAIT_SLOTS].reverse()){
    const n=this.gait[slot];if(!n?.visible)continue;
    n.setRotation(rot).setScale(scale*2,scale*2*sy);this.container.sendToBack(n);
   }
  }else if(this.sprite?.visible){
   this.sprite.setRotation(rot).setScale(scale,scale*sy);this.container.sendToBack(this.sprite);
  }
 }
 destroy(){
  for(const n of Object.values(this.gait))n.destroy();
  this.sprite?.destroy();
  if(this.render&&this.scene.textures.exists(this.key))this.scene.textures.remove(this.key);
 }
}
WarriorLinenWardrobe.next=0;
