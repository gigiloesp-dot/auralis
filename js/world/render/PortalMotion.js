// Portals breathe brighter and dimmer without moving. For painted art, the
// pulse layer is a registered copy of the ORIGINAL luminous pixels (not a
// drawn ellipse/spiral). Procedural art can pulse its actual light object.
export const portalTone=Object.freeze({
 'portal-stone-gray':'cyan','portal-stone-snow':'ice','portal-stone-gold':'amber','portal-stone-violet':'violet','portal-stone-redrock':'ember'
});
const OPENINGS=Object.freeze({
 'portal-stone-gray':[.50,.61,.143,.273],
 'portal-stone-snow':[.50,.61,.143,.273],
 'portal-stone-gold':[.50,.55,.183,.295],
 'portal-stone-violet':[.50,.57,.171,.293],
 'portal-stone-redrock':[.47,.61,.145,.263],
 legacy:[.50,.64,.217,.255]
});
const smooth=(a,b,n)=>{const t=Math.max(0,Math.min(1,(n-a)/(b-a)));return t*t*(3-2*t);};
function affinity(r,g,b,tone){
 if(tone==='amber')return smooth(151,215,r)*smooth(23,87,r-b)*smooth(77,139,g);
 if(tone==='ember')return smooth(138,205,r)*smooth(29,91,r-b)*smooth(24,78,r-g);
 if(tone==='violet')return smooth(42,148,b)*smooth(8,48,b-g)*smooth(-11,21,r-g);
 return smooth(95,164,b)*smooth(12,65,b-r)*smooth(-2,33,g-r);
}

// Reuse the aperture's exact internal brushwork. The wide soft-edged
// coordinate fence excludes remote glints; hue and luminance isolate the
// source glow even where a stone lip lies inside the broad bounds.
export function extractPortalEmission(image,textureKey,tone){
 const {data,width,height}=image,[cx,cy,rx,ry]=OPENINGS[textureKey]||OPENINGS.legacy;
 let count=0;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const i=(y*width+x)*4,a=data[i+3];
  if(a<18){data[i+3]=0;continue;}
  const dx=Math.abs((x+.5)/width-cx)/rx,dy=Math.abs((y+.5)/height-cy)/ry;
  const edge=(1-smooth(.70,1.04,dx))*(1-smooth(.72,1.06,dy));
  if(edge<=0){data[i+3]=0;continue;}
  const r=data[i],g=data[i+1],b=data[i+2];
  const confidence=affinity(r,g,b,tone);
  data[i+3]=Math.round(a*confidence*edge);
  if(data[i+3]===0)continue;
  count++;
  // Lift the actual painted RGB rather than substituting a generic pattern.
  const shine=.38+.21*confidence;
  data[i]=r+(255-r)*shine;data[i+1]=g+(255-g)*shine;data[i+2]=b+(255-b)*shine;
 }
 return count;
}

function sourceGlow(scene,textureKey,tone){
 const key='auralis-portal-emission-'+textureKey;
 if(scene.textures.exists(key))return key;
 const source=scene.textures.get?.(textureKey)?.getSourceImage?.();
 if(!source?.width||!source?.height||!scene.textures.createCanvas)return null;
 // Preserve cutout alignment, but keep the one-per-source readable texture small.
 const ratio=Math.min(1,360/Math.max(source.width,source.height));
 const w=Math.max(1,Math.round(source.width*ratio)),h=Math.max(1,Math.round(source.height*ratio));
 const canvas=scene.textures.createCanvas(key,w,h),ctx=canvas?.context;
 try{
  ctx.drawImage(source,0,0,w,h);
  const emission=ctx.getImageData(0,0,w,h);
  if(!extractPortalEmission(emission,textureKey,tone)){scene.textures.remove?.(key);return null;}
  ctx.putImageData(emission,0,0);canvas.refresh();return key;
 }catch{
  // Missing/offline/cross-origin art still draws normally, without a substitute.
  scene.textures.remove?.(key);return null;
 }
}

export function paintPortalPulseTarget(scene,lifetime,light,{tone='cyan',low=.68,high=1,reduced=1}={}){
 if(!light)return null;
 light.setData?.('portalMotion',true);
 light.setData?.('portalTone',tone);
 const media=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
 if(media?.matches||!scene?.tweens?.add){light.alpha=reduced;return light;}
 light.alpha=low;
 const pulse=scene.tweens.add({targets:light,alpha:high,duration:1260,yoyo:true,repeat:-1,ease:'Sine.easeInOut'});
 lifetime?.once?.('destroy',()=>pulse?.remove?.());
 return light;
}

export function paintSpritePortalMotion(scene,owner,image,textureKey,{originY=.94,tone=portalTone[textureKey]||'cyan'}={}){
 const w=image?.displayWidth,h=image?.displayHeight;
 if(!owner?.add||!scene?.tweens?.add||!scene?.textures?.exists||!scene.add?.image||!(w>0&&h>0))return null;
 if(!Object.hasOwn(OPENINGS,textureKey)&&!textureKey.startsWith('auralis-dungeon-cave-'))return null;
 const key=sourceGlow(scene,textureKey,tone);if(!key)return null;
 const glow=scene.add.image(image.x||0,image.y||0,key).setOrigin(.5,originY);
 // Phaser's display size registers this lower-resolution emissive texture
 // against the image's exact anchor, size and ground contact.
 glow.setDisplaySize(w,h);owner.add(glow);
 return paintPortalPulseTarget(scene,glow,glow,{tone,low:.09,high:.73,reduced:.20});
}
