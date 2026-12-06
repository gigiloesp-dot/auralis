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
 const facing=towards>0?1:-1;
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
 const width=kind==='gatehouse'?280:kind==='tower'?visualWidth*.92:kind==='hall'?visualWidth*1.17:kind==='market'?visualWidth*1.23:visualWidth-10;
 const height=kind==='ward'?98:width*src.height/src.width*(kind==='market'?.97:kind==='hall'?.91:1.04);
 const framed=fitArt(scene,key,kind,kind==='tower'?-0.14:kind==='gatehouse'?-.33:kind==='ward'&&onX?.5:-.47,width,height);
 if(!framed)return null;
 const baseShift=kind==='hall'?30:kind==='market'?13:kind==='ward'?6:kind==='tower'?9:4;
 const y=center.y-framed.height*framed.base+baseShift,x=center.x-width/2;
 const image=scene.add.image(x,y,framed.cacheKey).setOrigin(0).setDisplaySize(width,framed.height).setDepth(depth).setName('velaron-painted-'+kind);
 image.setData?.('velaronAsset',kind);
 return {image,bounds:{x,y,width,height:framed.height,right:x+width,bottom:y+framed.height}};
}
