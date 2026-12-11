import {assignDungeonLootClasses,rollMonsterLoot} from './loot.js';
import {STONE_GIANT_CORE_ID} from '../equipment/endgameMaterials.js';
// All existing equipment/material RNG tables are unchanged. The unique trophy
// is an additional material from this one actual world encounter only.
export function rollEncounterLoot(hero,kind,rng=Math.random){
 const drops=rollMonsterLoot(hero,kind,rng);
 return kind.bossType==='world'&&kind.encounter==='stoneGiant'?[...drops,{id:STONE_GIANT_CORE_ID,rarity:'legendary',quantity:1}]:drops;
}

// Called after modifiers such as x3 rewards so each physically separate item
// gets its own class roll. Special fixed loot and shared armor pass through.
export function finalizeEncounterLoot(hero,content,monster,deathAt,drops,rng){
 return content?.dungeon===true?assignDungeonLootClasses(drops,hero,monster,deathAt,rng):drops;
}
