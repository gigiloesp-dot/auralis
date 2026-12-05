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
  this.slots=new Set();this.stamp='';
 }
 clear(){
  this.slots.clear();this.sprite?.setVisible(false);this.stamp='';
 }
 update(frame,direction,state,pose,transform,a,body){
  this.slots.clear();
  if(!this.scene.textures.exists(WARRIOR_LINEN_KEY)||!a){this.clear();return this.slots;}
  for(const [slot,ids] of Object.entries(WARRIOR_LINEN_PIECES))
   if(ids.includes(this.hero.equipment?.[slot]?.id))this.slots.add(slot);
  if(!this.slots.size){this.clear();return this.slots;}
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
  if(this.slots.has('pants')||this.slots.has('boots'))this.paintLegs(c,A,body);
  if(this.slots.has('chest')){
   const n=A.neck,h=A.hips;
   const bodyAxis=angle(n,h)-Math.PI/2,span=Math.abs(A.rightShoulder.x-A.leftShoulder.x);
   const sides=nearer[direction]||[];
   const sleeve=s=>{
    const a=A[s+'Shoulder'],b=A[s+'Elbow'];
    chain('sleeve',a,between(a,b,.80),23,1.06,.08,16,sides.includes(s)?1:.88);
   };
   for(const s of ['right','left'])if(!sides.includes(s))sleeve(s);
   const name=side?'tunic-side':front?'tunic':'tunic-back';
   const width=side?49:clamp(span+22,56,79);
   image(name,n,bodyAxis,width,clamp(dist(n,h)+20,69,101),.5,.077,1,direction==='w');
   for(const s of sides)sleeve(s);
   // Shoulder cloth never paints over the exposed forearm and fingers
   // when the game sprite crosses them in front of the chest.
   const crossed=state==='attack'||state==='special';
   if(front&&crossed){
    c.globalCompositeOperation='destination-out';c.strokeStyle='#000';c.fillStyle='#000';c.lineJoin='round';c.lineCap='round';
    for(const s of sides){
     const e=A[s+'Elbow'],f=A[s+'Hand'],start=between(e,f,.2);
     c.beginPath();c.moveTo(start.x,start.y);c.lineTo(f.x,f.y);c.lineWidth=7.6;c.stroke();
     c.beginPath();c.ellipse(f.x,f.y,6.1,5.25,angle(e,f)-Math.PI/2,0,Math.PI*2);c.fill();
    }
    c.globalCompositeOperation='source-over';
   }
  }
  if(this.slots.has('gloves'))for(const s of ['right','left']){
   if(!nearer[direction]?.includes(s)&&state==='special'&&direction.startsWith('n'))continue;
   const e=A[s+'Elbow'],f=A[s+'Hand'],p=between(e,f,.73);
   image('wrap',p,angle(e,f)-Math.PI/2,15,13,.5,.26,s===nearer[direction]?.[0]?1:.86);
  }
  c.restore();this.render.refresh();
  return this.slots;
 }
 paintLegs(out,A,body){
  if(!this.sample){
   const el=this.sample=document.createElement('canvas');el.width=W;el.height=H;
   this.sampleContext=el.getContext('2d',{willReadFrequently:true});
  }
  const c=this.sampleContext,f=body.frame,sc=body.scaleX/this.scale;
  c.clearRect(0,0,W,H);
  c.drawImage(f.source.image,f.cutX,f.cutY,f.cutWidth,f.cutHeight,
   W*.5+(f.x-f.realWidth*body.originX)*sc,H+(f.y-f.realHeight*body.originY)*sc,
   f.cutWidth*sc,f.cutHeight*sc);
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
 destroy(){
  this.sprite?.destroy();
  if(this.render&&this.scene.textures.exists(this.key))this.scene.textures.remove(this.key);
 }
}
WarriorLinenWardrobe.next=0;
