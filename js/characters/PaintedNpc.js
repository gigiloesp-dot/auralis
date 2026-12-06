import {npcArtEntry} from '../assets/npcArt.js';
import {createNpcGait,drawNpcWalk,inspectNpcFeet,npcGaitPose,npcWalkRig,NPC_GAIT_FRAMES} from './npcGait.js';

export class PaintedNpc{
 static create(scene,root,npc,fallback){return npcArtEntry(npc)&&scene.actorTextures?new PaintedNpc(scene,root,npc,fallback):null;}
 constructor(scene,root,npc,fallback){
  this.scene=scene;this.root=root;this.npc=npc;this.appearanceId=npc.appearanceId||npc.id;this.entry=npcArtEntry(npc);this.lease=scene.actorTextures.acquire(this.entry);this.closed=false;this.time=0;this.gait=createNpcGait();
  this.ready=this.lease.ready.then(ok=>{if(!ok||this.closed||!root.scene)return false;this.sprite=scene.add.image(0,0,this.entry.key,this.appearanceId+'/s').setOrigin(.5,this.entry.originY).setScale(this.entry.scale);root.addAt(this.sprite,1);for(const part of fallback)part.destroy();return true;});
 }
 walkFrame(pose){
  const calibrated=npcWalkRig(this.appearanceId),rig=calibrated&&this.entry.rigScale?[Math.max(7,Math.round(calibrated[0]*this.entry.rigScale)),calibrated[1]]:calibrated,textures=this.scene.textures;
  if(!rig||this.gaitDisabled||!textures?.createCanvas||!this.sprite.setTexture||typeof document==='undefined')return false;
  const sourceFrame=textures.getFrame(this.entry.key,this.appearanceId+'/'+pose.dir);
  if(!sourceFrame)return false;
  const w=sourceFrame.cutWidth,h=sourceFrame.cutHeight;
  if(!this.walkTexture){
   const key='npc-walk-'+this.npc.id;
   const source=document.createElement('canvas');source.width=w;source.height=h;
   this.walkSource=source;this.walkTexture=textures.createCanvas(key,w,h);
  }
  if(!this.walkTexture)return false;
  const tag=pose.dir+'/'+pose.frame;
  if(tag!==this.walkTag){
   const ctx=this.walkSource.getContext('2d',{willReadFrequently:true});
   if(!ctx)return false;
   if(pose.dir!==this.rigDir){
    ctx.clearRect(0,0,w,h);ctx.drawImage(sourceFrame.source.image,sourceFrame.cutX,sourceFrame.cutY,w,h,0,0,w,h);
    try{this.rigFeet=inspectNpcFeet(ctx.getImageData(0,0,w,h).data,w,h,rig);}
    catch(error){
     // An asset host without canvas CORS must not break scene updates.
     if(error.name!=='SecurityError')throw error;
     this.gaitDisabled=true;return false;
    }
    this.rigDir=pose.dir;
   }
   if(!this.rigFeet)return false;
   drawNpcWalk(this.walkTexture.context,this.walkSource,this.rigFeet,w,h,pose.frame/NPC_GAIT_FRAMES,pose.angle,this.entry.scale);
   this.walkTexture.refresh();
   this.walkTag=tag;
  }
  if(!this.walking)this.sprite.setTexture(this.walkTexture.key).setScale(this.entry.scale);
  return true;
 }
 update(hero,dt,pose=this.npc){
  if(!this.sprite)return;
  this.time+=dt;
  const screen=Number.isFinite(this.root.x)&&Number.isFinite(this.root.y)?{x:this.root.x,y:this.root.y}:undefined;
  const gait=npcGaitPose(this.gait,this.npc.facingAt||hero,pose,dt,screen);
  if(gait.moving&&this.walkFrame(gait)){this.walking=true;return;}
  if(this.walking)this.sprite.setTexture(this.entry.key,this.appearanceId+'/'+gait.dir);
  else this.sprite.setFrame(this.appearanceId+'/'+gait.dir);
  this.sprite.setScale(this.entry.scale,this.entry.scale*(1+Math.sin(this.time*2.4)*.007));
  this.walking=false;
 }
 destroy(){if(this.closed)return;this.closed=true;this.sprite?.destroy();if(this.walkTexture)this.scene.textures.remove(this.walkTexture.key);this.lease.release();}
}
