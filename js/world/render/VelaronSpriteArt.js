import {projectSurface} from '../surface.js';
import {velaronSpriteKey} from '../../assets/capitalSpriteArt.js';

const art=Object.freeze({
 gatehouse:{base:.967,slope:0},
 hall:{base:.943,slope:.065},
 ward:{base:.968,slope:-.227},
 market:{base:.939,slope:-.244},
 tower:{base:.973,slope:0}
});

export function velaronSpriteKind(d){
 if(d.style==='citadel-open-gate')return 'gatehouse';
 if(d.style==='citadel-keep')return 'hall';
 if(d.style==='citadel-tower')return 'tower';
 if(d.style==='citadel-wall')return 'ward';
 if(d.style?.startsWith('citadel-stall-'))return 'market';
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

export function paintVelaronSprite(scene,content,d,depth,footprint){
 const kind=velaronSpriteKind(d);
 if(content.id!=='forest'||!kind||!scene.textures?.exists||!scene.textures.createCanvas||!scene.add?.image)return null;
 const key=velaronSpriteKey(kind);
 if(!scene.textures.exists(key))return null;
 const src=scene.textures.get(key).getSourceImage(),[a,b,c,f]=footprint;
 const visualWidth=Math.max(...footprint.map(p=>p.x))-Math.min(...footprint.map(p=>p.x));
 const center=kind==='ward'?{x:(a.x+c.x)/2,y:(a.y+c.y)/2}:projectSurface(d.x,d.y,content);
 const onX=Math.abs(d.groundFootprint[0].x-d.groundFootprint[1].x)>Math.abs(d.groundFootprint[1].y-d.groundFootprint[2].y);
 const width=kind==='gatehouse'?280:kind==='tower'?visualWidth*.92:kind==='hall'?visualWidth*1.17:kind==='market'?visualWidth*1.38:visualWidth-10;
 const height=kind==='ward'?98:width*src.height/src.width*(kind==='market'?1.06:kind==='hall'?.91:1.04);
 const framed=fitArt(scene,key,kind,kind==='tower'?-0.14:kind==='gatehouse'?-.33:kind==='ward'?(onX?.5:-.47):kind==='hall'?-.22:-.28,width,height);
 if(!framed)return null;
 const baseShift=kind==='hall'?30:kind==='market'?13:kind==='ward'?6:kind==='tower'?9:4;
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
