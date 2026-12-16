export const ASSASSIN_TIER_KEY='equipment-assassin-tier-parts';
export const ASSASSIN_TIER_URL='assets/equipment/assassin-tiers/parts.webp';
export const ASSASSIN_TIER_CELL=112;
export const ASSASSIN_TIER_COLUMNS=Object.freeze({chest:2,pants:3,gloves:4,boots:5});
export const ASSASSIN_TIER_TONES=Object.freeze([0xb4997d,0x76575b,0x7d7a47,0x656786,0xad6d50,0x768ca1,0x92778d,0x79606a,0xc0a37c,0x56968d,0x927775]);
const GRIP=24,SPLIT=36,TIP=101,TOP=20,HEIGHT=72;
export function assassinTier(item,slot){
 if(slot!=='weapon'&&!Object.hasOwn(ASSASSIN_TIER_COLUMNS,slot))return 0;
 const prefix=slot==='weapon'?'weapon_assassin_':slot+'_';
 if(typeof item?.id!=='string'||!item.id.startsWith(prefix))return 0;
 const rank=item.id.slice(prefix.length);
 return /^(?:[1-9]|10|11)$/.test(rank)?Number(rank):0;
}
export function queueAssassinTierArt(scene){
 if(!scene.textures.exists(ASSASSIN_TIER_KEY))
  scene.load.image(ASSASSIN_TIER_KEY,ASSASSIN_TIER_URL);
}
export function assassinTierIcon(tier,slot){
 const c=ASSASSIN_TIER_CELL,y=c*(tier-1);
 const bitmap='<image href="'+ASSASSIN_TIER_URL+'" width="'+(c*6)+'" height="'+(c*11)+'"/></svg>';
 if(slot==='weapon')return [0,1].map(side=>'<g transform="translate('+(-8+side*16)+' 0) rotate(-90 24 24)">'+
  '<svg x="3" y="16" width="42" height="16" viewBox="'+(c*side)+' '+(y+34)+' '+c+' 44" overflow="hidden">'+bitmap+'</g>').join('');
 const x=c*ASSASSIN_TIER_COLUMNS[slot];
 return '<svg x="2" y="2" width="44" height="44" viewBox="'+x+' '+y+' '+c+' '+c+'" overflow="hidden">'+bitmap;
}
export const assassinDaggerFrame=(tier,side,part)=>'assassin-'+tier+'-'+side+'-'+part;
const registered=new WeakSet();
export function registerAssassinDaggers(texture){
 if(registered.has(texture))return;
 for(let tier=1;tier<=11;tier++)for(let side=0;side<2;side++){
  const c=ASSASSIN_TIER_CELL,x=c*side,y=c*(tier-1)+TOP;
  texture.add(assassinDaggerFrame(tier,side,'hilt'),0,x,y,SPLIT,HEIGHT);
  texture.add(assassinDaggerFrame(tier,side,'blade'),0,x+SPLIT,y,c-SPLIT,HEIGHT);
 }
 registered.add(texture);
}
export function assassinDaggerPose(tier,side,part,length){
 const left=part==='hilt',width=left?SPLIT:ASSASSIN_TIER_CELL-SPLIT;
 return {frame:assassinDaggerFrame(tier,side,part),originX:(GRIP-(left?0:SPLIT))/width,scale:length/(TIP-GRIP)};
}
