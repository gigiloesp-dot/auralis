import {CAPITAL_SPRITE_REGIONS,capitalSpriteVariant,capitalSpriteKey} from '../../assets/capitalSpriteArt.js';
import {projectSurface} from '../surface.js';
const mid=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
const signed=n=>n<0?-1:1;
const clamp=(a,b,c)=>Math.min(c,Math.max(a,b));

// The asset is a single shared texture per capital prop type. Straighten
// the slope of the source fence before fitting it against either iso axis;
// the same boards, masonry, snow and proportions remain visible.
function fenceTexture(scene,key,side,art){
 const warpKey=key+(side>0?'-rise-y':'-fall-y');
 if(!scene.textures.exists(warpKey)){
  const src=scene.textures.get(key).getSourceImage(),w=src.width,h=src.height;
  const shear=(side*.5-art.fenceSlope);
  const added=Math.ceil(Math.abs(shear)*w/2)+3,height=h+2*added;
  const target=scene.textures.createCanvas(warpKey,w,height);
  if(!target)return null;
  const c=target.context;c.setTransform(1,shear,0,1,0,added-shear*w/2);
  c.drawImage(src,0,0);c.setTransform(1,0,0,1,0,0);target.refresh();
  target.capitalSpriteBase=(h*art.fenceBase+added)/height;
 }
 return {key:warpKey,base:scene.textures.get(warpKey).capitalSpriteBase};
}

export function paintCapitalSprite(scene,content,d,depth,footprint){
 const region=content.id,variant=capitalSpriteVariant(region,d);
 if(!variant||!scene.textures?.exists||!scene.add?.image)return null;
 const art=CAPITAL_SPRITE_REGIONS[region],key=capitalSpriteKey(region,variant);
 if(!scene.textures.exists(key))return null;
 let width,height,anchor,base,textureKey=key;
 if(variant==='fence'){
  const longX=Math.abs(d.groundFootprint[0].x-d.groundFootprint[1].x)>=Math.abs(d.groundFootprint[1].y-d.groundFootprint[2].y);
  const [a,b]=longX?[mid(footprint[0],footprint[3]),mid(footprint[1],footprint[2])]:
                    [mid(footprint[1],footprint[0]),mid(footprint[2],footprint[3])];
  const warp=fenceTexture(scene,key,signed((b.y-a.y)*(b.x-a.x)),art);
  if(!warp)return null;
  textureKey=warp.key;base=warp.base;anchor=mid(a,b);
  width=Math.abs(b.x-a.x)+10;
 }else{
  const west=Math.min(...footprint.map(p=>p.x)),east=Math.max(...footprint.map(p=>p.x));
  anchor={x:(west+east)/2,y:Math.max(...footprint.map(p=>p.y))};
  width=(east-west)*(variant==='castle'?1.045:1.04);
  base=variant==='castle'?art.castleBase:.973;
 }
 const source=scene.textures.get(textureKey).getSourceImage();
 height=width*source.height/source.width;
 if(variant==='fence'){
  // Preserve the familiar wall height on half-length pieces bordering gates.
  height=Math.max(height,Math.min(54,d.height)*1.25);
  const ground=projectSurface(d.x,d.y,content);
  anchor.y+=clamp(-4,ground.y-anchor.y,4)+2;
 }
 const x=anchor.x-width/2,y=anchor.y-height*base;
 const image=scene.add.image(x,y,textureKey).setOrigin(0).setDisplaySize(width,height).setDepth(depth);
 image.setData?.('capitalSprite',variant);
 const bounds={x,y,width,height,right:x+width,bottom:y+height};
 return {image,bounds};
}
