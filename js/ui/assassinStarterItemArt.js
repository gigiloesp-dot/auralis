import {assassinTier,assassinTierIcon} from '../characters/AssassinTierProfile.js';
import {ASSASSIN_A_DAGGERS,ASSASSIN_A_PIECES} from '../characters/AssassinStarterWardrobe.js';
// Item views preserve the same cloth, neutral steel, bronze and wooden grips
// as the equipped A sprite; rarity colors only the surrounding frame.
const dagger='<path d="M7 23 14 20.7 28 20.7 30 23 28 25.3 14 25.3Z" fill="#b9ac9d" stroke="#413831" stroke-width=".55"/><path d="M7 23h21m-14-2.1 14-.2" stroke="#e6d9c6" stroke-width=".35"/><path d="M30 21.3h8v3.4h-8z" fill="#745039" stroke="#35271f" stroke-width=".55"/><path d="M29 19.5h1.7v7H29zm8.5 1h1.6v5h-1.6z" fill="#aa8050" stroke="#564032" stroke-width=".55"/><path d="M32 22h5" stroke="#a27a55" stroke-width=".45"/>';
const art={
 weapon:'<g transform="rotate(-27 24 24) translate(-1 -5)">'+dagger+'</g><g transform="rotate(-27 24 24) translate(2 5)">'+dagger+'</g>',
 chest:'<path d="M14 7l7 3 3 7 3-7 7-3 2 12-3 5 4 14-7 4-6-3-7 3-7-4 4-14-3-5Z" fill="#4a4144" stroke="#242024" stroke-width="1.7" stroke-linejoin="round"/><path d="M14 9l2 10-2 7m20-17-2 10 2 7M14 36l4 2m12 0 4-2" stroke="#817374" stroke-width="1" fill="none"/><path d="m31 8 3 2-17 24-3-2z" fill="#73503b" stroke="#3b2b26" stroke-width=".8"/><path d="m25 18 2 2-2 3-2-2z" fill="#b18654"/><path d="M13 29q11 4 22 0l1 5q-11 5-24 0zm13 3 5 2 2 9-4-1-2-6-3 6-4-1z" fill="#67414e" stroke="#472832" stroke-width=".65"/>',
 pants:'<path d="M12 7q12-3 24 0l.1 14 3 17-11 3-4-16-4 16-11-3 3-17z" fill="#40393d" stroke="#252125" stroke-width="1.8" stroke-linejoin="round"/><path d="M13 11q11-2 22 0m-18 2-3 20m17-20 3 21m-14-23 4 5v8m-12 11 8 2m9 0 8-2" fill="none" stroke="#72666a" stroke-width="1"/>',
 boots:'<path d="M8 7h15l-1 16 6 6 1 4-2 3H8l-3-4 3-7z" fill="#66432f" stroke="#2e241f" stroke-width="1.6"/><path d="M24 13h15l-1 17 6 6v4l-3 2H23l-3-3 4-8z" fill="#74503a" stroke="#2e241f" stroke-width="1.6"/><path d="M8 10h14m2 6h14M6 32h20m-4 6h20m-28-24-2 12m18-6-2 11" fill="none" stroke="#9c6b49" stroke-width="1.15"/>',
 gloves:'<path d="m11 7 15 3-5 18-16-3Zm16 11 15 3-4 19-16-3Z" fill="#6b4531" stroke="#2f211b" stroke-width="1.7"/><path d="m10 11 14 3M7 22l14 3m6-3 14 3m-17 9 14 3M13 14l6 8m10 3 6 8" fill="none" stroke="#ae7d51" stroke-width="1.1"/>',
};
export function fittedAssassinItemArt(item,definition,classId){
 if(item?.id===ASSASSIN_A_DAGGERS&&definition?.slot==='weapon')return {key:'daggers-a',shape:art.weapon,theme:'assassin'};
 const slot=definition?.slot,tier=classId==='assassin'||slot==='weapon'?assassinTier(item,slot):0;
 if(tier)return {theme:'assassin',key:slot+'-tier-'+tier,shape:assassinTierIcon(tier,slot)};
 if(classId!=='assassin')return null;
 if(!ASSASSIN_A_PIECES[slot]?.includes(item?.id))return null;
 return {key:slot,shape:art[slot],theme:'assassin'};
}
