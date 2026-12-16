import {paintApprovedRoads} from './RoadAppearance.js';
import {biomeZones} from '../biomes.js';
import {climateAt,climateBoundary} from '../climate.js';
import {paintTerrainDetail} from './TerrainSurfaceDetail.js';

export const GROUND_ATLASES=Object.freeze({
 forest:Object.freeze({key:'aur210-forest',url:'./assets/terrain/forest.webp'}),
 north:Object.freeze({key:'aur210-north',url:'./assets/terrain/north.webp'}),
 ancient:Object.freeze({key:'aur210-ancient',url:'./assets/terrain/ancient.webp'}),
 desert:Object.freeze({key:'aur210-desert',url:'./assets/terrain/desert.webp'})
});
// Values are in world coordinates, not chunk-local UVs. Both the material
// patches and their lighting cross streaming seams without obvious rectangles.
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b));
const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
const mix=(a,b,t)=>a+(b-a)*t;
const hash=(x,y,n=0)=>{let r=(Math.imul(x,0x1f123bb5)^Math.imul(y,0x5f356495)^Math.imul(n,0x37a572cd))>>>0;r=Math.imul(r^(r>>>16),0x45d9f3b);r=Math.imul(r^(r>>>16),0x45d9f3b);return ((r^(r>>>16))>>>0)/4294967295;};
function noise(x,y,s,seed){
 const u=x/s,v=y/s,i=Math.floor(u),j=Math.floor(v),a=smooth(u-i),b=smooth(v-j);
 return mix(mix(hash(i,j,seed),hash(i+1,j,seed),a),mix(hash(i,j+1,seed),hash(i+1,j+1,seed),a),b);
}
const kindZones=new WeakMap();
function zonesFor(c){
 let z=kindZones.get(c);if(!z){z=biomeZones(c).filter(b=>b.rx>0&&b.ry>0&&!b.labelOnly);kindZones.set(c,z);}return z;
}
function influence(zones,type,x,y){
 let a=0;
 for(const z of zones)if(z.type===type){
  const u=(x-z.x)/z.rx,v=(y-z.y)/z.ry;
  a=Math.max(a,smooth(1.40-u*u-v*v));
 }
 return a;
}
const tint={
 forest:[0,0,0],north:[5,9,13],ancient:[2,0,-1],desert:[10,4,-3],
};
const shape={
 forest:{grain:32,size:208,weight:.50,angle:.5},
 north:{grain:34,size:207,weight:.86,angle:1.04},
 ancient:{grain:40,size:193,weight:.54,angle:-.22},
 desert:{grain:38,size:242,weight:1.16,angle:1.02},
};
// Height cues baked as fine shading. They never add colliders or alter
// a hero's speed. The existing actual desert and bridge relief stays active.
function shapeHeight(c,x,y){
 const {grain,size,weight,angle}=shape[c.id],n=noise(x,y,size*2.7,91),k=noise(x+193,y-74,size*.43,39);
 if(c.id==='desert'||c.id==='north'){
  const primary=Math.sin((x*Math.cos(angle)+y*Math.sin(angle))/grain+n*8.6+k*.82);
  if(c.id==='desert'){
   const dune=Math.max(0,.63+primary*.61)**2.8;
   return (dune*(.38+n*.80)+noise(x,y,size*.69,19)*.40)*weight;
  }
  // Two wind directions with low-frequency breaks let snowbanks taper into
  // level ground rather than repeating parallel ridges across whole fields.
  const wind=smooth((noise(x,y,490,93)-.28)*2.1);
  const secondary=Math.sin((x*.92+y*.39)/(grain*1.22)+noise(x+830,y-430,320,99)*7.4);
  const wave=mix(primary,secondary,wind);
  const bank=smooth((noise(x-700,y+260,225,98)-.19)*1.6);
  return (Math.max(0,.62+wave*.63)**2.1*(.30+bank*.89)+noise(x,y,size*.69,19)*.40)*weight;
 }
 const bump=noise(x,y,size*.55,13)*.67+noise(x,y,size*.20,12)*.33;
 return (bump*bump*(.78+n*.50))*weight;
}

export function terrainMaterialSample(c,x,y){
 if(c.dungeon||c.arena||!GROUND_ATLASES[c.id])return null;
 const z=zonesFor(c),broad=noise(x,y,1280,2),patch=noise(x,y,384,13),detail=noise(x,y,95,34);
 const p=clamp(.52*broad+.33*patch+.15*detail);
 const alternate=smooth(clamp((p-.28)*2.21)),fragment=noise(x-160,y+220,190,84),field=smooth((p-.18)/.68);
 let weights,cast;
 if(c.id==='forest'){
  const city=c.climateRevision?smooth((x-climateBoundary(c,y)+350)/700):0;
  const clearing=influence(z,'clearing',x,y),grove=Math.max(influence(z,'grove',x,y),influence(z,'pinewood',x,y));
  const woods=clamp(alternate+.27*grove-.38*clearing);
  const soil=.06+.44*smooth((fragment-.50)*2.55);
  const slab=city*(.32+.51*smooth((p-.22)*1.95));
  weights=[(1-city)*(.89-woods*.70),woods*(.14+(1-city)*.67)+.10,soil+city*.08,slab];
 }else if(c.id==='north'){
  const ash=c.climateRevision?smooth((x-climateBoundary(c,y)+350)/700):0;
  const ice=Math.max(influence(z,'icebasin',x,y),.51*influence(z,'mountainpass',x,y));
  weights=[(1-ash)*(.86-field*.70)*(1-ice*.52), (1-ash)*(.07+alternate*.52+ice*.15), (1-ash)*(.055+ice*.73+.37*smooth((p-.53)*3.2)),ash];
 }else if(c.id==='ancient'){
  // Keep the existing six climates as palette accents, while slowly
  // trading paved courts for natural shelves and moss on every map span.
  const {color}=climateAt(c,x,y),r=(color>>16)&255,g=(color>>8)&255,b=color&255;
  // climateAt already cross-fades neighboring zones. Carry its actual palette
  // through the raster rather than snapping moss on/off at a biome label.
  const damp=smooth((g-r+5)/31);
  cast=[(r-132)*.62,(g-114)*.40,(b-86)*.72];
  weights=[.09+.58*(1-field)**1.4,.09+.48*alternate,.11+.51*fragment*field,.09+.24*(1-patch)+.30*damp*(.3+patch)];
 }else{
  const waste=influence(z,'wastes',x,y),ruins=influence(z,'ruinfield',x,y);
  const oasis=influence(z,'oasis',x,y);
  const exposed=clamp(.13+.48*smooth((p-.43)*2.7)+.40*waste+.21*ruins-.19*oasis);
  weights=[(.22+.70*(1-alternate))*(1-exposed*.72),(.15+.73*alternate)*(1-exposed*.62),exposed*(.25+.60*fragment)+oasis*.16,exposed*(1-fragment)*.79];
 }
 weights=weights.map(w=>w**2.05);
 const total=weights.reduce((a,b)=>a+b,0);
 const shade=clamp((shapeHeight(c,x-12,y-8)-shapeHeight(c,x+12,y+8))*(c.id==='desert'?.55:.50),-.33,.26);
 const tintShift=c.id==='desert'?influence(z,'oasis',x,y):0;
 return {weights:weights.map(w=>w/total),light:shade+(detail-.5)*.045,moist:tintShift,...(cast?{cast}:{})};
}

const atlasPixels=new WeakMap();
const tempByScene=new WeakMap();
export function terrainAtlasAvailable(scene,c){
 return !c.dungeon&&!c.arena&&!!GROUND_ATLASES[c.id]&&!!scene.textures?.exists(GROUND_ATLASES[c.id].key)&&!!scene.textures?.createCanvas&&typeof document!=='undefined';
}
function tileData(image){
 const cached=atlasPixels.get(image);if(cached)return cached;
 const canvas=document.createElement('canvas'),size=Math.floor(Math.min(image.width,image.height)/2);
 canvas.width=2*size;canvas.height=2*size;const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0,canvas.width,canvas.height);
 const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;
 const atlas={size,width:canvas.width,data};atlasPixels.set(image,atlas);return atlas;
}
function nearestMirrored(world,freq,size){
 const period=(size-1)*2,coord=Math.floor(world*freq);
 const u=((coord%period)+period)%period;
 return u>size-1?period-u:u;
}
const SAMPLE_SPAN={
 forest:[221,277,290,327],north:[247,282,260,308],ancient:[344,346,253,277],desert:[265,332,305,345],
};
function materialRaster(scene,c,chunk,atlas){
 // Up to 256x256 pixels per 512x512 chunk, at normal gameplay density.
 // Reuse a single scratch raster. It is not uploaded and is not retained
 // per region. The persistent allocation is the existing chunk texture.
 let scratch=tempByScene.get(scene);
 if(!scratch){scratch=document.createElement('canvas');tempByScene.set(scene,scratch);}
 const w=Math.ceil(chunk.width/2),h=Math.ceil(chunk.height/2);
 if(scratch.width!==w)scratch.width=w;if(scratch.height!==h)scratch.height=h;
 const ctx=scratch.getContext('2d'),buf=ctx.createImageData(w,h),pixels=buf.data;
 const nx=Math.ceil(chunk.width/16),ny=Math.ceil(chunk.height/16),grid=[];
 for(let y=0;y<=ny;y++){
  const row=[];
  for(let x=0;x<=nx;x++){
   const m=terrainMaterialSample(c,chunk.x+x*16,chunk.y+y*16);
   row.push([...m.weights,m.light,m.moist,...(m.cast||[])]);
  }grid.push(row);
 }
 const px=[],py=[],span=SAMPLE_SPAN[c.id],size=atlas.size,source=atlas.data,base=tint[c.id],casts=c.id==='ancient';
 for(let i=0;i<4;i++){
  const ux=new Int32Array(w),vy=new Int32Array(h),f=size/span[i];
  for(let x=0;x<w;x++)ux[x]=(nearestMirrored(chunk.x+x*2+1+i*29,f,size)+(i%2)*size)*4;
  for(let y=0;y<h;y++)vy[y]=(nearestMirrored(chunk.y+y*2+1+i*61,f,size)+(i>>1)*size)*atlas.width*4;
  px.push(ux);py.push(vy);
 }
 for(let y=0;y<h;y++){
  const fy=(y*2+1)/16,j=Math.floor(fy),v=fy-j,rowA=grid[j],rowB=grid[j+1];
  for(let x=0;x<w;x++){
   const fx=(x*2+1)/16,i=Math.floor(fx),u=fx-i,a=rowA[i],b=rowA[i+1],e=rowB[i],f=rowB[i+1];
   const aa=(1-u)*(1-v),bb=u*(1-v),ee=(1-u)*v,ff=u*v;
   let r=0,g=0,bl=0;
   for(let k=0;k<4;k++){
    const weight=a[k]*aa+b[k]*bb+e[k]*ee+f[k]*ff,j=px[k][x]+py[k][y];
    r+=source[j]*weight;g+=source[j+1]*weight;bl+=source[j+2]*weight;
   }
   const lighting=1+a[4]*aa+b[4]*bb+e[4]*ee+f[4]*ff;
   const moist=a[5]*aa+b[5]*bb+e[5]*ee+f[5]*ff;
   const dst=(y*w+x)*4;
   if(casts){
    pixels[dst]=r*lighting+base[0]+a[6]*aa+b[6]*bb+e[6]*ee+f[6]*ff;
    pixels[dst+1]=g*lighting+base[1]+a[7]*aa+b[7]*bb+e[7]*ee+f[7]*ff;
    pixels[dst+2]=bl*lighting+base[2]+a[8]*aa+b[8]*bb+e[8]*ee+f[8]*ff;
   }else{
    pixels[dst]=r*lighting+base[0]-moist*27;
    pixels[dst+1]=g*lighting+base[1]+moist*8;
    pixels[dst+2]=bl*lighting+base[2]-moist*12;
   }
   pixels[dst+3]=255;
  }
 }
 ctx.putImageData(buf,0,0);return scratch;
}
export function composeTerrainChunk(scene,c,chunk,key,decalsKey,roads){
 const {key:artKey}=GROUND_ATLASES[c.id],image=scene.textures.get(artKey).getSourceImage();
 const atlas=tileData(image),raster=materialRaster(scene,c,chunk,atlas);
 const texture=scene.textures.createCanvas(key,chunk.width,chunk.height),ctx=texture.context;
 ctx.drawImage(raster,0,0,chunk.width,chunk.height);
 paintTerrainDetail(ctx,c,chunk,terrainMaterialSample);
 paintApprovedRoads(ctx,scene,c,chunk,roads);
 ctx.drawImage(scene.textures.get(decalsKey).getSourceImage(),0,0);
 texture.refresh();
}
