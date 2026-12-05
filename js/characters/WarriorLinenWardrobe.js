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
  if(state==='run'&&this.updateBakedGait(body,a)){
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
  const sample=this.sampleBody(body);
  if(this.slots.has('pants')||this.slots.has('boots'))this.paintLegs(c,A,sample);
  if(this.slots.has('chest'))this.paintTunic(c,src,A,sample,direction,state);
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
 paintTunic(out,src,A,sample,direction,state){
  const n=A.neck,h=A.hips,axis=angle(n,h),len=dist(n,h);
  const sx=Math.sin(axis),sy=-Math.cos(axis),dx=Math.cos(axis),dy=Math.sin(axis);
  const back=direction.startsWith('n'),side=direction==='e'||direction==='w';
  const arms=['right','left'].map(s=>[A[s+'Shoulder'],A[s+'Elbow'],A[s+'Hand'],s]);
  const offset=p=>(p.x-n.x)*sx+(p.y-n.y)*sy;
  const span=Math.abs(offset(arms[0][0])-offset(arms[1][0]));
  const radius=side?23:clamp(span*.5+17,30,44);
  const frontNear=nearer[direction]||[];
  const foreCut=state==='special'||state==='attack'||state==='idle'||state==='run';
  // This is a linen shirt, sewn across both shoulders. First match its
  // upper fabric and both short sleeves to the exact painted body pixels.
  const x0=clamp(Math.floor(Math.min(n.x,h.x,...arms.map(a=>a[0].x),...arms.map(a=>a[1].x))-22),0,W-1);
  const x1=clamp(Math.ceil(Math.max(n.x,h.x,...arms.map(a=>a[0].x),...arms.map(a=>a[1].x))+22),x0+1,W);
  const y0=clamp(Math.floor(Math.min(n.y,...arms.map(a=>a[0].y),...arms.map(a=>a[1].y))-17),0,H-1);
  const y1=clamp(Math.ceil(h.y+30),y0+1,H);
  if(!this.clothMask){this.clothMask=document.createElement('canvas');this.clothMask.width=W;this.clothMask.height=H;}
  const g=this.clothMask.getContext('2d');g.clearRect(0,0,W,H);
  // Retain the approved brown belt and welt, but only on the tail of the tunic.
  const name=side?'tunic-side':back?'tunic-back':'tunic',q=atlas[name];
  g.save();g.translate(n.x,n.y);g.rotate(axis-Math.PI/2);
  if(direction==='w')g.scale(-1,1);
  const width=side?43:clamp(span+19,52,75);
  const top=len*.66,hem=len*.795;
  // A shirt ends at the waist, not as light-colored shorts. Keep the
  // original back/front fabric but shorten the flared bottom into a narrow hem.
  g.drawImage(src,q.x,q.y+q.h*.65,q.w,q.h*.35,-width*.47,top,width*.94,hem-top);
  g.restore();
  const cell=sample.getImageData(x0,y0,x1-x0,y1-y0),px=cell.data;
  const patch=new ImageData(cell.width,cell.height),rgb=patch.data;
  const seg=(a,b)=>{const dx=b.x-a.x,dy=b.y-a.y;return [a.x,a.y,dx,dy,1/Math.max(1,dx*dx+dy*dy)];};
  const records=arms.map(([a,b,c,hand])=>({upper:seg(a,b),lower:seg(b,c),hand,front:frontNear.includes(hand)}));
  for(let y=0;y<cell.height;y++)for(let x=0;x<cell.width;x++){
   const k=(y*cell.width+x)*4;
   if(!px[k+3])continue;
   const r=px[k],g0=px[k+1],b=px[k+2];
   if(r-b<19||r-g0<8)continue; // do not recolor the blade, hair or garment shadows
   const X=x0+x,Y=y0+y,u=(X-n.x)*sx+(Y-n.y)*sy,v=(X-n.x)*dx+(Y-n.y)*dy;
   const edge=Math.abs(u),neckRadius=side?8:12;
   const collarEdge=(back?4:9)*Math.sqrt(Math.max(0,1-(u*u/(neckRadius*neckRadius))));
   const neckline=edge<neckRadius?collarEdge:-clamp((edge-neckRadius)*.35,0,9);
   const taper=radius-(radius-(side?17:23))*clamp((v-len*.28)/(len*.46),0,1);
   const body=v>=neckline&&v<=len*.74&&edge<taper;
   if(v<neckline&&edge<neckRadius+1)continue;
   let sleeve=false,cuff=false,fore=false;
   for(const a of records){
    const [x0,y0,tx,ty,inv]=a.upper,ox=X-x0,oy=Y-y0;
    const t=(ox*tx+oy*ty)*inv,nu=clamp(t,-.12,.70);
    const rr=(ox-tx*nu)**2+(oy-ty*nu)**2;
    if(t>-.56&&t<.77&&rr<180){sleeve=true;cuff||=t>.65;}
    if(foreCut&&a.front){
     const [a0,b0,fx,fy,fi]=a.lower,wx=X-a0,wy=Y-b0;
     const e=(wx*fx+wy*fy)*fi,cl=clamp(e,.04,1.10);
     if(e>.04&&e<1.17&&(wx-fx*cl)**2+(wy-fy*cl)**2<109)fore=true;
    }
   }
   if((!body&&!sleeve)||fore)continue;
   const mix=body&&!sleeve?clamp((len*.74-v)/Math.max(5,len*.16),0,1):1;
   const luma=.38*r+.43*g0+.19*b;
   const crease=Math.sin(u*.39+v*.063)*4.8+Math.cos(u*.81+v*.08)*1.3+Math.sin(v*.78+u*.22)*1.5;
   const seam=(body&&Math.abs(v-neckline)<1.9&&edge<neckRadius+1?-13:0)+(cuff&&!body?-10:0);
   const shade=clamp(.26*luma+139+crease+seam,98,220);
   rgb[k]=shade;rgb[k+1]=shade*.855;rgb[k+2]=shade*.66;rgb[k+3]=px[k+3]*mix;
  }
  if(!this.matte){this.matte=document.createElement('canvas');this.matte.width=W;this.matte.height=H;}
  const a=this.matte.getContext('2d');a.clearRect(0,0,W,H);a.putImageData(patch,x0,y0);
  g.drawImage(this.matte,0,0);
  // A continuous narrow belt joins the draped upper shirt to its hanging tail.
  g.save();g.translate(n.x,n.y);g.rotate(axis-Math.PI/2);
  const waist=width*(side?.345:.337),wy=len*.701;
  g.fillStyle='#594030';g.beginPath();g.moveTo(-waist,wy-1);g.quadraticCurveTo(0,wy+2,waist,wy-1);
  g.lineTo(waist,wy+5);g.quadraticCurveTo(0,wy+8,-waist,wy+5);g.closePath();g.fill();
  g.strokeStyle='#916a45';g.lineWidth=.85;g.beginPath();g.moveTo(-waist,wy);g.quadraticCurveTo(0,wy+3,waist,wy);g.stroke();
  if(!back){g.strokeStyle='#b49b73';g.lineWidth=1.25;g.strokeRect(side?waist*.51:-3.3,wy+.7,6.6,4.7);}
  g.restore();
  // Preserve the silhouette of a near arm sitting in front of the belt.
  for(const [a,b,c,hand] of arms)if(frontNear.includes(hand)){
   g.save();g.globalCompositeOperation='destination-out';g.strokeStyle='#000';g.lineCap='round';g.lineWidth=8.5;
   g.beginPath();g.moveTo(b.x+(c.x-b.x)*.18,b.y+(c.y-b.y)*.18);g.lineTo(c.x,c.y);g.stroke();g.restore();
  }
  out.drawImage(this.clothMask,0,0);
 }
 paintGloves(out,A,sample,direction,state){
  const front=!direction.startsWith('n'),crossed=state==='attack'||state==='special';
  // The slot looks like the archer's and the assassin's wrist bracers:
  // register a short sleeve of leather to the lower arm, not to the fist.
  for(const side of ['left','right']){
   if(!front&&crossed&&!nearer[direction].includes(side))continue;
   const hand=A[side+'Hand'],elbow=A[side+'Elbow'],length=dist(elbow,hand);
   if(length<5)continue; // an almost head-on forearm cannot show both cuff edges
   const ux=(hand.x-elbow.x)/length,uy=(hand.y-elbow.y)/length;
   const middle=length*.64,half=Math.min(7.7,length*.19);
   const cx=elbow.x+ux*middle,cy=elbow.y+uy*middle;
   const left=clamp(Math.floor(cx-15),0,W-1),top=clamp(Math.floor(cy-15),0,H-1);
   const w=Math.min(W-left,31),h=Math.min(H-top,31);
   const cell=sample.getImageData(left,top,w,h),px=cell.data;
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=4*(y*w+x);if(!px[i+3])continue;
    const dx=x+left-cx,dy=y+top-cy,pos=dx*ux+dy*uy,span=dx*uy-dy*ux;
    const skin=px[i]>px[i+2]+24&&px[i]>px[i+1]+10;
    const edge=half-Math.abs(pos),sideEdge=7.8+.11*(half-pos)-Math.abs(span);
    if(edge<=0||sideEdge<=0||!skin){px[i+3]=0;continue;}
    const v=.39*px[i]+.37*px[i+1]+.24*px[i+2];
    const seam=edge<Math.min(1.7,half*.44)?10:0;
    px[i]=Math.round(33+.49*v+seam);px[i+1]=Math.round(18+.35*v+seam);px[i+2]=Math.round(11+.26*v+seam*.75);
    px[i+3]*=clamp(edge/1.05,0,1)*clamp(sideEdge,0,1);
   }
   if(!this.gloveMask){this.gloveMask=document.createElement('canvas');this.gloveMask.width=31;this.gloveMask.height=31;}
   const g=this.gloveMask.getContext('2d');g.clearRect(0,0,31,31);g.putImageData(cell,0,0);out.drawImage(this.gloveMask,left,top);
  }
 }
 paintLegs(out,A,c){
  const x0=clamp(Math.floor(Math.min(A.rightHip.x,A.leftHip.x,A.rightFoot.x,A.leftFoot.x,A.rightKnee.x,A.leftKnee.x)-24),0,W-1);
  const xmax=clamp(Math.ceil(Math.max(A.rightHip.x,A.leftHip.x,A.rightFoot.x,A.leftFoot.x,A.rightKnee.x,A.leftKnee.x)+24),x0+1,W);
  const y0=clamp(Math.floor(Math.min(A.rightHip.y,A.leftHip.y,A.hips.y)-34),0,H-1);
  const section=c.getImageData(x0,y0,xmax-x0,H-y0),px=section.data,ww=section.width;
  const seg=(a,b)=>{const dx=b.x-a.x,dy=b.y-a.y;return [a.x,a.y,dx,dy,1/Math.max(1,dx*dx+dy*dy)];};
  const axes=['right','left'].map(s=>[
   seg(A[s+'Hip'],A[s+'Knee']),seg(A[s+'Knee'],A[s+'Ankle']),seg(A[s+'Ankle'],A[s+'Foot']),
  ]);
  const pants=this.slots.has('pants'),boots=this.slots.has('boots');
  // Paint the actual waistband and seat of the trousers, not just legs
  // below the underclothes. Project onto the torso's axis so the waist
  // stays level with the pelvis while leaning, running or casting.
  const hip=A.hips,neck=A.neck,axis=angle(neck,hip);
  const sx=Math.sin(axis),sy=-Math.cos(axis),dx=Math.cos(axis),dy=Math.sin(axis);
  const waistHalf=clamp(Math.abs((A.rightHip.x-A.leftHip.x)*sx+(A.rightHip.y-A.leftHip.y)*sy)*.58+16,20,32);
  const waistTop=-Math.min(26,dist(neck,hip)*.345);
  const withinArm=(x,y)=>['right','left'].some(side=>{
   const a=A[side+'Elbow'],b=A[side+'Hand'],u=b.x-a.x,v=b.y-a.y;
   const t=clamp(((x-a.x)*u+(y-a.y)*v)/Math.max(1,u*u+v*v),.3,1.08);
   return (x-a.x-u*t)**2+(y-a.y-v*t)**2<72;
  });
  for(let y=0;y<section.height;y++)for(let x=0;x<ww;x++){
   const k=(y*ww+x)*4;
   if(!px[k+3])continue;
   const r=px[k],g=px[k+1],b=px[k+2],x1=x+x0,y1=y+y0;
   // The blade and its trail can cross the legs. They're never dyed.
   const warm=r>b+22&&r>g+11;
   const ux=x1-hip.x,uy=y1-hip.y,side=ux*sx+uy*sy,vertical=ux*dx+uy*dy;
   const waistSpan=waistHalf*(vertical<0?.94:1);
   const hipsBand=vertical>=waistTop&&vertical<26&&Math.abs(side)<waistSpan;
   const undercloth=Math.max(r,g,b)<176&&Math.max(r,g,b)-Math.min(r,g,b)<43;
   if(!warm&&!(hipsBand&&undercloth)){px[k+3]=0;continue;}
   if(vertical<waistTop&&Math.abs(side)<waistHalf){px[k+3]=0;continue;}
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
   if(vertical<26&&warm&&withinArm(x1,y1)){px[k+3]=0;continue;}
   const luma=r*.35+g*.45+b*.20;
   const crease=Math.sin(y1*.41+x1*.14)*2.1+Math.cos(x1*.69+y1*.05)*1.6
    +(pants&&hipsBand&&!boot?((vertical<waistTop+4)?(vertical<waistTop+1.5?-9:9):0)+(Math.abs(side)<1.4&&vertical<14?-7:0):0);
   const tone=(hipsBand&&!boot?Math.max(54,luma):luma)*(boot&&boots?.39:.44)+crease;
   const edge=boot&&boots?part===2&&along>.89?12:part===1&&along<.75?9:0:0;
   px[k]=clamp(tone+(boot&&boots?42:34)-edge,0,255);
   px[k+1]=clamp(tone*.78+(boot&&boots?22:26)-edge,0,255);
   px[k+2]=clamp(tone*.59+(boot&&boots?12:20)-edge,0,255);
  }
  out.putImageData(section,x0,y0);
 }
 updateBakedGait(body,a){
  if(!registerWarriorLinenGait(this.scene.textures))return false;
  this.tunicHemAnchor=a.neck.y;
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
  const scale=this.scale,sy=(transform.scaleY||1)/(this.container.scaleY||1);
  // CharacterEquipmentLayers already applies the body tilt to the common
  // parent. These canvases and atlas frames are drawn in body-local space.
  // Tilting them again makes the shirt slide off during barehanded attacks.
  if(this.renderMode==='baked-gait'){
   for(const slot of [...WARRIOR_LINEN_GAIT_SLOTS].reverse()){
    const n=this.gait[slot];if(!n?.visible)continue;
    const short=slot==='chest'?.96:1;
    n.setScale(scale*2,scale*2*sy*short).setY(slot==='chest'?this.tunicHemAnchor*(1-short)*sy:0);
    this.container.sendToBack(n);
   }
  }else if(this.sprite?.visible){
   this.sprite.setScale(scale,scale*sy);this.container.sendToBack(this.sprite);
  }
 }
 destroy(){
  for(const n of Object.values(this.gait))n.destroy();
  this.sprite?.destroy();
  if(this.render&&this.scene.textures.exists(this.key))this.scene.textures.remove(this.key);
 }
}
WarriorLinenWardrobe.next=0;
