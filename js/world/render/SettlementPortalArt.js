import {paintPortalPulseTarget,paintSpritePortalMotion} from './PortalMotion.js';

export const SETTLEMENT_PORTAL_KEY='portal-stone-gold';
const legacyArch=new Set(['brastok-portal','sarvel-portal']);
export const isOldSettlementArch=d=>legacyArch.has(d?.style);
const radius=150;

export function senderForSettlementArch(content,d){
 return isOldSettlementArch(d)?content.npcs?.find(n=>n.portalStructure&&Math.hypot(n.x-d.x,n.y-d.y)<100):null;
}
export function usesSettlementArch(content,npc){
 return content.capitalProps?.some(({decoration:d})=>senderForSettlementArch(content,d)?.id===npc.id)??false;
}

export function openSettlementPortal(scene,sender,event){
 const h=scene.hero;
 if(!sender?.portalStructure||!h||h.hp<=0||h.region!==sender.region||Math.hypot(h.x-sender.x,h.y-sender.y)>radius||scene.panelsOpen?.())return false;
 if(!scene.npcPanel?.show)return false;
 event?.stopPropagation?.();
 scene.npcPanel.show(sender);
 return true;
}

export function paintSettlementPortal(scene,at,depth,sender,{height=111}={}){
 const b=scene.add.container(at.x,at.y).setDepth(depth).setData('settlementPortal',sender.id);
 const portalKey=SETTLEMENT_PORTAL_KEY,w=height*.94;
 // The Velaron arch stands left of the stairway. Mirror its painted side
 // so the illuminated opening faces the descending route and city gate.
 const faceExit=sender.id==='forest-teleporter';
 if(scene.textures.exists(portalKey)){
  const src=scene.textures.get(portalKey).getSourceImage();
  const scale=Math.min(height/src.height,w/src.width);
  const image=scene.add.image(0,0,portalKey).setOrigin(.5,.98).setScale(scale);
  b.add(image);
  const light=paintSpritePortalMotion(scene,b,image,portalKey,{originY:.98});
  image.setFlipX(faceExit);light?.setFlipX(faceExit);
 }else{
  // Streamed fallback keeps the portal identifiable and usable before its
  // sprite is decoded, without depending on an NPC silhouette.
  b.add([
   scene.add.ellipse(0,-1,w*.86,18,0x211c16,.35),
   scene.add.ellipse(0,-height*.49,w*.82,height*.91,0x675a4b).setStrokeStyle(3,0xb39c77)
  ]);
  const light=scene.add.container(0,0);light.add([
   scene.add.ellipse(0,-height*.49,w*.57,height*.74,0xe29b32).setStrokeStyle(4,0xffd26e),
   scene.add.ellipse(0,-height*.49,w*.42,height*.61,0xffdf83,.84),
   scene.add.ellipse(0,-height*.44,w*.33,height*.50,0xfff0a8,.67)
  ]);
  b.add(light);paintPortalPulseTarget(scene,light,light,{tone:'amber'});
 }
 // Non-rendered zone has a full, forgiving hit box at portal height. No
 // colliders are added here: two existing city arch plots retain theirs.
 const hit=scene.add.zone(0,-height*.5,w,height).setInteractive({useHandCursor:true});
 hit.on('pointerup',(_p,_x,_y,event)=>openSettlementPortal(scene,sender,event));
 b.add(hit);
 return b;
}
