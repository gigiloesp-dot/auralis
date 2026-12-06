import {clothMaterial,fittedClothPipeline} from './FittedClothPipeline.js';
import {MAGE_TIER_KEY,MAGE_TIER_CELL,MAGE_TIER_COLUMNS,MAGE_FALLBACK_TONES,MAGE_HEM_LENGTH,mageRobeHemFrame,mageTier,registerMageRobeHems} from './MageTierProfile.js';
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
const MAGE_PIPELINE={
 pipelineName:'AuralisMageWardrobe',textureKey:MAGE_TIER_KEY,dataKey:'mageWardrobe',
 cell:{width:MAGE_TIER_CELL,height:MAGE_TIER_CELL},columns:MAGE_TIER_COLUMNS,
 padding:slot=>slot==='chest'?[20,8]:slot==='pants'?[26,10]:[20,13],
};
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
 updateRobeHem(tier,direction,anchors){
  for(const layer of this.hems||[])layer?.setVisible(false);
  if(tier<3||!anchors?.leftHip||!anchors?.rightHip||!this.drawn.has('chest'))return;
  const b=this.body,short=direction==='e'||direction==='w',rear=direction.startsWith('n');
  const legs=[['left',anchors.leftHip],['right',anchors.rightHip]].sort((x,y)=>x[1].x-y[1].x);
  registerMageRobeHems(this.scene.textures.get(MAGE_TIER_KEY));
  this.hems??=[];
  for(const [i,[side,hip]]of legs.entries()){
   const knee=anchors[side+'Knee'],f=mageRobeHemFrame(tier,rear?1-i:i);
   if(!knee)continue;
   const node=this.hems[i]??(this.hems[i]=this.scene.add.image(0,0,MAGE_TIER_KEY,f).setOrigin(.5,.12));
   const chestIndex=this.parent.getIndex(this.views.chest);
   if(node.parentContainer!==this.parent)this.parent.addAt(node,chestIndex);
   if(node.frame.name!==f)node.setFrame(f);
   const shift=short?2.8:3.3,dy=hip.y+1.2;
   const dx=hip.x+(i===0?-shift:shift),c=Math.cos(b.rotation),s=Math.sin(b.rotation);
   const angle=Math.max(-.33,Math.min(.33,-(knee.x-hip.x)*.028));
   node.setPosition(b.x+dx*c-dy*s,b.y+dx*s+dy*c)
    .setDisplaySize(short?8.3:10.1,MAGE_HEM_LENGTH[tier-1]*(short?.9:1))
    .setRotation(b.rotation+angle).setAlpha(b.alpha).setVisible(true);
   if(b.isTinted)node.setTint(b.tintTopLeft);else if(rear)node.setTint(0xd9cbd0);else node.clearTint();
  }
 }
 update(direction='s',anchors,nativeIdle=null){
  let robe=0;
  this.drawn.clear();
  const b=this.body,idx=nativeIdle?mageWardrobeIndex(nativeIdle.key,nativeIdle.frame):mageWardrobeIndex(b.texture.key,b.frame.name);
  const ready=idx!==null&&register(this.scene.textures);
  for(const [i,slot]of order.entries()){
   let layer=this.views[slot];
   const item=this.hero.equipment?.[slot],tier=this.scene.textures.exists(MAGE_TIER_KEY)?mageTier(item,slot):0;
   if(!ready||(!tier&&!MAGE_WARDROBE_PIECES[slot].includes(item?.id))){layer?.setVisible(false);continue;}
   const index=idx*4+i,key=pages(records.getUint16(index*STRIDE,true)),frame=String(index);
   if(!layer){
    layer=this.views[slot]=this.scene.add.image(0,0,key,frame);
    const earlier=order.slice(0,i).filter(piece=>this.views[piece]).length;
    this.parent.addAt(layer,this.parent.getIndex(b)+1+earlier);
   }else if(layer.texture.key!==key||layer.frame.name!==frame)layer.setTexture(key,frame);
   if(tier){
    this.tierPipe??=fittedClothPipeline(this.scene,MAGE_PIPELINE);
    if(this.tierPipe){
     if(layer.pipeline?.name!==this.tierPipe)layer.setPipeline(this.tierPipe);
     const last=layer.pipelineData.mageWardrobe;
     if(last?.tier!==tier||last.direction!==direction)layer.pipelineData.mageWardrobe={...clothMaterial(slot,tier,direction),direction};
    }
   }else if(layer.pipelineData?.mageWardrobe){
    delete layer.pipelineData.mageWardrobe;
    layer.resetPipeline();
   }
   // Garment masks remain registered to the 262px gait canvas, even when
   // the original 256px body is used at rest. This preserves ground origin.
   layer.setPosition(b.x,b.y).setOrigin(b.originX,nativeIdle?.baseline??b.originY)
    .setScale(b.scaleX*b.frame.realWidth/WIDTH,b.scaleY*(nativeIdle?262:b.frame.realHeight)/HEIGHT)
    .setRotation(b.rotation).setFlipX(b.flipX).setAlpha(b.alpha).setVisible(true);
   if(b.isTinted)layer.setTint(b.tintTopLeft);
   else if(tier&&!this.tierPipe)layer.setTint(MAGE_FALLBACK_TONES[tier-1]);
   else layer.clearTint();
   this.drawn.add(slot);if(slot==='chest')robe=tier;
  }
  this.updateRobeHem(robe,direction,anchors);
  return this.drawn;
 }
 destroy(){for(const layer of [...Object.values(this.views),...this.hems||[]])layer.destroy();}
}
