import {archerTier,archerTierIcon} from '../characters/ArcherTierEquipment.js';
// Orthographic item portraits of the approved starter wardrobe (not rarity-colored).
// The same physical item keeps its portrait anywhere the Archer sees it.
const arts=Object.freeze({
 bow:'<g transform="rotate(-32 24 24)"><path d="M16 5v38" stroke="#dac69c" stroke-width="1"/><path d="M16 5c20 11 20 27 0 38" fill="none" stroke="#332317" stroke-width="5.6" stroke-linecap="round"/><path d="M16 5c20 11 20 27 0 38" fill="none" stroke="#bc8243" stroke-width="3.6" stroke-linecap="round"/><path d="M17 7c17 10 17 24 0 34" fill="none" stroke="#e1ae65" stroke-width="1" stroke-linecap="round"/><path d="M31 20v8" stroke="#e2c59a" stroke-width="5" stroke-linecap="round"/><path d="m29 20 4 2m-4 1 4 2m-4 1 4 2" stroke="#9e7d56" stroke-width=".8" stroke-linecap="round"/></g>',
 chest:'<path d="M15 7 9 10 4 22l8 3 3-5-2 19q11 6 22 0l-2-19 3 5 8-3-5-12-6-3-6 4h-6z" fill="#dec397" stroke="#31251b" stroke-width="1.8" stroke-linejoin="round"/><path d="m15 7 5 2 4 11 4-11 5-2 1 11-2 5 3 15q-11 1-22 0l3-15-2-5z" fill="#69432b" stroke="#432a20" stroke-width="1.3"/><path d="m16 9 1 9 4 7-3 10m14-26-1 9-4 7 3 10" fill="none" stroke="#a6794c" stroke-width="1.3" stroke-linecap="round"/><path d="M14 34q10 3 20 0v4q-10 3-20 0z" fill="#3c2a22"/><path d="m22 22 4 2-4 2 4 2-4 2m.4 5.4 3.2.2-.1 2.5-3.2-.2Z" fill="none" stroke="#d7a975" stroke-width="1.3" stroke-linejoin="round"/>',
 pants:'<path d="M13 7q11-3 22 0l1 14 2 17-11 3-3-14-3 14-11-3 2-17Z" fill="#5b5940" stroke="#29271e" stroke-width="2" stroke-linejoin="round"/><path d="M14 8q10-2 20 0l.5 4q-10.5 2-21 0z" fill="#8a6c45" stroke="#473727"/><path d="M16 14l-2 22m18-22 2 22M21 15l3 4v7" fill="none" stroke="#8a865f" stroke-width="1.2" stroke-linecap="round"/><path d="m11 35 10 2m6 0 10-2" stroke="#a6a074" stroke-width="1.1"/>',
 boots:'<path d="M10 7h12l-1 19 7 6q2 3-1 5H8q-4 0-3-5l4-7Z" fill="#744b31" stroke="#301f17" stroke-width="1.7" stroke-linejoin="round"/><path d="M26 13h12l-1 18 7 5q2 5-2 6H24q-4-1-3-6l4-7Z" fill="#9c6039" stroke="#301f17" stroke-width="1.7" stroke-linejoin="round"/><path d="M9 10h13m3 6h13M8 34h17m0 5h16M15 14l-2 13m19-8-2 12" fill="none" stroke="#d0945f" stroke-width="1.4" stroke-linecap="round"/>',
 cuffs:'<path d="m9 8 15 2-3 19-16-2Zm19 9 15 3-3 20-16-3Z" fill="#935b38" stroke="#39261e" stroke-width="1.8" stroke-linejoin="round"/><path d="m9 13 14 2M6 22l15 2m7-2 14 3m-17 7 15 3" fill="none" stroke="#c58d5d" stroke-width="1.6"/><path d="m16 15-1 8m20 1-2 9" stroke="#502f23" stroke-width="2.2" stroke-linecap="round"/><circle cx="15.5" cy="19" r="1.2" fill="#e1ab68"/><circle cx="34" cy="28.5" r="1.2" fill="#e1ab68"/>'
});
const archerClothing=Object.freeze({
 chest_0:'chest',leatherVest:'chest',pants_0:'pants',leatherPants:'pants',
 boots_0:'boots',leatherBoots:'boots',gloves_0:'cuffs',leatherGloves:'cuffs'
});
export function fittedArcherItemArt(item,definition,classId){
 if(item?.id==='weapon_archer_0'&&definition?.slot==='weapon')return {key:'shortbow-a',shape:arts.bow};
 const slot=definition?.slot,tier=(slot==='weapon'||classId==='archer')?archerTier(item,slot):0;
 if(tier)return {key:'tier-'+tier+'-'+slot,shape:archerTierIcon(tier,slot)};
 const id=item?.id;
 if(classId!=='archer'||!Object.hasOwn(archerClothing,id))return null;
 const part=archerClothing[id];
 if(definition?.slot!==(part==='cuffs'?'gloves':part))return null;
 return {key:part,shape:arts[part]};
}
