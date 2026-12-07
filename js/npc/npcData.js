import {riverhavenResident,WARDEN_NPC_ID} from '../world/riverhavenCitadel.js';
import {eldorasResident} from '../world/eldorasTown.js';
import {sarvelResident} from '../world/sarvelTown.js';
import {brastokResident} from '../world/brastokTown.js';
import {CAPITAL_LOCATIONS} from '../world/capitalLocations.js';
import {VIP_MERCHANT_ROLE,VIP_MERCHANTS} from './settlementVipMerchants.js';
import {SETTLEMENT_TELEPORTERS} from './settlementTeleporters.js';
import {relocatedCapitalResident} from '../world/capitalLocations.js';
import {TOWNS} from '../world/towns.js';
import {withSettlementNpcPost} from './settlementNpcPosts.js';
import {TASK10_NPCS} from './task10NpcData.js';
import {LEGACY_STOCK_TIERS,SETTLEMENT_GEAR_SHOPS} from './settlementShops.js';
export const NPC_ROLES=Object.freeze(['merchant','questGiver','storage','resident','specialMerchant','teleporter','dailyGiver','story',VIP_MERCHANT_ROLE]);
const npc=(id,townId,dx,dy,roles,names,minLevel,maxLevel,shopCategory)=>{
 const town=TOWNS[townId];
 return Object.freeze({id,townId,region:town.region,x:town.x+dx,y:town.y+dy,name:names.ru,names:Object.freeze(names),role:roles[0],roles:Object.freeze(roles),level:minLevel,minLevel,maxLevel,...(shopCategory?{shopCategories:Object.freeze([shopCategory])}:{}),...(id==='tera'?{additionalGearTiers:Object.freeze([LEGACY_STOCK_TIERS.starterMira])}:{})});
};
export const LEGACY_NPCS=Object.freeze([
 npc('mira','forestVillage',-95,-60,['merchant','questGiver'],{ru:'Мира',en:'Mira',es:'Mira'},1,5,'consumables'),
 npc('borin','forestVillage',60,-140,['storage'],{ru:'Борин',en:'Borin',es:'Borin'},1,5),
 npc('aldric','forestVillage',-50,60,['questGiver'],{ru:'Алдрик',en:'Aldric',es:'Aldric'},1,5),
 npc('elia','forestVillage',120,25,['resident'],{ru:'Элия',en:'Elia',es:'Elia'},1,5),
 npc('tera','forestVillage',-145,80,['merchant'],{ru:'Тера',en:'Tera',es:'Tera'},1,8,'weapon'),
 npc('sella','riverhaven',-100,-45,['merchant'],{ru:'Селла',en:'Sella',es:'Sella'},8,18,'consumables'),
 npc('oren','riverhaven',85,-60,['questGiver'],{ru:'Орен',en:'Oren',es:'Oren'},8,18),
 npc('tovis','riverhaven',15,85,['storage'],{ru:'Товис',en:'Tovis',es:'Tovis'},8,18),
 npc('ronan','oakwatch',-90,-55,['specialMerchant'],{ru:'Ронан',en:'Ronan',es:'Ronan'},18,25,'consumables'),
 npc('lyra','oakwatch',80,-50,['questGiver'],{ru:'Лира',en:'Lyra',es:'Lira'},18,25),
 npc('bram','oakwatch',0,85,['resident'],{ru:'Брам',en:'Bram',es:'Bram'},18,25),
 npc('freya','frostford',-90,-50,['merchant','questGiver'],{ru:'Фрейя',en:'Freya',es:'Freya'},22,29,'consumables'),
 npc('gunnar','frostford',85,-65,['storage'],{ru:'Гуннар',en:'Gunnar',es:'Gunnar'},22,29),
 npc('ysra','frostford',10,90,['resident'],{ru:'Исра',en:'Ysra',es:'Ysra'},22,29),
 npc('torvin','highpass',-100,-45,['specialMerchant'],{ru:'Торвин',en:'Torvin',es:'Torvin'},29,38,'consumables'),
 npc('ida','highpass',85,-55,['questGiver'],{ru:'Ида',en:'Ida',es:'Ida'},29,38),
 npc('skeld','highpass',10,90,['storage'],{ru:'Скельд',en:'Skeld',es:'Skeld'},29,38),
 npc('aster','dawncamp',-80,-40,['merchant','questGiver'],{ru:'Астер',en:'Aster',es:'Aster'},35,39,'consumables'),
 npc('sera','dawncamp',85,20,['storage'],{ru:'Сера',en:'Sera',es:'Sera'},35,39),
 npc('orion','elderSanctum',-80,-45,['specialMerchant'],{ru:'Орион',en:'Orion',es:'Orión'},39,42,'consumables'),
 npc('nyx','elderSanctum',85,25,['questGiver'],{ru:'Никс',en:'Nyx',es:'Nyx'},39,42)
]);
export const RELEASE29_NPCS=Object.freeze([...LEGACY_NPCS,...TASK10_NPCS]);
export const PRE_RELOCATION_NPCS=Object.freeze([...RELEASE29_NPCS,...SETTLEMENT_TELEPORTERS,...SETTLEMENT_GEAR_SHOPS]);
const warden=Object.freeze(riverhavenResident({riverhavenCitadel:CAPITAL_LOCATIONS.forest.center},{
 ...npc(WARDEN_NPC_ID,'riverhaven',0,0,['questGiver'],{ru:'Варден',en:'Varden',es:'Varden'},35,56),
 appearanceId:'torvin'
}));
export const NPC_LAYOUT_ANCHORS=Object.freeze([...PRE_RELOCATION_NPCS.map(relocatedCapitalResident),...VIP_MERCHANTS,warden]);
export const atCapitalPost=npc=>npc.townId==='dawncamp'?eldorasResident(npc,CAPITAL_LOCATIONS.ancient.center):npc.townId==='caravanOasis'?sarvelResident(npc,CAPITAL_LOCATIONS.desert.center):npc;
export const NPCS=Object.freeze(NPC_LAYOUT_ANCHORS.map(npc=>{
 const post=atCapitalPost(brastokResident(withSettlementNpcPost(npc,TOWNS[npc.townId]),CAPITAL_LOCATIONS.north.center));
 return Object.freeze((post.roles||[post.role]).includes('teleporter')&&CAPITAL_LOCATIONS[post.region]?.townId===post.townId?{...post,portalStructure:true}:post);
}));
export const STARTER_NPCS=Object.freeze(NPCS.filter(npc=>npc.townId==='forestVillage'));
export const getRegionNpcs=region=>NPCS.filter(npc=>npc.region===region);
