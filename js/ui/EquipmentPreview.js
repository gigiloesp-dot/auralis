import {PaintedActor} from '../characters/PaintedActor.js';
import {ACTOR_ART} from '../assets/actorArt.js';

// Render the same painted body and equipment layer implementation as the world,
// in a transparent, display-list-independent texture. No second art catalogue.
export class EquipmentPreview{
 constructor(scene,image,status){this.scene=scene;this.image=image;this.status=status;this.generation=0;this.closed=false;this.resources=null;}
 release(record=this.resources){if(!record||record.released)return;record.released=true;record.actor?.destroy();record.root?.destroy();record.texture?.destroy();if(this.resources===record)this.resources=null;}
 async refresh(hero){
  this.closed=false;const generation=++this.generation;this.release();const entry=ACTOR_ART[hero.classId];if(!entry||!this.scene.actorTextures)return false;
  const snapshot={...hero,equipment:{...hero.equipment}},scene=this.scene,root=scene.add.container(0,0);root.removeFromDisplayList();
  const record={root,actor:new PaintedActor(scene,root,entry,snapshot),texture:null};this.resources=record;
  this.image.dataset.previewClass=hero.classId;this.image.dataset.previewStatus='loading';
  try{
   if(!await record.actor.ready||this.closed||generation!==this.generation){this.release(record);return false;}
   record.actor.update('idle',Math.PI/2,0,{});
   const reference=record.actor.layers?.reference;
   if(reference)await Promise.all(Object.values(reference.records).map(r=>r.lease.ready));
   if(this.closed||generation!==this.generation){this.release(record);return false;}
   record.actor.update('idle',Math.PI/2,0,{});root.setScale(hero.classId==='mage'?2.43:2.65);
   const texture=record.texture=scene.add.renderTexture(0,0,320,320);texture.removeFromDisplayList();texture.clear();// Two taller rigs extended beyond the preview crop, even barefoot.
   const baseline=({archer:270,warrior:274,cannoneer:272,mage:280})[hero.classId]??286;
   texture.draw(root,160,baseline);
   return await new Promise(resolve=>texture.snapshotArea(0,40,320,260,image=>{
    if(!this.closed&&generation===this.generation){this.image.src=image.src;this.image.dataset.previewStatus='ready';this.image.dataset.previewEquipment=JSON.stringify(snapshot.equipment);this.status.hidden=true;}
    this.release(record);resolve(!this.closed&&generation===this.generation);
   }));
  }catch{if(!this.closed&&generation===this.generation)this.image.dataset.previewStatus='error';this.release(record);return false;}
 }
 destroy(){this.closed=true;this.generation++;this.release();}
}
