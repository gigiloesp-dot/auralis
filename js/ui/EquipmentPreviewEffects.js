import {drawRefinementArt,refinementMotion} from '../characters/RefinementEffects.js';

const NS='http://www.w3.org/2000/svg';
const degrees=180/Math.PI;
const color=value=>'#'+value.toString(16).padStart(6,'0');
const safeNum=n=>Number(n.toFixed(5));
function el(tag,attrs={},parent){
 const n=document.createElementNS(NS,tag);
 for(const [key,value]of Object.entries(attrs))n.setAttribute(key,value);
 if(parent)parent.append(n);
 return n;
}
// Mirrors only the small primitive vocabulary used by the shared vector
// renderer. The resulting SVG geometry does not change while it animates.
function svgPen(group){
 let path='',line={},fill={};
 return {
  clear(){return this;},
  lineStyle(width,value,alpha){line={stroke:color(value),'stroke-width':width,'stroke-opacity':alpha};return this;},
  fillStyle(value,alpha){fill={fill:color(value),'fill-opacity':alpha};return this;},
  beginPath(){path='';return this;},
  moveTo(x,y){path+='M'+x+' '+y;return this;},
  lineTo(x,y){path+=' L'+x+' '+y;return this;},
  strokePath(){el('path',{d:path,fill:'none',...line},group);return this;},
  fillEllipse(x,y,w,h){el('ellipse',{cx:x,cy:y,rx:w/2,ry:h/2,...fill},group);return this;},
  fillCircle(x,y,r){el('circle',{cx:x,cy:y,r,...fill},group);return this;}
 };
}
function isBefore(node,body,root){
 let a=node,b=body;
 const depth=n=>{let i=0;for(;n&&n!==root;n=n.parentContainer)i++;return i;};
 let da=depth(a),db=depth(b);
 while(da>db){a=a.parentContainer;da--;}
 while(db>da){b=b.parentContainer;db--;}
 while(a?.parentContainer&&a.parentContainer!==b?.parentContainer){a=a.parentContainer;b=b.parentContainer;}
 return !!(a&&b&&a!==b&&a.parentContainer&&a.parentContainer===b.parentContainer&&a.parentContainer.getIndex(a)<a.parentContainer.getIndex(b));
}
export function equipmentPreviewEffectGeometry(actor,root){
 const effects=actor.layers?.refinementEffects?.nodes;
 return Object.entries(effects||{}).filter(([,view])=>view.node.visible&&view.node.parentContainer).map(([key,view])=>{
  const {node,visual,profile,angle,sx,sy,side,atlas}=view,p=node.parentContainer.getWorldTransformMatrix();
  return {key,visual,profile,angle,sx,sy,side,x:node.x,y:node.y,
   atlas,back:isBefore(node,actor.sprite,root),matrix:[p.a,p.b,p.c,p.d,p.tx,p.ty],parentAlpha:node.parentContainer.alpha};
 });
}
// Keep the actual body alone (same transforms) for the occlusion mask of
// rear weapons. No separate animation, texture or image catalogue.
export function withPreviewBodyOnly(root,body,action){
 const hidden=[];
 for(let node=body;node&&node!==root;node=node.parentContainer){
  for(const sibling of node.parentContainer?.list||[])if(sibling!==node&&sibling.visible){
   sibling.setVisible(false);hidden.push(sibling);
  }
 }
 try{return action();}finally{for(const sibling of hidden)sibling.setVisible(true);}
}
let overlaySequence=0;
function occlusionMask(svg,url){
 const id='aur-equipment-silhouette-'+(++overlaySequence),defs=el('defs',{},svg);
 const filter=el('filter',{id:id+'-black','color-interpolation-filters':'sRGB'},defs);
 el('feColorMatrix',{type:'matrix',values:'0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0'},filter);
 const mask=el('mask',{id,maskUnits:'userSpaceOnUse',x:0,y:0,width:320,height:260},defs);
 el('rect',{width:320,height:260,fill:'#fff'},mask);
 el('image',{href:url,width:320,height:260,filter:'url(#'+id+'-black)'},mask);
 return 'url(#'+id+')';
}
function animation(elm,attr,values,duration,mode='linear',type){
 const attrs={attributeName:attr,values:values.join(';'),dur:duration+'s',calcMode:mode,repeatCount:'indefinite'};
 if(type)attrs.type=type;
 return el(type?'animateTransform':'animate',attrs,elm);
}
function addTwinkle(profile,motion,staticMotion,drawn){
 const {visual,sx,sy,key,side}=motion,rank=visual.rank,isLightning=rank>=10,angular=visual.kind==='vortex';
 if(staticMotion){
  const phase=refinementMotion(rank,visual.kind,profile,side,key,0,{});
  drawn.setAttribute('transform','scale('+safeNum(sx*phase.sx)+' '+safeNum(sy*phase.sy)+')');
  drawn.setAttribute('opacity',phase.alpha);
  return;
 }
 const duration=2*Math.PI/(isLightning?23:9);
 const phases=Array.from({length:13},(_,i)=>refinementMotion(rank,visual.kind,profile,side,key,i*duration/12,{}));
 // Lightning flips independently from the pulse (but the curve of a bow
 // must never flip away from its limb). Two nested transforms compose this.
 if(isLightning&&profile!=='bow'){
  const mirror=el('g',{},drawn.parentNode);
  mirror.append(drawn);
  const initial=Math.sign(phases[0].sy);
  // Flip only the transverse axis, not the long axis.
  mirror.setAttribute('transform','scale(1 '+initial+')');
  animation(mirror,'transform',['1 '+initial,'1 '+(-initial)],2/13,'discrete','scale');
 }
 const p0=phases[0];
 drawn.setAttribute('transform','scale('+safeNum(sx*p0.sx)+' '+safeNum(sy*(isLightning&&profile!=='bow'?Math.abs(p0.sy):p0.sy))+')');
 drawn.setAttribute('opacity',p0.alpha);
 if(angular)animation(drawn.parentNode,'transform',phases.map(p=>safeNum(p.angle*degrees)),duration,'linear','rotate');
 animation(drawn,'transform',phases.map(p=>safeNum(sx*p.sx)+' '+safeNum(sy*(isLightning&&profile!=='bow'?Math.abs(p.sy):p.sy))),duration,'linear','scale');
 animation(drawn,'opacity',phases.map(p=>safeNum(p.alpha)),duration);
}
function addWeaponMotion(parent,motion,staticMotion,side){
 const {atlas,sx,sy,key}=motion;
 const group=el('g',{transform:'scale('+safeNum(sx)+' '+safeNum(sy*motion.side)+')'},parent);
 const offset=key==='offHand'?3:0;
 const box=i=>[i*atlas.px,side*atlas.py,atlas.px,atlas.py].join(' ');
 // The atlas image is clipped by the small nested viewport. SMIL changes
 // the region of a single still image; the character canvas never redraws.
 const clip=el('svg',{x:-atlas.w/2,y:-atlas.h/2,width:atlas.w,height:atlas.h,
  viewBox:box(staticMotion?4:offset),overflow:'hidden','aria-hidden':'true'},group);
 el('image',{href:atlas.dataURL(),width:atlas.px*atlas.frames,height:atlas.py*2},clip);
 if(!staticMotion)animation(clip,'viewBox',Array.from({length:atlas.frames},
  (_,i)=>box((i+offset)%atlas.frames)),atlas.duration,'discrete');
}
export function createEquipmentPreviewOverlay(geometry,baseline,maskUrl,{reduceMotion=false,cropTop=40,weaponMaskUrl=null}={}){
 if(!geometry.length)return null;
 const layer=el('svg',{class:'equipment-refinement-overlay',viewBox:'0 0 320 260',preserveAspectRatio:'xMidYMax meet','aria-hidden':'true'});
 const mask=maskUrl?occlusionMask(layer,maskUrl):null;
 const weaponMask=weaponMaskUrl&&geometry.some(v=>v.atlas)?occlusionMask(layer,weaponMaskUrl):null;
 for(const motion of geometry){
  const {visual,key,profile,x,y,angle,matrix,parentAlpha,back}=motion;
  const m=matrix.slice();m[4]+=160;m[5]+=baseline-cropTop;
  const transform='matrix('+m.map(safeNum).join(' ')+') translate('+x+' '+y+') rotate('+safeNum(angle*degrees)+')';
  if(motion.atlas){
   const behind=el('g',weaponMask?{mask:weaponMask}:{},layer);
   addWeaponMotion(el('g',{transform,opacity:parentAlpha},behind),motion,reduceMotion,0);
   const front=el('g',{'data-refinement-slot':key,'data-refinement-rank':visual.rank,...(back&&mask?{mask}:{})},layer);
   addWeaponMotion(el('g',{transform,opacity:parentAlpha},front),motion,reduceMotion,1);
   continue;
  }
  const wrapper=el('g',{'data-refinement-slot':key,'data-refinement-rank':visual.rank,...(back&&mask?{mask}:{})},layer);
  const anchored=el('g',{transform,opacity:parentAlpha},wrapper);
  const animated=el('g',{},anchored),drawn=el('g',{},animated);
  drawRefinementArt(svgPen(drawn),visual,profile);
  addTwinkle(profile,motion,reduceMotion,drawn);
 }
 return layer;
}
