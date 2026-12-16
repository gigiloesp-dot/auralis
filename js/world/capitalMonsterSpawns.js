import {CAPITAL_PACK_LAYOUT} from './capitalPackLayout.js';
import {OUTDOOR_CAMP_REINFORCEMENT_OFFSETS} from '../monsters/outdoorCampReinforcementOffsets.js';

const VELARON_GATE_SLOT='forest-spot-036';
export const VELARON_WOLF_CLEARING=Object.freeze({x:9200,y:13225,radius:180});

// Exchange encounters, not geography: the group and all its monster IDs
// follow the species to an authored site. Houses, towns and road shapes stay.
export function arrangeCapitalMonsters(content){
 const assignments=CAPITAL_PACK_LAYOUT[content.id];
 if(!assignments)return content;
 const slots=new Map(content.camps.map(camp=>[camp.id,camp]));
 const occupants=new Map();
 const camps=content.camps.map(camp=>{
  const [slotId,overrides]=assignments[camp.id]||[camp.id,[]];
  const slot=slots.get(slotId),site=slotId===VELARON_GATE_SLOT?VELARON_WOLF_CLEARING:slot;
  occupants.set(slotId,camp.id);
  if(slot===camp&&overrides.length===0)return camp;
  const fixed=new Map(overrides.map(([i,x,y])=>[i,{x,y}]));
  const geometry=slot.spawns.map(s=>({x:s.x,y:s.y}));
  const offsets=OUTDOOR_CAMP_REINFORCEMENT_OFFSETS[slotId];
  for(let i=0;i<offsets.length;i+=2)geometry.push({x:slot.x+offsets[i],y:slot.y+offsets[i+1]});
  const positions=geometry.map((p,i)=>fixed.get(i)||p);
  return {...camp,x:site.x,y:site.y,radius:site.radius,siteId:slotId,
   spawns:camp.spawns.map((monster,i)=>({...monster,...positions[i]})),
   reinforcementPositions:positions.slice(camp.spawns.length)};
 });
 // Preserve the drawn trails and rebind their destination IDs to the
 // pack occupying the site, so route/map references do not point to old mobs.
 const retarget=path=>(path.goalKind==='camp'||path.kind==='camp')&&occupants.has(path.goalId)?
  {...path,goalId:occupants.get(path.goalId)}:path;
 return {...content,camps,accessPaths:content.accessPaths?.map(retarget),
  accessApproaches:content.accessApproaches?.map(retarget)};
}
