// Canonical tier media are derived from the approved Auralis concept boards.
// A single small sheet is shared by the UI and live Phaser overlays.
export const ARCHER_TIER_KEY='archer-tier-equipment-profile';
export const ARCHER_TIER_URL='assets/equipment/archer-tiers/profile.webp';
export const ARCHER_TIER_CELL=Object.freeze({width:84,height:104});
export const ARCHER_TIER_COLUMNS=Object.freeze({chest:0,pants:1,boots:2,gloves:3,weapon:4});
const C=ARCHER_TIER_CELL;
const ROW_POINTS=[
 [[34,52],[49.5,4],[48,99]], [[34,52],[46.5,4],[46,98]], [[33.5,52],[50,4],[49,99]],
 [[35,52],[51.5,4],[51,98]], [[33.5,52],[46,4],[46,98]], [[32,52],[48.5,4],[48,98]],
 [[35,52],[50.5,4],[50.5,99]], [[30,52],[52,4],[53,99]], [[35,52],[47,4],[47,99]],
 [[42.5,52],[54.5,4],[54.5,99]], [[39,52],[55.5,4],[58,99]],
];
export function archerTier(item,slot){
 const prefix=slot==='weapon'?'weapon_archer_':slot+'_';
 const id=item?.id;
 if(typeof id!=='string'||!id.startsWith(prefix)||!Object.hasOwn(ARCHER_TIER_COLUMNS,slot))return 0;
 const tail=id.slice(prefix.length),tier=Number(tail);
 return /^([1-9]|10|11)$/.test(tail)?tier:0;
}
export function queueArcherTierEquipment(scene){
 if(!scene.textures.exists(ARCHER_TIER_KEY))scene.load.image(ARCHER_TIER_KEY,ARCHER_TIER_URL);
}
export function archerTierIcon(tier,slot){
 const x=ARCHER_TIER_COLUMNS[slot]*C.width,y=(tier-1)*C.height;
 return '<svg x="3" y="3" width="42" height="42" viewBox="'+x+' '+y+' '+C.width+' '+C.height+'" preserveAspectRatio="xMidYMid meet" overflow="hidden"><image href="'+ARCHER_TIER_URL+'" width="'+C.width*6+'" height="'+C.height*11+'"/></svg>';
}

const WALK_START=8, WALK_SAMPLES=20, WALK_END=328;
const IDLE_POSES=8, MAX_ACTION_POSES=32, MAX_BOW_POSES=16;
const MAX_WARM_POSES=12;
const DIRECTIONS=['e','se','s','sw','w','nw','n','ne'];
const validFrame=f=>f?.source?.image&&f.cutWidth&&f.cutHeight;
let count=0;
function freshCanvas(width,height){
 const canvas=document.createElement('canvas');
 canvas.width=width;canvas.height=height;
 return canvas;
}

// Keep the original v113 rendering, including overpaint and mirrored
// orientation. Only the time of rasterization/upload changes.
function paintSilhouette(ctx,source,slot,tier,poseFrame,direction,x,y){
 const cw=poseFrame.cutWidth,ch=poseFrame.cutHeight;
 const ax=ARCHER_TIER_COLUMNS[slot]*C.width,ay=(tier-1)*C.height;
 const behind=direction==='n'||direction==='nw'||direction==='ne';
 const faceSide=direction==='w'||direction==='nw'||direction==='sw';
 ctx.save();
 ctx.drawImage(poseFrame.source.image,poseFrame.cutX,poseFrame.cutY,cw,ch,x,y,cw,ch);
 ctx.globalCompositeOperation='source-atop';
 ctx.save();
 if(faceSide){ctx.translate(2*x+cw,0);ctx.scale(-1,1);}
 const padX=slot==='chest'?12:15,padY=slot==='chest'?7:9;
 ctx.drawImage(source,ax+padX,ay+padY,C.width-2*padX,C.height-2*padY,x,y,cw,ch);
 ctx.restore();
 if(behind){ctx.fillStyle='rgba(20,14,16,.20)';ctx.fillRect(x,y,cw,ch);}
 ctx.restore();
}

function paintBow(ctx,source,tier,bow){
 const points=ROW_POINTS[tier-1],sx=bow.scaleX??bow.scale,sy=bow.scaleY??bow.scale;
 if(!points||!sx||!sy)return false;
 const [g,a,b]=points;
 const xa=a[0]-g[0],ya=a[1]-g[1],xb=b[0]-g[0],yb=b[1]-g[1],det=xa*yb-ya*xb;
 if(!det)return false;
 const [[u1,v1],[u2,v2]]=bow.tips.map(([x,y])=>[x/sx,y/sy]);
 const m00=(u1*yb-u2*ya)/det,m01=(u2*xa-u1*xb)/det;
 const m10=(v1*yb-v2*ya)/det,m11=(v2*xa-v1*xb)/det;
 ctx.setTransform(m00,m10,m01,m11,80-m00*g[0]-m01*g[1],80-m10*g[0]-m11*g[1]);
 ctx.drawImage(source,C.width*5,(tier-1)*C.height,C.width,C.height,0,0,C.width,C.height);
 return true;
}

const cancelIdle=id=>{
 if(globalThis.cancelIdleCallback)globalThis.cancelIdleCallback(id);
 else clearTimeout(id);
};
const runIdle=fn=>globalThis.requestIdleCallback?
 globalThis.requestIdleCallback(fn):setTimeout(()=>fn({timeRemaining:()=>5}),80);

// One cache per live Archer or preview. The authored movement atlas has
// only 320 poses per slot (all directions and both paces). Keep them until
// the piece changes so turning cannot evict the earlier gait and cause
// another burst of uploads. Attacks and skill poses still use a small LRU.
export class ArcherTierFit{
 constructor(scene){this.scene=scene;this.layers={};this.bowPoses=new Map();this.activeBow=0;this.warmQueue=[];this.idleId=null;this.warmSignature='';}
 source(){return this.scene.textures.exists(ARCHER_TIER_KEY)?this.scene.textures.get(ARCHER_TIER_KEY).getSourceImage():null;}
 removePage(page){if(page&&this.scene.textures.exists(page.key))this.scene.textures.remove(page.key);}
 releaseSlot(slot){
  const layer=this.layers[slot];
  if(!layer)return;
  for(const pages of [layer.walk,layer.idle,layer.actions])for(const page of pages.values())this.removePage(page);
  delete this.layers[slot];
 }
 layer(slot,tier,atlas){
  const old=this.layers[slot];
  if(old&&(old.tier!==tier||old.atlas!==atlas))this.releaseSlot(slot);
  return this.layers[slot]??(this.layers[slot]={tier,atlas,walk:new Map(),idle:new Map(),actions:new Map()});
 }
 createPage(source,slot,tier,poseFrame,direction){
  const w=poseFrame.cutWidth,h=poseFrame.cutHeight;
  const canvas=freshCanvas(w+2,h+2),ctx=canvas.getContext('2d',{willReadFrequently:true});
  if(!ctx)return null;
  paintSilhouette(ctx,source,slot,tier,poseFrame,direction,1,1);
  const key='archer-fit-'+slot+'-'+(++count);
  // One trimmed texture per first-seen pose. Unlike a full-page upload,
  // entering a cold direction does no work for unseen frames. Treat the
  // finished canvas as an image: CanvasTexture reads back pixels again.
  const texture=this.scene.textures.addImage(key,canvas);
  if(!texture)return null;
  const name=poseFrame.name,frame=texture.add(name,0,1,1,w,h);
  frame.setTrim(poseFrame.realWidth||poseFrame.width,poseFrame.realHeight||poseFrame.height,poseFrame.x,poseFrame.y,w,h);
  return {key,frame:name};
 }
 fromCache(pages,signature){
  const hit=pages.get(signature);
  if(hit){pages.delete(signature);pages.set(signature,hit);}
  return hit;
 }
 insert(pages,signature,page,limit){
  if(pages.size>=limit){
   const oldest=pages.keys().next().value;
   this.removePage(pages.get(oldest));pages.delete(oldest);
  }
  pages.set(signature,page);
 }
 silhouette(slot,tier,poseFrame,direction){
  const source=this.source();
  if(!source||!validFrame(poseFrame))return null;
  const layer=this.layer(slot,tier,poseFrame.texture),name=poseFrame.name;
  const m=/^(\w+)\/(0|[1-9]\d*)$/.exec(name);
  const id=m?.[1]===slot?Number(m[2]):-1;
  const moving=id>=WALK_START&&id<WALK_END,idle=id>=0&&id<IDLE_POSES;
  const pages=moving?layer.walk:idle?layer.idle:layer.actions;
  // A registered frame names its facing already. Keep exactly one cached
  // projection per authored idle or gait pose, not per caller argument.
  const facing=moving?DIRECTIONS[Math.floor((id-WALK_START)/(2*WALK_SAMPLES))]:idle?DIRECTIONS[id]:direction;
  const signature=moving||idle?name:name+':'+facing;
  const hit=moving||idle?pages.get(signature):this.fromCache(pages,signature);
  if(hit)return hit;
  const page=this.createPage(source,slot,tier,poseFrame,facing);
  if(page){
   if(moving||idle)pages.set(signature,page);
   else this.insert(pages,signature,page,MAX_ACTION_POSES);
  }
  return page;
 }
 bow(tier,bow){
  const source=this.source();
  if(!source)return null;
  if(this.activeBow!==tier){this.clearBows();this.activeBow=tier;}
  const existing=this.bowPoses.get(bow.frame);
  if(existing){this.bowPoses.delete(bow.frame);this.bowPoses.set(bow.frame,existing);return existing.key;}
  const canvas=freshCanvas(160,160),ctx=canvas.getContext('2d',{willReadFrequently:true});
  if(!ctx||!paintBow(ctx,source,tier,bow))return null;
  const key='archer-fit-bow-'+(++count);
  if(!this.scene.textures.addImage(key,canvas))return null;
  if(this.bowPoses.size>=MAX_BOW_POSES){
   const oldest=this.bowPoses.keys().next().value;
   this.removePage(this.bowPoses.get(oldest));this.bowPoses.delete(oldest);
  }
  this.bowPoses.set(bow.frame,{key});
  return key;
 }
 clearBows(){for(const page of this.bowPoses.values())this.removePage(page);this.bowPoses.clear();this.activeBow=0;}
 stopWarm(){
  if(this.idleId!==null)cancelIdle(this.idleId);
  this.idleId=null;this.warmQueue=[];this.warmSignature='';
 }
 warm(atlas,currentTiers,direction){
  const lead=Math.max(0,DIRECTIONS.indexOf(direction));
  const slots=Object.keys(currentTiers).filter(slot=>currentTiers[slot]>0);
  const signature=lead+':'+slots.map(slot=>slot+'-'+currentTiers[slot]).join(',');
  if(signature===this.warmSignature)return;
  this.stopWarm();this.warmSignature=signature;
  if(!slots.length||!atlas?.has||!this.source())return;
  // At most the first twelve forward poses per pace, warmed round-robin
  // across slots. No background churn through other facings, no large batch.
  for(let i=0;i<MAX_WARM_POSES;i++)for(let pace=0;pace<2;pace++)for(const slot of slots){
   const layer=this.layer(slot,currentTiers[slot],atlas);
   // Warm distributed phases, not all the nearby samples a fast stride may skip.
   const pose=WALK_START+(lead*2+pace)*WALK_SAMPLES+Math.floor(i*WALK_SAMPLES/MAX_WARM_POSES);
   const name=slot+'/'+pose;
   if(atlas.has(name)&&!layer.walk.has(name))this.warmQueue.push([slot,layer,name,direction]);
  }
  this.schedule();
 }
 schedule(){
  if(this.idleId!==null||!this.warmQueue.length)return;
  this.idleId=runIdle(deadline=>{
   this.idleId=null;
   // At most one tiny pose per idle slice; wait if the browser
   // already spent the frame's CPU budget on gameplay.
   if(deadline.timeRemaining()>1){
    const [slot,layer,name,direction]=this.warmQueue.shift();
    if(this.layers[slot]===layer)this.silhouette(slot,layer.tier,layer.atlas.get(name),direction);
   }
   this.schedule();
  });
 }
 destroy(){this.stopWarm();for(const slot of Object.keys(this.layers))this.releaseSlot(slot);this.clearBows();}
}
