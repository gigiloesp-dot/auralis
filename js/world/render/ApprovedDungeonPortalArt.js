// The same approved sprite can also be used for a town service. Here we only
// draw its scenery: interaction, collision and travel coordinates stay with the
// existing dungeon marker. Ground contact is the footer of the transparent cutout.
export const DUNGEON_PORTAL_SPRITES=Object.freeze({
 forest:Object.freeze({key:'portal-stone-gray',maxWidth:180,maxHeight:120,glow:0x79cfff}),
 north:Object.freeze({key:'portal-stone-snow',maxWidth:190,maxHeight:134,glow:0xa8ddff}),
 desert:Object.freeze({key:'portal-stone-gold',maxWidth:184,maxHeight:121,glow:0xffcb69})
});
export const CHALLENGE_PORTAL_SPRITE=Object.freeze({key:'portal-stone-violet',maxWidth:186,maxHeight:120,glow:0xc2a0ff});
export function approvedDungeonPortalImage(scene,region,{catacomb=false,arena=false}={}){
 const spec=catacomb||arena?CHALLENGE_PORTAL_SPRITE:Object.hasOwn(DUNGEON_PORTAL_SPRITES,region)?DUNGEON_PORTAL_SPRITES[region]:null;
 if(!spec||!scene.textures.exists(spec.key))return null;
 const source=scene.textures.get(spec.key)?.getSourceImage?.();
 if(!source?.width||!source?.height)return null;
 const scale=Math.min(spec.maxWidth/source.width,(catacomb?106:spec.maxHeight)/source.height);
 return scene.add.image(0,0,spec.key).setScale(scale).setOrigin(.5,.94).setData('dungeonPortalSprite',spec.key);
}
export function approvedCatacombEntrance(scene,region,direction){
 const image=approvedDungeonPortalImage(scene,region,{catacomb:true});
 if(!image)return null;
 const body=scene.add.container(0,0),glow=scene.add.ellipse(0,0,84,17,CHALLENGE_PORTAL_SPRITE.glow,.19);
 body.setData('catacombPortalArt',region).setData('portalDirection',direction).add([glow,image]);
 if(scene.tweens&&!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
  glow.setAlpha(.60);
  const pulse=scene.tweens.add({targets:glow,alpha:1,duration:1260,ease:'Sine.easeInOut',yoyo:true,repeat:-1});
  body.once('destroy',()=>pulse?.remove?.());
 }
 return body;
}
