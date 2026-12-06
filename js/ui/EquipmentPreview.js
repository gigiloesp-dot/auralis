import {EQUIPMENT_PREVIEW_NATIVE} from '../assets/equipmentPreviewArt.js';
import {PaintedActor} from '../characters/PaintedActor.js';
import {ACTOR_ART} from '../assets/actorArt.js';
import {createEquipmentPreviewOverlay,equipmentPreviewEffectGeometry,withPreviewBodyOnly} from './EquipmentPreviewEffects.js';

const PREVIEW_RESOLUTION=2;
const snapshot=texture=>new Promise(resolve=>texture.snapshotArea(0,40*PREVIEW_RESOLUTION,320*PREVIEW_RESOLUTION,260*PREVIEW_RESOLUTION,resolve));
const drawPreview=(texture,root,baseline)=>{
 const sx=root.scaleX,sy=root.scaleY;
 root.setScale(sx*PREVIEW_RESOLUTION,sy*PREVIEW_RESOLUTION);
 try{texture.draw(root,160*PREVIEW_RESOLUTION,baseline*PREVIEW_RESOLUTION);}
 finally{root.setScale(sx,sy);}
};

// Render the same painted body and equipment layer implementation as the world,
// in a transparent, display-list-independent texture. No second art catalogue.
export class EquipmentPreview{
 constructor(scene,image,status){this.scene=scene;this.image=image;this.status=status;this.generation=0;this.closed=false;this.resources=null;this.overlay=null;}
 release(record=this.resources){if(!record||record.released)return;record.released=true;record.actor?.destroy();record.root?.destroy();record.texture?.destroy();record.art?.release();if(this.resources===record)this.resources=null;}
 clearOverlay(){this.overlay?.remove();this.overlay=null;}
 async refresh(hero){
  this.closed=false;const generation=++this.generation;this.clearOverlay();this.release();const entry=ACTOR_ART[hero.classId];if(!entry||!this.scene.actorTextures)return false;
  const selected={...hero,equipment:{...hero.equipment}},scene=this.scene,root=scene.add.container(0,0);root.removeFromDisplayList();
  const record={root,actor:new PaintedActor(scene,root,entry,selected),texture:null};this.resources=record;
  this.image.dataset.previewClass=hero.classId;this.image.dataset.previewStatus='loading';
  const live=()=>!this.closed&&generation===this.generation;
  try{
   // Only the two armed classes carry a reduced world idle copy. The native
   // preview atlas is leased once and released with this offscreen draw.
   if(selected.equipment.weapon&&['warrior','cannoneer'].includes(hero.classId))record.art=scene.actorTextures.acquire(EQUIPMENT_PREVIEW_NATIVE);
   if(!await record.actor.ready||!live())return false;
   if(record.art)await record.art.ready;
   if(!live())return false;
   const pose={previewNative:true};
   record.actor.update('idle',Math.PI/2,0,pose);
   const reference=record.actor.layers?.reference;
   if(reference)await Promise.all(Object.values(reference.records).map(r=>r.lease.ready));
   if(!live())return false;
   const actor=record.actor;actor.update('idle',Math.PI/2,0,pose);root.setScale(hero.classId==='mage'?2.43:2.65);
   const texture=record.texture=scene.add.renderTexture(0,0,320*PREVIEW_RESOLUTION,320*PREVIEW_RESOLUTION);texture.removeFromDisplayList();texture.clear();// Two taller rigs extended beyond the preview crop, even barefoot.
   const baseline=({archer:270,warrior:274,cannoneer:272,mage:280})[hero.classId]??286;
   const host=this.image.parentElement?.classList.contains('equipment-avatar-frame')?this.image.parentElement:null;
   const geometry=host?equipmentPreviewEffectGeometry(actor,root):[];
   if(geometry.length)for(const view of Object.values(actor.layers.refinementEffects.nodes)){view.node.setVisible(false);view.rear?.setVisible(false);}
   drawPreview(texture,root,baseline);
   const image=await snapshot(texture);
   if(!live())return false;
   let overlay=null;
   if(geometry.length){
    let mask=null;
    if(geometry.some(view=>view.back)){
     texture.clear();
     withPreviewBodyOnly(root,actor.sprite,()=>drawPreview(texture,root,baseline));
     mask=(await snapshot(texture)).src;
     if(!live())return false;
    }
    const reduceMotion=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false;
    // Phaser snapshots an offscreen WebGL framebuffer from its bottom edge,
    // whereas the canvas renderer crops from its top. Match that PNG origin.
    const cropTop=scene.game?.renderer?.gl?320-40-260:40;
    overlay=createEquipmentPreviewOverlay(geometry,baseline,mask,{reduceMotion,cropTop,weaponMaskUrl:image.src});
   }
   this.image.src=image.src;
   if(overlay){host.append(overlay);this.overlay=overlay;}
   this.image.dataset.previewStatus='ready';this.image.dataset.previewEquipment=JSON.stringify(selected.equipment);this.image.dataset.previewSource=actor.sprite.texture.key;this.image.dataset.previewSourceSize=actor.sprite.frame.realWidth+'x'+actor.sprite.frame.realHeight;this.status.hidden=true;
   return true;
  }catch{if(live())this.image.dataset.previewStatus='error';return false;}
  finally{this.release(record);}
 }
 destroy(){this.closed=true;this.generation++;this.clearOverlay();this.release();}
}
