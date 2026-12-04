import {projectAngle} from '../world/projection.js';
import {ACTOR_DIRECTIONS} from '../assets/actorArt.js';
import {NPC_ART} from '../assets/npcArt.js';
export class PaintedNpc{
 static create(scene,root,npc,fallback){return NPC_ART[npc.appearanceId||npc.id]&&scene.actorTextures?new PaintedNpc(scene,root,npc,fallback):null;}
 constructor(scene,root,npc,fallback){
  this.scene=scene;this.root=root;this.npc=npc;this.appearanceId=npc.appearanceId||npc.id;this.entry=NPC_ART[this.appearanceId];this.lease=scene.actorTextures.acquire(this.entry);this.closed=false;this.time=0;
  this.ready=this.lease.ready.then(ok=>{if(!ok||this.closed||!root.scene)return false;this.sprite=scene.add.image(0,0,this.entry.key,this.appearanceId+'/s').setOrigin(.5,this.entry.originY).setScale(this.entry.scale);root.addAt(this.sprite,1);for(const part of fallback)part.destroy();return true;});
 }
 update(hero,dt,pose=this.npc){
  if(!this.sprite)return;
  this.time+=dt;const moving=!!(pose.vx||pose.vy),dx=hero.x-pose.x,dy=hero.y-pose.y;
  const angle=moving?projectAngle(Math.atan2(pose.vy,pose.vx)):Math.hypot(dx,dy)<210?projectAngle(Math.atan2(dy,dx)):Math.PI/2;
  const dir=ACTOR_DIRECTIONS[(Math.round(angle/(Math.PI/4))+8)%8],step=moving?Math.abs(Math.sin(this.time*9)):0;
  this.sprite.setFrame(this.appearanceId+'/'+dir).setScale(this.entry.scale,this.entry.scale*(1+Math.sin(this.time*2.4)*.007)).setY(-step*1.35);
 }
 destroy(){if(this.closed)return;this.closed=true;this.sprite?.destroy();this.lease.release();}
}
