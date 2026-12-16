import {dungeonExitPortalState} from './dungeonSession.js';
import {catacombFloorActions} from './catacombSystem.js';
import {EXIT_PORTAL_B,paintDungeonExitB} from '../world/render/DungeonExitArt.js';
const NAMES={ru:'Портал к выходу',en:'Exit portal',es:'Portal de salida'};

// A voluntary world-space interaction. Completion and rewards belong to the
// dungeon ledger; using this visual never calls the reward handler again.
export class DungeonExitPortal{
 constructor(scene){this.scene=scene;this.root=null;this.state=null;this.destroyed=false;}
 update(content=this.scene.regionContent){
  if(this.destroyed)return;
  const state=this.exitState(content);
  if(!state){this.clear();return;}
  if(this.state?.id!==state.id){this.clear();this.create(state);}
  this.state=state;
  const visible=this.scene.hero.hp>0&&!this.scene.panelsOpen?.();
  this.root.setVisible(visible);this.zone.input.enabled=visible;
 }
 exitState(content){
  const hero=this.scene.hero;
  return content?.farmCatacomb?(hero.dungeonSession?.quickExit===true?catacombFloorActions(hero,content).find(a=>a.direction==='quick'):null):dungeonExitPortalState(hero,content);
 }
 create(state){
  const s=this.scene,p=s.project(state.x,state.y);
  this.root=s.add.container(p.x,p.y).setDepth((s.depthAt?.(state.x,state.y)??state.x+state.y)+3);
  const t=EXIT_PORTAL_B;
  this.label=s.add.text(0,t.labelY,NAMES[s.language]||NAMES.ru,{fontFamily:'Arial',fontSize:'13px',color:'#d9faff',stroke:'#102c30',strokeThickness:3}).setOrigin(.5);
  this.zone=s.add.zone(0,t.centerY,t.hitWidth,t.hitHeight).setInteractive({useHandCursor:true});
  this.zone.on('pointerdown',(_p,_x,_y,event)=>{
   const hero=s.hero;
   if(hero.hp<=0||s.panelsOpen?.()||Math.hypot(hero.x-state.x,hero.y-state.y)>state.radius)return;
   event?.stopPropagation?.();s.withWorldLoading(hero.returnLocation?.region,()=>this.tryUse());
  });
  this.root.add([paintDungeonExitB(s,{completed:true}),this.label,this.zone]);this.state=state;
 }
 tryUse(){
  const hero=this.scene.hero,state=this.exitState(this.scene.regionContent);
  if(this.destroyed||!state||hero.hp<=0||this.scene.panelsOpen?.()||Math.hypot(hero.x-state.x,hero.y-state.y)>state.radius)return {ok:false,reason:'distance'};
  this.scene.controls?.reset();return (state.direction==='quick'?this.scene.world?.useCatacombAction('quick'):this.scene.leaveDungeon?.())||{ok:false,reason:'unavailable'};
 }
 clear(){this.root?.destroy();this.root=null;this.state=null;this.zone=null;this.label=null;}
 destroy(){if(this.destroyed)return;this.clear();this.destroyed=true;}
}
