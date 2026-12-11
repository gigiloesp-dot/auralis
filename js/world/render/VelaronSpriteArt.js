import {projectSurface} from '../surface.js';
import {velaronSpriteKey} from '../../assets/capitalSpriteArt.js';

const art=Object.freeze({
 ward:{base:.968,slope:-.227}
});
// On the new drawings the nearest, shared masonry corner is painted
// explicitly. Pin that corner to the surveyed ground polygon and scale the
// sprite uniformly; shearing an entire roof or door breaks its perspective.
const solidAnchors=Object.freeze({
 hall:{x:.415,y:.982,scale:1.04},
 market:{x:.398,y:.982,scale:1.13},
 'cottage-teal':{x:.533,y:.983,scale:1.035},
 'cottage-clay':{x:.564,y:.984,scale:1.045}
});
export function velaronSolidFrame(kind,footprint,source){
 const anchor=solidAnchors[kind];if(!anchor)return null;
 const span=Math.max(...footprint.map(p=>p.x))-Math.min(...footprint.map(p=>p.x));
 const width=span*anchor.scale,height=width*source.height/source.width,near=footprint[2];
 return {x:near.x-anchor.x*width,y:near.y-anchor.y*height,width,height};
}

export function velaronSpriteKind(d){
 if(d.style==='citadel-open-gate')return 'gatehouse';
 if(d.style==='citadel-keep')return 'hall';
 if(d.style==='citadel-tower')return 'tower';
 if(d.style==='citadel-wall')return 'ward';
 if(d.style?.startsWith('citadel-stall-'))return 'market';
 if(d.id?.startsWith('riverhaven-capital-house-'))return d.style==='cottage-1'?'cottage-teal':'cottage-clay';
 return null;
}

function fitArt(scene,key,kind,towards,width,height){
 const src=scene.textures.get(key).getSourceImage(),w=src.width,h=src.height;
 const facing=kind==='ward'&&towards>0?-1:1;
 const shear=(towards-(facing===1?art[kind].slope:-art[kind].slope)*(height/h)/(width/w))*(width/w)/(height/h);
 const adjusted=Math.round(shear*32)/32,pad=Math.ceil(Math.abs(adjusted)*w*.5)+2;
 const cacheKey=key+'-iso-'+facing+'-'+Math.round(adjusted*32);
 if(!scene.textures.exists(cacheKey)){
  const tex=scene.textures.createCanvas(cacheKey,w,h+2*pad);
  if(!tex)return null;
  const c=tex.context;
  c.setTransform(facing,adjusted*facing,0,1,facing===1?0:w,pad-adjusted*w/2+(facing===1?0:adjusted*w));
  c.drawImage(src,0,0);
  c.resetTransform();
  tex.refresh();
 }
 return {cacheKey,height:height*(h+2*pad)/h,base:(art[kind].base*h+pad)/(h+2*pad)};
}

// Trace only the inward curtain spur, behind the left tower. Keep the
// approved gate's stone, tower outline, shadows and entrance alignment.
const innerWing=[
 [0,0],[155,0],[155,164],[157,175],[143,186],[130,194],[120,203],
 [113,215],[115,225],[127,235],[129,252],[128,269],[124,280],
 [120,296],[123,311],[121,330],[119,350],[117,371],[111,393],
 [105,410],[108,428],[105,442],[0,458]
];
function gateWithoutInnerWing(scene,key,src){
 const cropped=key+'-open-plaza';
 if(!scene.textures.exists(cropped)){
  const tex=scene.textures.createCanvas(cropped,src.width,src.height);
  if(!tex)return key;
  const g=tex.context,sx=src.width/685,sy=src.height/483;
  g.drawImage(src,0,0);
  g.globalCompositeOperation='destination-out';
  g.beginPath();
  for(const [i,[x,y]] of innerWing.entries()){
   if(i)g.lineTo(x*sx,y*sy);else g.moveTo(x*sx,y*sy);
  }
  g.closePath();g.fillStyle='#fff';g.fill();
  g.globalCompositeOperation='source-over';tex.refresh();
 }
 return cropped;
}

export function paintVelaronSprite(scene,content,d,depth,footprint){
 const kind=velaronSpriteKind(d);
 if(content.id!=='forest'||!kind||!scene.textures?.exists||!scene.textures.createCanvas||!scene.add?.image)return null;
 const key=velaronSpriteKey(kind);
 if(!scene.textures.exists(key))return null;
 const src=scene.textures.get(key).getSourceImage(),[a,,c]=footprint;
 // Gate and corner tower now come as complete orthographic objects, with
 // their wall thickness and cylindrical return painted into the same image.
 // Never warp a tower or reconstruct an arch from its front silhouette.
 if(kind==='gatehouse'||kind==='tower'){
  const projected=projectSurface(d.x,d.y,content);
  const span=Math.max(...footprint.map(p=>p.x))-Math.min(...footprint.map(p=>p.x));
  const width=kind==='gatehouse'?363:span*1.04,height=width*src.height/src.width;
  const x=projected.x-width*(kind==='gatehouse'?.602:.5);
  const y=projected.y-height*(kind==='gatehouse'?.837:.981)+(kind==='gatehouse'?1:13);
  const artKey=kind==='gatehouse'?gateWithoutInnerWing(scene,key,src):key;
  const image=scene.add.image(x,y,artKey).setOrigin(0).setDisplaySize(width,height).setDepth(depth).setName('velaron-painted-'+kind);
  image.setData?.('velaronAsset',kind);
  if(kind==='gatehouse')image.setData?.('velaronGateDepth',width*.162);
  return {image,bounds:{x,y,width,height,right:x+width,bottom:y+height}};
 }
 const solid=velaronSolidFrame(kind,footprint,src);
 if(solid){
  const {x,y,width,height}=solid;
  const image=scene.add.image(x,y,key).setOrigin(0).setDisplaySize(width,height).setDepth(depth).setName('velaron-painted-'+kind);
  image.setData?.('velaronAsset',kind);
  return {image,bounds:{...solid,right:x+width,bottom:y+height}};
 }
 const visualWidth=Math.max(...footprint.map(p=>p.x))-Math.min(...footprint.map(p=>p.x));
 const center=kind==='ward'?{x:(a.x+c.x)/2,y:(a.y+c.y)/2}:projectSurface(d.x,d.y,content);
 const onX=Math.abs(d.groundFootprint[0].x-d.groundFootprint[1].x)>Math.abs(d.groundFootprint[1].y-d.groundFootprint[2].y);
 const width=visualWidth-10,height=98;
 const framed=fitArt(scene,key,kind,onX?.5:-.47,width,height);
 if(!framed)return null;
 const baseShift=6;
 const y=center.y-framed.height*framed.base+baseShift,x=center.x-width/2;
 const image=scene.add.image(x,y,framed.cacheKey).setOrigin(0).setDisplaySize(width,framed.height).setDepth(depth).setName('velaron-painted-'+kind);
 image.setData?.('velaronAsset',kind);
 return {image,bounds:{x,y,width,height:framed.height,right:x+width,bottom:y+framed.height}};
}

// Ground-projected mass: bevels and contact shadows are drawn from the actual
// polygon, so their perspective is shared with the walkable paving.
export function paintVelaronPlinth(scene,content,d,depth){
 if(!d.id.startsWith('riverhaven-capital-')||!['capitalHouse','capitalStall'].includes(d.kind)||!scene.add?.graphics)return null;
 const g=scene.add.graphics().setName('velaron-plinth-'+d.id).setDepth(depth-1);
 const hall=d.style==='citadel-keep',stall=d.kind==='capitalStall',points=d.groundFootprint.map(({x,y})=>projectSurface(x,y,content));
 const center=projectSurface(d.x,d.y,content);
 const band=(k,z,dx=0,dy=0)=>points.map(p=>({x:center.x+(p.x-center.x)*k+dx,y:center.y+(p.y-center.y)*k+dy-z}));
 const polygon=(p,c,a=1)=>g.fillStyle(c,a).fillPoints(p,true);
 for(const [k,dx,dy,a] of [[1.38,11,8,.11],[1.23,9,7,.13],[1.105,6,5,.18]])polygon(band(k,0,dx,dy),0x2d251c,a);
 const low=band(stall?1.12:1.04,0),top=band(stall?1.1:1.015,stall?6:9);
 polygon([low[1],low[2],top[2],top[1]],stall?0x675139:0x85745b);
 polygon([low[2],low[3],top[3],top[2]],stall?0x4c3b2b:0x71624e);
 polygon(top,stall?0x967854:0xa09376);
 for(const [i,j] of [[1,2],[2,3]]){
  g.lineStyle(1.4,stall?0xbfa37a:0xdfcd9f,.77).strokePoints([top[i],top[j]],false);
  for(let n=1;n<Math.round(d.r/11);n++){
   const t=n/Math.round(d.r/11),at=(p,q)=>({x:p.x+(q.x-p.x)*t,y:p.y+(q.y-p.y)*t});
   g.lineStyle(.85,0x514535,.64).strokePoints([at(low[i],low[j]),at(top[i],top[j])],false);
  }
 }
 if(hall){
  const first=d.groundFootprint[1],last=d.groundFootprint[2];
  const p=(u,v,z)=>{const a=projectSurface(first.x+u,first.y+(last.y-first.y)*v,content);a.y-=z;return a;};
  for(let j=2;j>=0;j--){
   const u=3+j*8,hi=9-j*3,v=.32-j*.017,w=.67+j*.017;
   polygon([p(u,v,hi),p(u+8,v,hi),p(u+8,w,hi),p(u,w,hi)],0xb1a082);
   polygon([p(u+8,v,hi-3),p(u+8,w,hi-3),p(u+8,w,hi),p(u+8,v,hi)],0x786a55);
   g.lineStyle(1.2,0xe6d4ad,.87).strokePoints([p(u+8,v,hi),p(u+8,w,hi)],false);
  }
 }
 return g;
}
