import {MAGE_GAIT_KEY} from './animations/mageGait.js';
import {MAGE_COMBO_KEY} from './animations/mageCombo.js';
import {MAGE_SKILL_KEY} from './animations/mageSkillPoses.js';
import {MAGE_WARDROBE_PAGES,mageWardrobeFrames} from './mageWardrobeFrames.js';
export const MAGE_WARDROBE_PIECES=Object.freeze({
 pants:['pants_0','leatherPants'],boots:['boots_0','leatherBoots'],
 chest:['chest_0','leatherVest'],gloves:['gloves_0','leatherGloves'],
});
const order=Object.keys(MAGE_WARDROBE_PIECES),WIDTH=64,HEIGHT=87,STRIDE=14;
const pages=i=>'mage-cloth-b-'+i,cache=new WeakSet();
let records;
export function queueMageWardrobe(scene){
 for(let i=0;i<MAGE_WARDROBE_PAGES;i++)if(!scene.textures.exists(pages(i)))
  scene.load.image(pages(i),'assets/equipment/mage-starter/wardrobe/page-'+i+'.webp');
 scene.load.once('complete',()=>register(scene.textures));
}
function register(textures){
 if(cache.has(textures))return true;
 if(Array.from({length:MAGE_WARDROBE_PAGES},(_,p)=>p).some(p=>!textures.exists(pages(p))))return false;
 records??=new DataView(Uint8Array.from(atob(mageWardrobeFrames),c=>c.charCodeAt(0)).buffer);
 for(let i=0;i<records.byteLength/STRIDE;i++){
  const at=i*STRIDE,get=d=>records.getUint16(at+d*2,true);
  const texture=textures.get(pages(get(0))),name=String(i);
  if(!texture.has(name))texture.add(name,0,get(1),get(2),get(3),get(4)).setTrim(WIDTH,HEIGHT,get(5),get(6),get(3),get(4));
 }
 cache.add(textures);return true;
}
export function mageWardrobeIndex(key,frame){
 const f=Number(frame);
 if(!Number.isInteger(f)||f<0)return null;
 if(key===MAGE_GAIT_KEY&&f<648)return f;
 if(key===MAGE_COMBO_KEY&&f<288)return 648+f;
 if(key===MAGE_SKILL_KEY&&f<1200)return 936+f;
 return null;
}
export class MageStarterWardrobe {
 constructor(scene,parent,body,hero){
  Object.assign(this,{scene,parent,body,hero,views:{},drawn:new Set()});
 }
 update(){
  this.drawn.clear();
  const b=this.body,idx=mageWardrobeIndex(b.texture.key,b.frame.name);
  const ready=idx!==null&&register(this.scene.textures);
  for(const [i,slot]of order.entries()){
   let layer=this.views[slot];
   if(!ready||!MAGE_WARDROBE_PIECES[slot].includes(this.hero.equipment?.[slot]?.id)){layer?.setVisible(false);continue;}
   const index=idx*4+i,key=pages(records.getUint16(index*STRIDE,true)),frame=String(index);
   if(!layer){
    layer=this.views[slot]=this.scene.add.image(0,0,key,frame);
    const earlier=order.slice(0,i).filter(piece=>this.views[piece]).length;
    this.parent.addAt(layer,this.parent.getIndex(b)+1+earlier);
   }else if(layer.texture.key!==key||layer.frame.name!==frame)layer.setTexture(key,frame);
   layer.setPosition(b.x,b.y).setOrigin(b.originX,b.originY)
    .setScale(b.scaleX*b.frame.realWidth/WIDTH,b.scaleY*b.frame.realHeight/HEIGHT)
    .setRotation(b.rotation).setFlipX(b.flipX).setAlpha(b.alpha).setVisible(true);
   if(b.isTinted)layer.setTint(b.tintTopLeft);else layer.clearTint();
   this.drawn.add(slot);
  }
  return this.drawn;
 }
 destroy(){for(const layer of Object.values(this.views))layer.destroy();}
}
