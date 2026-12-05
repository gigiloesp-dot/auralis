import {PALADIN_GAIT_KEY} from './animations/paladinGait.js';

export const PALADIN_LINEN_KEY='paladin-starter-linen-a';
export const PALADIN_LINEN_DIR='assets/actors/heroes/base/paladin-linen/';
export const PALADIN_STARTER_SWORD='weapon_paladin_0';
export const PALADIN_STARTER_SHIELD='paladinStarterShield';
export const PALADIN_WEAPON_ART=Object.freeze({
 sword:{key:'paladin-starter-sword-a',url:'assets/equipment/paladin-starter/sword-a.svg'},
 shield:{key:'paladin-starter-shield-b',url:'assets/equipment/paladin-starter/shield-b.svg'},
});
export const PALADIN_LINEN_PIECES=Object.freeze({
 pants:['pants_0','leatherPants'],boots:['boots_0','leatherBoots'],
 chest:['chest_0','leatherVest'],gloves:['gloves_0','leatherGloves'],
});
export function queuePaladinLinen(scene){
 if(!scene.textures.exists(PALADIN_LINEN_KEY)){
  const remote=document.querySelector('meta[name=paladin-wardrobe-asset-base]')?.content;
  // Ordinary checkouts stay self-contained; the test site's size-limited
  // distribution may supply the same immutable Git object files via CDN.
  const path=(remote?new URL(PALADIN_LINEN_DIR,remote).href:PALADIN_LINEN_DIR);
  scene.load.multiatlas(PALADIN_LINEN_KEY,path+'atlas.json',remote?'':path,remote?path:undefined);
 }
 for(const art of Object.values(PALADIN_WEAPON_ART))if(!scene.textures.exists(art.key))scene.load.svg(art.key,art.url);
}
export function paladinLinenFrame(key,frame){
 const n=Number(frame);
 if(!Number.isInteger(n)||n<0)return null;
 if(key===PALADIN_GAIT_KEY)return n<936?'g/'+n:null;
 if(!/^actor-paladin-skill-[0-4]$/.test(key)||n>=1200)return null;
 const cycle=n%10,dir=(n/10|0)%8;
 if(cycle===0||cycle===9)return 'g/'+dir;
 return Math.floor(n/240)+'/'+n;
}
export class PaladinStarterWardrobe{
 constructor(scene,parent,body,hero){
  Object.assign(this,{scene,parent,body,hero,views:{},drawn:new Set()});
 }
 update(){
  this.drawn.clear();
  const b=this.body,pose=paladinLinenFrame(b.texture.key,b.frame.name);
  const atlas=pose&&this.scene.textures.exists(PALADIN_LINEN_KEY)?this.scene.textures.get(PALADIN_LINEN_KEY):null;
  const order=Object.keys(PALADIN_LINEN_PIECES);
  for(const [i,slot] of order.entries()){
   let layer=this.views[slot];
   const item=this.hero.equipment?.[slot];
   const frame=atlas&&PALADIN_LINEN_PIECES[slot].includes(item?.id)?slot+'/'+pose:null;
   if(!frame||!atlas.has(frame)){layer?.setVisible(false);continue;}
   if(!layer){
    layer=this.views[slot]=this.scene.add.image(0,0,PALADIN_LINEN_KEY,frame);
    const earlier=order.slice(0,i).filter(piece=>this.views[piece]).length;
    this.parent.addAt(layer,this.parent.getIndex(b)+1+earlier);
   }else if(layer.frame.name!==frame)layer.setFrame(frame);
   layer.setPosition(b.x,b.y).setOrigin(b.originX,b.originY).setScale(b.scaleX,b.scaleY)
    .setRotation(b.rotation).setFlipX(b.flipX).setAlpha(b.alpha).setVisible(true);
   if(b.isTinted)layer.setTint(b.tintTopLeft);else layer.clearTint();
   this.drawn.add(slot);
  }
  return this.drawn;
 }
 destroy(){for(const layer of Object.values(this.views))layer.destroy();}
}
