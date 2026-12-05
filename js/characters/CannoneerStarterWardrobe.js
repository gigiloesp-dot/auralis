// Forge apprentice A. The pose's original pigment and alpha are the shading
// and occlusion source. Four independent masks paint material on the body,
// never an opaque plate over a hand, clipped limb, hair or painted cannon.
export const CANNONEER_WARDROBE_PIECES=Object.freeze({
 pants:Object.freeze(['pants_0','leatherPants']),
 boots:Object.freeze(['boots_0','leatherBoots']),
 chest:Object.freeze(['chest_0','leatherVest']),
 gloves:Object.freeze(['gloves_0','leatherGloves']),
});
const slots=Object.keys(CANNONEER_WARDROBE_PIECES);
const BACK=new Set(['n','ne','nw']),SIDE=new Set(['e','w']);
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const smooth=(a,b,x)=>{const u=clamp((x-a)/(b-a),0,1);return u*u*(3-2*u);};
const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const keys=['neck','hips','rightShoulder','leftShoulder','rightElbow','leftElbow','rightHand','leftHand','rightHip','leftHip','rightKnee','leftKnee','rightAnkle','leftAnkle','rightFoot','leftFoot'];
const valid=a=>a&&keys.every(k=>Number.isFinite(a[k]?.x)&&Number.isFinite(a[k]?.y));
function segment(a,b,w,v){
 const dx=b.x-a.x,dy=b.y-a.y,l=Math.hypot(dx,dy)||1;
 return {x:a.x,y:a.y,l,ux:dx/l,uy:dy/l,w,v};
}
function at(p,x,y){
 const dx=x-p.x,dy=y-p.y;
 return [dx*p.ux+dy*p.uy,Math.abs(dx*p.uy-dy*p.ux)];
}
function band(p,x,y){
 const dx=x-p.x,dy=y-p.y,t=dx*p.ux+dy*p.uy,d=Math.abs(dx*p.uy-dy*p.ux),r=p.w+(p.v-p.w)*clamp(t/p.l,0,1);
 return (1-smooth(r-.4,r+.45,d))*smooth(-.66,.35,t)*(1-smooth(p.l-.25,p.l+.65,t));
}
const shortSleeve=(shoulder,elbow,neck,armed)=>{
 const a=mix(shoulder,neck,.13),b=mix(shoulder,elbow,armed?.50:.54);
 return segment(a,b,5.25,4.8);
};
const foreWrap=(hand,elbow,shoulder)=>{
 const e=Math.hypot(hand.x-elbow.x,hand.y-elbow.y)>2?elbow:shoulder;
 const dx=hand.x-e.x,dy=hand.y-e.y,len=Math.max(1,Math.hypot(dx,dy)),u=dx/len,v=dy/len;
 const start=Math.min(5.1,len*.9),end=Math.min(1.7,len*.35);
 return segment({x:hand.x-u*start,y:hand.y-v*start},{x:hand.x-u*end,y:hand.y-v*end},3.05,2.52);
};
export function cannoneerArmorMask(a,d,armed){
 const rear=BACK.has(d),side=SIDE.has(d),hips=a.hips,neck=a.neck,body=neck.y-hips.y;
 const limbs=['right','left'].map((key,i)=>{
  const p=k=>a[key+k],h=p('Hip'),k=p('Knee'),e=p('Ankle'),f=p('Foot');
  const footTop=mix(e,k,.68),boot=segment(footTop,e,4.05,3.95);
  const end=mix(k,e,.84),shorts=segment(h,k,side?5.2:6,5.25),trouser=segment(k,end,5.20,4.05);
  const sleeve=shortSleeve(p('Shoulder'),p('Elbow'),neck,armed);
  return {i,h,k,e,f,footTop,boot,shorts,trouser,sleeve,wrap:foreWrap(p('Hand'),p('Elbow'),p('Shoulder'))};
 });
 return {rear,side,hips,neck,body,limbs};
}
export function paintCannoneerForge(source,w,h,sx,sy,ox,oy,a,d,armed,selected){
 const result=new Uint8ClampedArray(source.length),{rear,side,hips,neck,body,limbs}=cannoneerArmorMask(a,d,armed);
 const lining=side?8.1:d==='n'||d==='s'?13.6:11.2;
 const handBottom=Math.max(a.rightHand.y,a.leftHand.y);
 const tint=(i,r,g,b,mat,amount,detail=0)=>{
  if(amount<=.03)return;
  // Preserve the model's real shadows and highlights, but convert skin to a
  // correctly shaded cloth or leather surface instead of flat poster colors.
  const l=r*.25+g*.55+b*.2, t=Math.pow(l/255,.85);
  const [lo,hi]=mat;
  result[i]=lo[0]+t*(hi[0]-lo[0])+detail;
  result[i+1]=lo[1]+t*(hi[1]-lo[1])+detail*.8;
  result[i+2]=lo[2]+t*(hi[2]-lo[2])+detail*.53;
  result[i+3]=source[i+3]*clamp(amount,0,1);
 };
 const vest=[[43,17,8],[203,130,86]],linen=[[73,57,38],[244,220,182]],
  trousers=[[13,12,13],[89,82,76]],boots=[[37,17,5],[199,147,91]],
  wraps=[[22,11,7],[129,95,67]],belt=[[26,11,5],[113,70,37]];
 for(let py=0;py<h;py++){
  const y=(py+.5-oy)*sy;
  if(y<neck.y-3||y>6)continue;
  for(let px=0;px<w;px++){
   const i=(py*w+px)*4,alpha=source[i+3];if(alpha<10)continue;
   const x=(px+.5-ox)*sx,r=source[i],g=source[i+1],b=source[i+2];
   const skin=r>g*1.14&&g>b*1.11&&r>=84,orange=r>g*1.42&&g<b*1.20+32;
   const tuft=orange&&y<neck.y+10&&Math.abs(x-neck.x)<(rear?11.2:side?9.1:10.8);
   const fabric=!skin&&Math.max(r,g,b)<172;
   if(selected&1){
    let inside=0;
    for(const l of limbs)inside=Math.max(inside,band(l.shorts,x,y),band(l.trouser,x,y));
    if(y>=hips.y-.7&&y<hips.y+5.0&&Math.abs(x-hips.x)<(side?8.2:11.4))inside=Math.max(.94,inside);
    if(inside&&y>=hips.y-1.6){
     const shade=fabric?.82:.70;
     tint(i,r*shade,g*shade,b*shade,trousers,inside,.9*Math.cos(x*2.7+y*4.3));
    }
   }
   if(selected&2){
    let coverage=0,fold=0;
    for(const l of limbs){
     const soleY=l.f.y,footX=(l.e.x+l.f.x)*.5,pad=Math.abs(l.e.x-l.f.x)*.6+3.45;
     const foot=(1-smooth(pad-.6,pad+.3,Math.abs(x-footX)))*smooth(l.e.y-2.4,l.e.y-.9,y)*(1-smooth(soleY+1.6,soleY+2.9,y));
     const m=Math.max(foot,band(l.boot,x,y));if(m<=coverage)continue;
     coverage=m;
     fold=(y>soleY+.15?-16:0)+4.8*Math.sin((y-l.footTop.y)*2.1)*Math.exp(-Math.abs(y-l.e.y)*.27)+Math.cos(x*3+y*2)*1.5;
    }
    if(coverage)tint(i,r,g,b,boots,coverage,fold);
   }
   if(selected&4){
    const t=clamp((y-neck.y)/-body,0,1),cx=neck.x+(hips.x-neck.x)*t;
    const width=lining+(side?1.1:-1.6)*t;
    const dist=Math.abs(x-cx);
    const opening=rear?0:Math.max(.4,5.1-4.9*t);
    const inVest=(1-smooth(width-.35,width+.55,dist))*smooth(opening-.6,opening+.25,dist)*smooth(neck.y-2.6,neck.y+.1,y)*(1-smooth(hips.y+2.4,hips.y+4.0,y));
    const guarded=armed&&!rear&&(y>neck.y+5.4&&y<Math.max(handBottom+2.2,hips.y-2.1));
    if(fabric&&!tuft&&!guarded&&inVest){
     const seam=(Math.abs(dist-opening)<1.02||Math.abs(dist-width)<1.02)?11:0;
     const partition=rear&&dist<.62?-13:0;
     tint(i,r,g,b,vest,inVest,seam+partition+2*Math.cos(x*2.8+y*3.1));
    }
    if(!rear&&fabric&&!tuft&&!guarded&&y>neck.y+1&&y<hips.y-1&&dist<opening)tint(i,r,g,b,linen,.94);
    if((skin||fabric)&&!tuft&&!(armed&&!rear&&y>neck.y+9.4)){
     let connected=0,roll=0;
     for(const l of limbs){
      if(side&&armed&&l.i===0)continue;
      const m=band(l.sleeve,x,y);if(m<=connected)continue;
      connected=m;const [k]=at(l.sleeve,x,y);roll=k>l.sleeve.l-1.35?12:0;
     }
     if(connected)tint(i,r,g,b,linen,connected,roll);
    }
    const beltY=hips.y-.6,bd=Math.abs(x-hips.x);
    if(fabric&&bd<width&&Math.abs(y-beltY)<1.45&&(!armed||rear||y>handBottom+1.3)){
     const buckle=!rear&&!side&&bd<1.6;
     tint(i,r,g,b,buckle?boots:belt,1,buckle?22:5*Math.cos(y*4));
    }
   }
   if((selected&8)&&skin&&!tuft){
    for(const l of limbs){
     if(side&&armed&&l.i===0)continue;
     const m=band(l.wrap,x,y);if(m<.13)continue;
     const [t]=at(l.wrap,x,y);
     tint(i,r,g,b,wraps,m,7*Math.sin(t*5.2));
    }
   }
  }
 }
 return result;
}
let generation=0;
export class CannoneerStarterWardrobe{
 constructor(scene,parent,body,hero){
  Object.assign(this,{scene,parent,body,hero,views:{},layers:{},drawn:new Set(),cache:new Map(),prefix:'cannoneer_cloth_'+(++generation)+'_'});
 }
 update(anchors,{direction='s',armed=false}={}){
  const b=this.body,a=anchors;
  this.drawn.clear();
  let selected=0;
  if(valid(a))for(const [i,slot]of slots.entries())if(CANNONEER_WARDROBE_PIECES[slot].includes(this.hero.equipment?.[slot]?.id)){selected|=1<<i;this.drawn.add(slot);}
  for(const slot of slots)(this.layers[slot]??={}).visible=this.drawn.has(slot);
  const manage=this.scene.textures;
  if(!selected||!manage?.createCanvas||!b.frame?.source?.image){this.layer?.setVisible(false);this.drawn.clear();for(const slot of slots)this.layers[slot].visible=false;return this.drawn;}
  const stamp=b.texture.key+':'+b.frame.name+':'+selected+':'+direction+':'+Number(armed);
  let prev=this.cache.get(stamp);
  if(prev){
   this.cache.delete(stamp);this.cache.set(stamp,prev);
  }else{
   const f=b.frame,w=f.realWidth,h=f.realHeight;
   const x=f.trimmed?f.data.spriteSourceSize.x:0,y=f.trimmed?f.data.spriteSourceSize.y:0;
   if(!Number.isFinite(w)||!Number.isFinite(h)||!w||!h){this.layer?.setVisible(false);this.drawn.clear();return this.drawn;}
   const name=this.prefix+(this.serial=(this.serial||0)+1);
   const texture=manage.createCanvas(name,w,h);
   const ctx=texture.getContext();
   ctx.drawImage(f.source.image,f.cutX,f.cutY,f.cutWidth,f.cutHeight,x,y,f.cutWidth,f.cutHeight);
   const image=ctx.getImageData(0,0,w,h);
   image.data.set(paintCannoneerForge(image.data,w,h,b.scaleX,b.scaleY,w*b.originX,h*b.originY,a,direction,armed,selected));
   ctx.putImageData(image,0,0);texture.refresh();
   prev={name};this.cache.set(stamp,prev);
  }
  if(!this.layer){
   this.layer=this.scene.add.image(0,0,prev.name);
   this.parent.addAt(this.layer,this.parent.getIndex(b)+1);
  } else if(this.layer.texture.key!==prev.name)this.layer.setTexture(prev.name);
  this.layer.setPosition(b.x,b.y).setOrigin(b.originX,b.originY).setScale(b.scaleX,b.scaleY).setRotation(b.rotation).setAlpha(b.alpha).setVisible(true);
  if(b.isTinted)this.layer.setTint(b.tintTopLeft);else this.layer.clearTint();
  while(this.cache.size>96){const [k,v]=this.cache.entries().next().value;this.cache.delete(k);manage.remove(v.name);}
  return this.drawn;
 }
 destroy(){
  this.layer?.destroy();
  for(const entry of this.cache.values())this.scene.textures.remove(entry.name);
  this.cache.clear();this.drawn.clear();this.layers={};
 }
}
