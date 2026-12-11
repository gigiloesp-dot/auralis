import {equipmentRarity,itemDefinition} from './items.js';
import {refinementRank} from './refinement.js';

// World-only effects. Rarity governs eligibility, not the upgrade palette.
const rankEffects = [
 null,
 [0xffffff,0xe2ecff,'aura'],
 [0xffdb4d,0xfff0a2,'aura'],
 [0x73ddff,0xd1f9ff,'aura'],
 [0xd057ed,0xf3b5ff,'aura'],
 [0xff902e,0xffca71,'aura'],
 [0x4ce953,0xc0ff86,'aura'],
 [0x225dff,0xace7ff,'spark'],
 [0xf52c20,0xffae3e,'fire'],
 [0x08070b,0x675a78,'vortex'],
 [0xff2538,0xffced4,'lightning'],
 [0xffdc26,0xfffab5,'lightning'],
 [0x39ff4e,0xd1ffd2,'lightning'],
 [0xff4227,0xffdc72,'lightning']
].map((effect,rank)=>effect&&Object.freeze({
 rank,color:effect[0],accent:effect[1],kind:effect[2]
}));
const weaponRanks=rankEffects.map((effect,rank)=>{
 if(!effect)return null;
 return Object.freeze({...effect,kind:rank<=10?'orbit-ribbon':'branch-lightning',
  ...(rank===13?{color:0xff312e,accent:0xffc7ba}:{})});
});
const soft=(rgb,weight=.41)=>{
 const r=(rgb>>>16)&255,g=(rgb>>>8)&255,b=rgb&255,v=Math.round(.299*r+.587*g+.114*b);
 const mix=n=>Math.round(v+(n-v)*weight);
 return (mix(r)<<16)|(mix(g)<<8)|mix(b);
};
const chestRanks=rankEffects.map(rank=>rank&&Object.freeze({
 ...rank,color:soft(rank.color),accent:soft(rank.accent)
}));
export function refinementVisual(item){
 const rank=refinementRank(item);
 if(!rank)return null;
 const slot=itemDefinition(item)?.slot;
 if(slot==='weapon')return weaponRanks[rank];
 if(slot==='shield')return rankEffects[rank];
 if(slot==='chest'&&equipmentRarity(item)==='legendary')return chestRanks[rank];
 return null;
}
