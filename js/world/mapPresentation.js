import {npcDisplayName,isTeleportService,TELEPORT_SERVICE_NAMES} from '../npc/npcNames.js';
import {TASK10_LAYOUT} from './task10Layout.js';
import {biomeZones} from './biomes.js';
import {climateAt} from './climate.js';
import {CATACOMB_ENTRANCES,catacombFloorActions} from '../dungeons/catacombSystem.js';
import {projectAngle} from './projection.js';
export const mapPlayerBearing=facing=>Number.isFinite(facing)?projectAngle(facing):-Math.PI/2;
// Combat can render the avatar facing its target, not its last travel axis.
export const mapSceneBearing=scene=>Number.isFinite(scene.rig?.lastVisualAngle)?scene.rig.lastVisualAngle:mapPlayerBearing(scene.facing);
// The minimap shows terrain around the hero, but only 350 units disclose enemies.
// This is a world-distance rule independent of screen size and streaming margin.
export const MINIMAP_MONSTER_RADIUS=350;
export const mapName=(point,language='ru')=>isTeleportService(point)?npcDisplayName(point,language):point.names?.[language]||point.names?.ru||point.name||point.id||'';
// Regional ground gateways retain their save coordinates, but are no longer
// senders. Arena/dungeon passages are separate combat-instance mechanics.
export const isRegionalGroundGate=(content,point)=>!content.dungeon&&Object.hasOwn(TASK10_LAYOUT,content.id)&&Object.hasOwn(TASK10_LAYOUT,point.toRegion);
export const activeGroundPassages=content=>(content.portals||[]).filter(p=>!isRegionalGroundGate(content,p));
export function nearbyMapMonsters(hero,monsters=[]){return monsters.filter(m=>m.alive===true&&m.hp>0&&Number.isFinite(m.x)&&Number.isFinite(m.y)&&Math.hypot(m.x-hero.x,m.y-hero.y)<=MINIMAP_MONSTER_RADIUS);}
// No camp or static boss descriptors enter this presentation API. A future
// receiver remains arrival-only: rendering it never grants an interaction.

// Read-only annotations of existing inter-region landing coordinates. These are
// not NPCs, interactable receivers, or new links. Shared by both map renderers.
const portalRegions=Object.values(TASK10_LAYOUT);
export function regionMapArrivals(content,regions=portalRegions){
 if(content.dungeon)return [];
 const points=[],used=new Set((content.receivers||[]).map(p=>`${p.x},${p.y}`));
 for(const region of regions)for(const portal of region.portals||[]){if(portal.toRegion!==content.id||!Number.isFinite(portal.toX)||!Number.isFinite(portal.toY))continue;const key=`${portal.toX},${portal.toY}`;if(used.has(key))continue;used.add(key);points.push({id:`arrival-${portal.id}`,x:portal.toX,y:portal.toY,arrivalOnly:true,names:{ru:`Прибытие: ${region.names?.ru||region.name||region.id}`,en:`Arrival: ${region.names?.en||region.id}`,es:`Llegada: ${region.names?.es||region.id}`}});}
 return points;
}
const floorNames={
 up:n=>({ru:'На этаж '+n,en:'Up to floor '+n,es:'Subir al piso '+n}),
 down:n=>({ru:'На этаж '+n,en:'Down to floor '+n,es:'Bajar al piso '+n}),
 leave:()=>({ru:'Выход наружу',en:'Exit outside',es:'Salida al exterior'}),
 quick:()=>({ru:'Быстрый выход',en:'Quick exit',es:'Salida rápida'})
};
export function mapPlaces(content,hero){
 const result=[],append=(kind,list)=>{for(const p of list||[]){const point=p.spawn&&kind==='town'&&!p.capital?{...p,x:p.spawn.x,y:p.spawn.y}:p;if(Number.isFinite(point.x)&&Number.isFinite(point.y)){const target=kind==='portal'&&TASK10_LAYOUT[point.toRegion],names=isTeleportService(point)?TELEPORT_SERVICE_NAMES:point.names||(target?{ru:`В ${target.names.ru}`,en:`To ${target.names.en}`,es:`A ${target.names.es}`}:undefined);result.push({...point,...(names?{names}:{}),mapKind:kind});}}};
 append('town',(content.towns||[]).map(t=>!content.dungeon&&t.id===content.capital?.townId?{...t,capital:true}:t));append('landmark',content.landmarks);append('portal',activeGroundPassages(content));const catacombs=!content.dungeon?CATACOMB_ENTRANCES.filter(p=>p.region===content.id):[];
 const catIds=new Set(catacombs.map(p=>p.id));
 append('dungeon',content.dungeons?.filter(p=>!catIds.has(p.id)));append('catacomb',catacombs);
 if(content.farmCatacomb){
  const actions=hero?catacombFloorActions(hero,content):content.floorLinks||[];
  append('catacomb-floor',actions.filter(p=>Object.hasOwn(floorNames,p.direction)).map(p=>({...p,id:p.id||content.id+':'+p.direction,names:floorNames[p.direction](p.toFloor)})));
 }
 append('receiver',content.receivers);append('teleporter',(content.npcs||[]).filter(p=>p.role==='teleporter'||p.roles?.includes('teleporter')));if(content.exit&&!content.farmCatacomb)append('exit',[content.exit]);return result;
}
export const mapAreaLabels=content=>biomeZones(content);
export function currentMapArea(content,point,language='ru'){
 if(content.dungeon)return mapName(content,language);
 const climate=climateAt(content,point.x,point.y),areas=mapAreaLabels(content).filter(z=>!z.labelOnly&&z.rx>0&&z.ry>0&&((point.x-z.x)/z.rx)**2+((point.y-z.y)/z.ry)**2<=1).sort((a,b)=>Math.hypot(point.x-a.x,point.y-a.y)-Math.hypot(point.x-b.x,point.y-b.y));
 return mapName(areas[0]||climate||content,language);
}
export function visibleQuestMapTargets(targets,definition,content={}){return targets.filter(p=>{if(p.ready)return true;const q=definition(p.id),encounter=[...(content.camps||[]),...(content.bosses||[])].some(m=>Math.hypot(m.x-p.x,m.y-p.y)<1);return q&&!encounter&&!['kill','boss'].includes(q.type)&&!String(q.target||'').includes('-spot-')&&!String(q.target||'').includes('-camp-');});}
