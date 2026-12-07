import {GALA_KEY_TIERS} from '../equipment/galaKeys.js';
import {WIND_POTION_ITEM} from '../equipment/windPotionItem.js';
import {potionSprite} from './potionPresentation.js';
// Vector equipment icons: crisp at mobile sizes; item tier and rarity affect appearance.
const galaShape=(color,part)=>part
 ?`<path d="M22 4C12 4 5 10 5 19c0 8 6 13 12 14l-2 7 11 4 3-10-4-3 5-4-3-6 7-1C33 10 29 5 22 4Z" fill="${color}" stroke="#241d20" stroke-width="2.4"/><path d="M23 13a6 6 0 1 0-5 11" fill="none" stroke="#1b2c2d" stroke-width="5"/><path d="m32 23 5 3-3 6 4 4 6-9-5-7Z" fill="${color}" opacity=".72"/><path d="M9 17q2-9 12-10" fill="none" stroke="#fffae7" stroke-width="1.5"/>`
 :`<path d="M17 5a12 12 0 0 0 0 24l16 15 7-1 2-4-4-4-4 3-3-3 3-4-4-4-4 3-4-4A12 12 0 0 0 17 5Z" fill="${color}" stroke="#251e22" stroke-width="2.4" stroke-linejoin="round"/><circle cx="17" cy="17" r="5" fill="#192c2c" stroke="#fff1d2" stroke-width="1.3"/><path d="M8 16q2-8 9-9m4 18 14 14" stroke="#fff7d9" stroke-width="1.5" fill="none"/>`;
const shapes={
 ...Object.fromEntries(GALA_KEY_TIERS.flatMap(t=>[[t.key,galaShape(t.color,false)],[t.part,galaShape(t.color,true)]])),
 returnScroll:'<path d="M12 9Q14 5 19 6L34 7Q39 8 38 14L33 36Q32 43 26 42L11 41Q6 40 7 34Z" fill="#edce8f" stroke="#573923" stroke-width="2"/><path d="M12 9q4-6 10-2l14 1q-3 3-4 9H15q0-5-3-8ZM9 34q6 0 7 5l15 1q-2 3-5 3l-15-1Q6 41 9 34Z" fill="#c59a60" stroke="#795333" stroke-width="1.5"/><path d="M16 20h12m-13 5h10m-11 5h7" fill="none" stroke="#8f623b" stroke-linecap="round" stroke-width="1.7"/><path d="m30 30 1 4 4 2-4 2-1 4-2-4-4-2 4-2Z" fill="#78e0d4" stroke="#315b5e" stroke-width="1.6"/>',
 forestMoonflower:'<image href="assets/world/gathering/moonflower.png" x="4" y="4" width="40" height="40"/>',
 northFrostHerb:'<image href="assets/world/gathering/frost-herb.png" x="4" y="4" width="40" height="40"/>',
 ancientStarBloom:'<image href="assets/world/gathering/star-bloom.png" x="4" y="4" width="40" height="40"/>',
 desertSunleaf:'<image href="assets/world/gathering/sunleaf.png" x="4" y="4" width="40" height="40"/>',
 stoneGiantCore:'<image href="assets/items/stone-giant-core.png" x="4" y="4" width="40" height="40"/>',
 bow:'<path d="M13 4q33 19 0 40l9-20z" fill="#80582f" stroke="S" stroke-width="2"/><path d="M13 4v40M7 24h33m-7-5 7 5-7 5" fill="none" stroke="#eee0b7" stroke-width="2"/><path d="m17 10 4 5m-4 18 4-5" stroke="#caa66b" stroke-width="2"/>',
 staff:'<path d="m16 45 10-29 5 2-10 29z" fill="#825b36" stroke="S" stroke-width="2"/><path d="m27 3 10 7-5 14-12-4-2-9z" fill="F" stroke="S" stroke-width="2"/><path d="m27 3 1 15 9-8m-9 8-8 2" fill="none" stroke="#e8f3ff" stroke-width="2"/>',
 cannon:'<path d="m7 31 9-17 26 10-7 17z" fill="#65747b" stroke="S" stroke-width="2"/><ellipse cx="39" cy="32" rx="6" ry="10" transform="rotate(22 39 32)" fill="#26383c" stroke="#b99b61" stroke-width="3"/><path d="m7 25-4 11 12 5 5-10m-5-17 5-7 8 4-2 9" fill="F" stroke="S" stroke-width="2"/><path d="m21 20 8 3m-11 3 8 3" stroke="#bacad0" stroke-width="2"/>',
 daggers:'<path d="m5 4 15 9 8 23-5 3L9 19zM43 4 28 13l-8 23 5 3 14-20z" fill="F" stroke="S" stroke-width="2"/><path d="m14 31 16-6m4 6-16-6M24 37l5 9m-5-9-5 9" stroke="#b69761" stroke-width="4"/>',
 hpPotion:'<image href="'+potionSprite('hp')+'" x="3" y="3" width="42" height="42"/>',
 mpPotion:'<image href="'+potionSprite('mp')+'" x="3" y="3" width="42" height="42"/>',
 boots:'<path d="M10 7h10v18l8 4v10H5v-9l5-4zM31 7h10v18l5 5v9H26V29l5-4z" fill="F" stroke="S" stroke-width="2"/><path d="M9 18h11m11 0h10M6 34h20m2 0h17" stroke="S" stroke-width="2"/>',
 weapon:'<path d="M24 4l5 8-3 24h-4l-3-24z" fill="F" stroke="S" stroke-width="2"/><path d="M12 33h24v5H12zM22 38h4v8h-4z" fill="S"/>',
 paladinSword:'<path d="m23 29 5-18 12-6-2 13-16 13z" fill="F" stroke="S" stroke-linejoin="round" stroke-width="2"/><path d="m28 22 9-13" stroke="#f4e3ba" stroke-width="2"/><path d="m19 30-7 11 4 3 8-11z" fill="#79502e" stroke="S" stroke-width="2"/><path d="m13 24 6 3 5-3 2 6 7 4-6 2-7-4-7-1z" fill="#d9aa56" stroke="S" stroke-linejoin="round" stroke-width="2"/><circle cx="22" cy="30" r="2" fill="#fff1ba"/><path d="m9 40 7 5" stroke="#d9aa56" stroke-linecap="round" stroke-width="3"/>',
 helmet:'<path d="M8 28V20a16 16 0 0 1 32 0v8l-8 9h-5V25h-6v12h-5z" fill="F" stroke="S" stroke-width="2"/>',
 chest:'<path d="M15 6l9 5 9-5 11 12-7 8-4-4v21H15V22l-4 4-7-8z" fill="F" stroke="S" stroke-width="2"/><path d="M24 11v29" stroke="S" stroke-width="2"/>',
 gloves:'<path d="M8 13l4-2 4 13V8l4-2 4 17V7l4-2 4 20 4-11 5 3-4 24H17z" fill="F" stroke="S" stroke-width="2"/>',
 pants:'<path d="M11 7h26l-3 35H24l-1-20-2 20H11z" fill="F" stroke="S" stroke-width="2"/>',
 ring:'<circle cx="24" cy="27" r="13" fill="none" stroke="S" stroke-width="7"/><path d="M24 5l10 10-10 9-10-9z" fill="F" stroke="S" stroke-width="2"/>',
 amulet:'<path d="M10 6q14 27 28 0" fill="none" stroke="S" stroke-width="3"/><path d="M24 18l12 11-12 15-12-15z" fill="F" stroke="S" stroke-width="2"/>',
 shield:'<path d="M24 4L42 12v14q-2 13-18 19Q8 39 6 26V12z" fill="F" stroke="S" stroke-width="2"/><path d="M24 10v27M12 24h24" stroke="S" stroke-width="2"/>',
 wolfFang:'<path d="M13 5Q20 10 35 6Q34 21 24 40Q19 47 17 42Q19 27 13 5Z" fill="#f6e9c9" stroke="#6c5942" stroke-width="2"/><path d="M14 7Q21 14 19 29" fill="none" stroke="#fffaf0" stroke-width="2"/><path d="M26 13Q26 26 20 39" fill="none" stroke="#b4a88c" stroke-width="1.5"/>',
 wolfPelt:'<path d="M7 4L15 10L24 7L33 10L41 4L39 18L45 35L35 32L31 44L24 38L17 44L13 32L3 35L9 18Z" fill="#8b6a4c" stroke="#392c24" stroke-width="2"/><path d="M12 15L17 21L24 16L31 21L36 15L34 29L28 26L24 34L20 26L14 29Z" fill="#c4a27a" stroke="#5d4736" stroke-width="1.5"/><path d="M7 5L14 12M41 5L34 12M13 33L17 39M35 33L31 39" stroke="#dbc09b" stroke-width="2"/>'

};
export const RARITY_COLORS=Object.freeze({common:'#b2b7bc',uncommon:'#62c07b',rare:'#6fa9e2',epic:'#bb83df',legendary:'#e6bc64'});
const windPotionIconURL=def=>def===WIND_POTION_ITEM?WIND_POTION_ITEM.iconURL:null;
const vipIconURL=def=>typeof def?.iconURL==='string'&&/^assets\/icons\/vip\/(?:weapon-ward|armor-ward|lucky-stone|weapon-scroll|armor-scroll)\.svg$/.test(def.iconURL)?def.iconURL:null;
const materialIconURL=def=>def?.monsterMaterial===true&&typeof def.iconURL==='string'&&/^assets\/icons\/monster-materials\/[a-z0-9-]+\.png$/.test(def.iconURL)?def.iconURL:null;
const craftingIconURL=def=>def?.craftingMaterial===true&&typeof def.iconURL==='string'&&/^assets\/icons\/crafting\/(?:forest|north|ancient|desert)-(?:ore|fiber|seal)\.svg$/.test(def.iconURL)?def.iconURL:null;
export function itemIconKind(item,def){
 if(def?.returnTownId)return 'returnScroll';
 if((materialIconURL(def)||vipIconURL(def)||craftingIconURL(def)||windPotionIconURL(def))&&/^[a-zA-Z][a-zA-Z0-9]*$/.test(item?.id||''))return item.id;
 if(['hpPotion','mpPotion'].includes(item?.id))return item.id;
 if(def?.slot==='weapon'){
  if((def.kind==='sword'||def.kind==='sword_shield')&&def.allowedClasses?.length===1&&def.allowedClasses[0]==='paladin')return 'paladinSword';
  return ({bow:'bow',staff:'staff',daggers:'daggers',cannon:'cannon',sword:'weapon',sword_shield:'weapon'})[def.kind]||'weapon';
 }
 return shapes[def?.slot||item?.id]?def?.slot||item.id:'wolfFang';
}
export function itemIcon(item,def){
 const kind=itemIconKind(item,def);
 const materialURL=vipIconURL(def)||materialIconURL(def)||craftingIconURL(def)||windPotionIconURL(def),shape=materialURL?'<image href="'+materialURL+'" x="4" y="4" width="40" height="40"/>':shapes[kind]||shapes.wolfFang;
 const level=Math.max(1,Number(def?.level)||1);
 const tier=level>=35?4:level>=22?3:level>=10?2:level>=4?1:0;
 const colors=['#96734c','#a5a8ad','#9aa9c8','#bca35c','#dfc780'];
 const fill=colors[tier],stroke=tier>=3?'#f8e3a5':'#332b25';
 const rarity=RARITY_COLORS[item?.rarity]||RARITY_COLORS.common;
 const marks=tier?'<path d="M16 46h'+(tier*4+8)+'" stroke="#999993" stroke-width="2"/>':'';
 return '<svg class="item-art" data-item-kind="'+kind+'" viewBox="0 0 48 48" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><rect x="1" y="1" width="46" height="46" rx="7" fill="#1c2c27" stroke="'+rarity+'" stroke-width="1.5"/>'+shape.replaceAll('fill="F"','fill="'+fill+'"').replaceAll('stroke="S"','stroke="'+stroke+'"')+marks+'</svg>';
}
