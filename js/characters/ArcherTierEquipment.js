import {archerFitBacking,archerFitPadding} from './archerTierFitMaterial.js';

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
const GAIT_PAGE_WIDTH=256;
const DIRECTIONS=['e','se','s','sw','w','nw','n','ne'];
const validFrame=f=>f?.source?.image&&f.cutWidth&&f.cutHeight;
let count=0;
function freshCanvas(width,height){
 const canvas=document.createElement('canvas');
 canvas.width=width;canvas.height=height;
 return canvas;
}

// Canvas fallback uses the same item coverage and sampling as WebGL.
function paintSilhouette(ctx,source,slot,tier,poseFrame,direction,x,y){
 const cw=poseFrame.cutWidth,ch=poseFrame.cutHeight;
 const ax=ARCHER_TIER_COLUMNS[slot]*C.width,ay=(tier-1)*C.height;
 const behind=direction==='n'||direction==='nw'||direction==='ne';
 const faceSide=direction==='w'||direction==='nw'||direction==='sw';
 ctx.save();
 ctx.drawImage(poseFrame.source.image,poseFrame.cutX,poseFrame.cutY,cw,ch,x,y,cw,ch);
 ctx.globalCompositeOperation='source-atop';
 const base=archerFitBacking(slot,tier);
 if(base){ctx.fillStyle='rgb('+base.join(',')+')';ctx.fillRect(x,y,cw,ch);}
 ctx.save();
 if(faceSide){ctx.translate(2*x+cw,0);ctx.scale(-1,1);}
 const [padX,padY,right=padX,bottom=padY]=archerFitPadding(slot);
 ctx.drawImage(source,ax+padX,ay+padY,C.width-padX-right,C.height-padY-bottom,x,y,cw,ch);
 ctx.restore();
 if(behind){ctx.fillStyle='rgba(20,14,16,.20)';ctx.fillRect(x,y,cw,ch);}
 ctx.restore();
}

function paintBow(ctx,source,tier,bow,x=0,y=0){
 const points=ROW_POINTS[tier-1],sx=bow.scaleX??bow.scale,sy=bow.scaleY??bow.scale;
 if(!points||!sx||!sy)return false;
 const [g,a,b]=points;
 const xa=a[0]-g[0],ya=a[1]-g[1],xb=b[0]-g[0],yb=b[1]-g[1],det=xa*yb-ya*xb;
 if(!det)return false;
 const [[u1,v1],[u2,v2]]=bow.tips.map(([x,y])=>[x/sx,y/sy]);
 const m00=(u1*yb-u2*ya)/det,m01=(u2*xa-u1*xb)/det;
 const m10=(v1*yb-v2*ya)/det,m11=(v2*xa-v1*xb)/det;
 ctx.setTransform(m00,m10,m01,m11,x+80-m00*g[0]-m01*g[1],y+80-m10*g[0]-m11*g[1]);
 ctx.drawImage(source,C.width*5,(tier-1)*C.height,C.width,C.height,0,0,C.width,C.height);
 return true;
}

// One cache per live Archer or preview. Each fitted slot retains up to
// eight immutable gait pages until the equipped piece changes. Attacks
// and skill poses still use a small LRU.
export class ArcherTierFit{
 constructor(scene){this.scene=scene;this.layers={};this.bowPoses=new Map();this.activeBow=0;}
 source(){return this.scene.textures.exists(ARCHER_TIER_KEY)?this.scene.textures.get(ARCHER_TIER_KEY).getSourceImage():null;}
 removePage(page){if(page&&this.scene.textures.exists(page.key))this.scene.textures.remove(page.key);}
 releaseSlot(slot){
  const layer=this.layers[slot];
  if(!layer)return;
  for(const pages of [layer.gaitPages,layer.actions])for(const page of pages.values())this.removePage(page);
  delete this.layers[slot];
 }
 layer(slot,tier,atlas){
  const old=this.layers[slot];
  if(old&&(old.tier!==tier||old.atlas!==atlas))this.releaseSlot(slot);
  return this.layers[slot]??(this.layers[slot]={tier,atlas,gaitPages:new Map(),actions:new Map()});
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
 createGaitPage(source,slot,tier,atlas,direction,idle){
  const facing=DIRECTIONS.indexOf(direction);
  if(facing<0)return null;
  const first=WALK_START+facing*WALK_SAMPLES*2;
  // Do not compose forty walking frames while merely opening a menu or
  // loading a character that is standing still.
  const indexes=idle?[facing]:Array.from({length:WALK_SAMPLES*2},(_,i)=>first+i);
  const frames=indexes
   .map(i=>slot+'/'+i).filter(name=>atlas.has(name)).map(name=>atlas.get(name)).filter(validFrame);
  if(!frames.length)return null;
  // Pack trimmed silhouettes, not the logical frame bounding boxes.
  let x=0,y=0,row=0;
  const cells=frames.map(frame=>{
   const w=frame.cutWidth+2,h=frame.cutHeight+2;
   if(x+w>GAIT_PAGE_WIDTH){x=0;y+=row;row=0;}
   const cell={frame,x:x+1,y:y+1};
   x+=w;row=Math.max(row,h);
   return cell;
  });
  const canvas=freshCanvas(Math.min(GAIT_PAGE_WIDTH,Math.max(...cells.map(({x,frame})=>x+frame.cutWidth+1))),y+row);
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  if(!ctx)return null;
  // Paint at the same local origin as the original fitted sprite. Isolate
  // source-atop compositing from adjacent packed cells and their padding.
  const scratch=freshCanvas(Math.max(...frames.map(f=>f.cutWidth))+2,Math.max(...frames.map(f=>f.cutHeight))+2);
  const local=scratch.getContext('2d',{willReadFrequently:true});
  if(!local)return null;
  for(const cell of cells){
   const f=cell.frame,w=f.cutWidth,h=f.cutHeight;
   local.clearRect(0,0,scratch.width,scratch.height);
   paintSilhouette(local,source,slot,tier,f,direction,1,1);
   ctx.drawImage(scratch,1,1,w,h,cell.x,cell.y,w,h);
  }
  const key='archer-fit-gait-'+slot+'-'+(++count);
  const texture=this.scene.textures.addImage(key,canvas);
  if(!texture)return null;
  for(const cell of cells){
   const f=cell.frame,w=f.cutWidth,h=f.cutHeight;
   const frame=texture.add(f.name,0,cell.x,cell.y,w,h);
   frame.setTrim(f.realWidth||f.width,f.realHeight||f.height,f.x,f.y,w,h);
  }
  return {key,texture};
 }
 gaitPage(slot,layer,source,direction,idle){
  const id=direction+':'+Number(idle);
  let page=layer.gaitPages.get(id);
  if(!page){
   page=this.createGaitPage(source,slot,layer.tier,layer.atlas,direction,idle);
   if(page)layer.gaitPages.set(id,page);
  }
  return page;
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
  // Draw only the idle pose at load or in the character panel. Build a
  // movement page only when the player starts moving in that facing.
  if(moving||idle){
   const facing=moving?DIRECTIONS[Math.floor((id-WALK_START)/(2*WALK_SAMPLES))]:DIRECTIONS[id];
   const page=this.gaitPage(slot,layer,source,facing,idle);
   return page?.texture.has(name)?{key:page.key,frame:name}:null;
  }
  const pages=layer.actions,signature=name+':'+direction;
  const hit=this.fromCache(pages,signature);
  if(hit)return hit;
  const page=this.createPage(source,slot,tier,poseFrame,direction);
  if(page)this.insert(pages,signature,page,MAX_ACTION_POSES);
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
 prepareBowAtlas(tier,poses){
  const source=this.source();
  if(!source||this.activeBow===tier)return;
  this.clearBows();this.activeBow=tier;
  const list=[...new Map(poses.map(p=>[p.frame,p])).values()];
  const columns=4,stride=162;
  const canvas=freshCanvas(stride*columns,stride*Math.ceil(list.length/columns));
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  if(!ctx)return;
  const frames=[];
  for(const [i,p]of list.entries()){
   const x=(i%columns)*stride+1,y=Math.floor(i/columns)*stride+1;
   // Keep the 160px clipping of the original independent pose texture.
   ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.beginPath();ctx.rect(x,y,160,160);ctx.clip();
   if(paintBow(ctx,source,tier,p,x,y))frames.push({name:String(p.frame),x,y});
   ctx.restore();
  }
  const key='archer-fit-bow-atlas-'+(++count),atlas=this.scene.textures.addImage(key,canvas);
  if(!atlas)return;
  for(const f of frames)atlas.add(f.name,0,f.x,f.y,160,160);
  this.bowAtlas={key,frames:new Set(frames.map(f=>f.name))};
 }
 bowImage(tier,bow){
  const frame=String(bow.frame);
  if(this.activeBow===tier&&this.bowAtlas?.frames.has(frame))return {key:this.bowAtlas.key,frame};
  const key=this.bow(tier,bow);
  return key?{key,frame:'__BASE'}:null;
 }
 clearBows(){
  for(const page of this.bowPoses.values())this.removePage(page);
  this.removePage(this.bowAtlas);this.bowAtlas=null;this.bowPoses.clear();this.activeBow=0;
 }
 destroy(){for(const slot of Object.keys(this.layers))this.releaseSlot(slot);this.clearBows();}
}
