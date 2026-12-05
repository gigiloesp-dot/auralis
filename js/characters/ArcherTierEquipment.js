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

let count=0;
function canvas(scene,label,w,h){
 const key='archer-fit-'+label+'-'+(++count);
 const texture=scene.textures.createCanvas(key,w,h);
 return texture&&{key,texture,ctx:texture.getContext(),signature:''};
}
const reset=(ctx,w,h)=>{
 ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;
 ctx.globalCompositeOperation='source-over';ctx.clearRect(0,0,w,h);
};

// Baked starter masks describe the exact fitted limb for each animation
// frame (rather than estimating the movement from a paper doll's joints).
// Project the matching approved garment crop onto those registered surfaces.
export class ArcherTierFit{
 constructor(scene){this.scene=scene;this.layers={};}
 source(){return this.scene.textures.exists(ARCHER_TIER_KEY)?this.scene.textures.get(ARCHER_TIER_KEY).getSourceImage():null;}
 silhouette(slot,tier,poseFrame,direction){
  const source=this.source(),atlasImage=poseFrame?.source?.image;
  if(!source||!atlasImage||!poseFrame.cutWidth||!poseFrame.cutHeight)return null;
  const w=poseFrame.realWidth||poseFrame.width,h=poseFrame.realHeight||poseFrame.height;
  const L=this.layers[slot]??(this.layers[slot]=canvas(this.scene,slot,w,h));
  if(!L)return null;
  if(L.texture.width!==w||L.texture.height!==h){L.texture.setSize(w,h);L.signature='';}
  const signature=tier+':'+poseFrame.name+':'+direction;
  if(L.signature===signature)return L.key;
  L.signature=signature;
  const ctx=L.ctx,x=poseFrame.x,y=poseFrame.y,cw=poseFrame.cutWidth,ch=poseFrame.cutHeight;
  const ax=ARCHER_TIER_COLUMNS[slot]*C.width,ay=(tier-1)*C.height;
  const behind=direction==='n'||direction==='nw'||direction==='ne';
  const faceSide=direction==='w'||direction==='nw'||direction==='sw';
  reset(ctx,w,h);
  // Preserve the registered body-face depth and alpha. The broad collar and
  // fauld detail vary with the actual board cutout; cloth is not rarity tinted.
  ctx.drawImage(atlasImage,poseFrame.cutX,poseFrame.cutY,cw,ch,x,y,cw,ch);
  ctx.globalCompositeOperation='source-atop';
  ctx.save();
  if(faceSide){ctx.translate(2*x+cw,0);ctx.scale(-1,1);}
  // Stretch the source closer to its edges than for inventory presentation.
  const padX=slot==='chest'?12:15,padY=slot==='chest'?7:9;
  ctx.drawImage(source,ax+padX,ay+padY,C.width-2*padX,C.height-2*padY,x,y,cw,ch);
  ctx.restore();
  if(behind){ctx.fillStyle='rgba(20,14,16,.20)';ctx.fillRect(x,y,cw,ch);}
  ctx.globalCompositeOperation='source-over';
  L.texture.refresh();
  return L.key;
 }
 bow(tier,bow){
  const source=this.source(),points=ROW_POINTS[tier-1];
  if(!source||!points)return null;
  const L=this.layers.bow??(this.layers.bow=canvas(this.scene,'bow',160,160));
  if(!L)return null;
  const sx=bow.scaleX??bow.scale,sy=bow.scaleY??bow.scale;
  if(!sx||!sy)return null;
  const signature=tier+':'+bow.frame;
  if(L.signature===signature)return L.key;
  const [g,a,b]=points;
  const xa=a[0]-g[0],ya=a[1]-g[1],xb=b[0]-g[0],yb=b[1]-g[1],det=xa*yb-ya*xb;
  if(!det)return null;
  const [[u1,v1],[u2,v2]]=bow.tips.map(([x,y])=>[x/sx,y/sy]);
  const m00=(u1*yb-u2*ya)/det,m01=(u2*xa-u1*xb)/det;
  const m10=(v1*yb-v2*ya)/det,m11=(v2*xa-v1*xb)/det;
  const ctx=L.ctx;
  reset(ctx,160,160);
  // Existing starter rig supplies local grip and both projected tip points,
  // so geometry, depth, projectile origin and string motion stay in sync.
  ctx.setTransform(m00,m10,m01,m11,80-m00*g[0]-m01*g[1],80-m10*g[0]-m11*g[1]);
  ctx.drawImage(source,C.width*5,(tier-1)*C.height,C.width,C.height,0,0,C.width,C.height);
  ctx.setTransform(1,0,0,1,0,0);
  L.texture.refresh();L.signature=signature;
  return L.key;
 }
 destroy(){for(const layer of Object.values(this.layers))if(layer)this.scene.textures.remove(layer.key);}
}
