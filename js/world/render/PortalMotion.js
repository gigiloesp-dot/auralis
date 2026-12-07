// One shared, prebaked texture per light color. The only active tween rotates
// a disk with soft trails; an outer container maps the disk to the opening's
// ellipse without rotating the stone, label, collider or interaction area.
const PALETTES=Object.freeze({
 cyan:['#135884','#3bafff','#b6edff'],
 ice:['#356a9a','#77cef9','#e0faff'],
 amber:['#91521b','#ffc168','#fff2c4'],
 ember:['#911f16','#ff6532','#ffddb5'],
 violet:['#462289','#bb85ff','#f2dcff'],
 mint:['#1b6666','#5be5d2','#d1fff5']
});
export const portalTone=Object.freeze({'portal-stone-gray':'cyan','portal-stone-snow':'ice','portal-stone-gold':'amber','portal-stone-violet':'violet','portal-stone-redrock':'ember'});
// [image-relative center x, center y, half width, half height]. Keep the
// effect inside the illuminated mouth, including at the tightest rotation.
const OPENINGS=Object.freeze({
 'portal-stone-gray':[.50,.61,.094,.218],
 'portal-stone-snow':[.50,.61,.094,.218],
 'portal-stone-gold':[.50,.50,.145,.263],
 'portal-stone-violet':[.50,.52,.157,.246],
 'portal-stone-redrock':[.47,.61,.096,.211]
});
const SIZE=112,HALF=SIZE*.5,TAU=Math.PI*2;
const rgba=(hex,alpha)=>hex+Math.round(Math.max(0,Math.min(1,alpha))*255).toString(16).padStart(2,'0');
function vortexTexture(scene,tone){
 const key='auralis-portal-vortex-'+tone;
 if(scene.textures.exists(key))return key;
 const texture=scene.textures.createCanvas(key,SIZE,SIZE),g=texture?.context;if(!g)return null;
 const [deep,light,core]=PALETTES[tone];
 g.save();g.translate(HALF,HALF);g.lineCap='round';
 const haze=g.createRadialGradient(0,0,1,0,0,HALF);
 haze.addColorStop(0,rgba(core,.34));haze.addColorStop(.33,rgba(light,.20));haze.addColorStop(.68,rgba(deep,.30));haze.addColorStop(1,rgba(deep,0));
 g.fillStyle=haze;g.fillRect(-HALF,-HALF,SIZE,SIZE);
 // Curved filaments: broad colored bloom, narrow pale leading edge, and
 // sparse motes following the same spiral rather than rotating the backdrop.
 for(let branch=0;branch<4;branch++){
  const phase=branch*TAU/4;
  for(let i=0;i<34;i++){
   const point=j=>{const t=j/34,a=phase+t*2.82,r=8+t*42;return [Math.cos(a)*r,Math.sin(a)*r];};
   const t=i/34,f=Math.sin(Math.PI*t)*(.47+.25*t),p=point(i),q=point(i+1);
   const arc=(hex,alpha,width)=>{g.beginPath();g.moveTo(...p);g.lineTo(...q);g.strokeStyle=rgba(hex,alpha);g.lineWidth=width;g.stroke();};
   arc(deep,f*.70,10*(1-t*.58));arc(light,f*.65,5*(1-t*.58));arc(core,f*.94,2.1*(1-t*.54));
   if(i%8===branch+1){
    const dx=Math.cos(phase+t*3.47)*3.2,dy=Math.sin(phase+t*3.47)*3.2,r=1.1+(i%3)*.51;
    g.beginPath();g.arc(p[0]+dx,p[1]+dy,r,0,TAU);g.fillStyle=rgba(core,f*.93);g.fill();
   }
  }
 }
 g.restore();texture.refresh();return key;
}

export function paintPortalMotion(scene,owner,{x=0,y=-40,rx=18,ry=29,tone='cyan',alpha=.86,reverse=false}={}){
 if(!owner?.add||!scene?.textures?.createCanvas||!scene?.tweens?.add||!scene.add?.container||!scene.add?.image)return null;
 const palette=Object.hasOwn(PALETTES,tone)?tone:'cyan',key=vortexTexture(scene,palette);if(!key)return null;
 const root=scene.add.container(x,y).setScale(rx/HALF,ry/HALF).setData('portalMotion',true).setData('portalTone',palette);
 const ghost=scene.add.image(0,0,key).setScale(.61),spin=scene.add.image(0,0,key);
 ghost.alpha=alpha*.35;ghost.angle=137;spin.alpha=alpha;spin.angle=reverse?17:-17;
 root.add([ghost,spin]);owner.add(root);
 const media=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
 if(!media?.matches&&scene.tweens?.add){
  const turn=scene.tweens.add({targets:spin,angle:spin.angle+(reverse?-360:360),duration:1740,repeat:-1,ease:'Linear'});
  root.once('destroy',()=>turn?.remove?.());
 }
 return root;
}

export function paintSpritePortalMotion(scene,owner,image,textureKey,{originY=.94}={}){
 const mask=OPENINGS[textureKey],w=image?.displayWidth,h=image?.displayHeight;
 if(!mask||!(w>0&&h>0))return null;
 const [cx,cy,rx,ry]=mask;
 return paintPortalMotion(scene,owner,{x:(cx-.5)*w,y:(cy-originY)*h,rx:rx*w,ry:ry*h,tone:portalTone[textureKey]});
}
