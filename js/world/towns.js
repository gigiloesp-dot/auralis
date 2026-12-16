import {CAPITAL_LOCATIONS,capitalLanding} from './capitalLocations.js';
const names=(ru,latin)=>({ru,en:latin,es:latin});
const town=(id,region,x,y,names)=>Object.freeze({id,region,x,y,name:names.ru,names:Object.freeze(names),spawn:Object.freeze({x,y}),safeRadius:120});
export const TOWNS=Object.freeze({
 forestVillage:town('forestVillage','forest',1030,1140,names('Ривенор','Rivenor')),
 riverhaven:town('riverhaven','forest',5250,5200,names('Веларон','Velaron')),
 oakwatch:town('oakwatch','forest',9700,9500,names('Тальмерон','Talmeron')),
 frostford:town('frostford','north',1500,1800,names('Брасток','Brastok')),
 highpass:town('highpass','north',10300,10600,names('Норвас','Norvas')),
 dawncamp:town('dawncamp','ancient',1600,1800,names('Эльдорас','Eldoras')),
 elderSanctum:town('elderSanctum','ancient',11700,11400,names('Астелор','Astelor')),
 caravanOasis:town('caravanOasis','desert',1600,1800,names('Сарвель','Sarvel'))
});
// Save and route keys remain the historic IDs. Only localized display text changes.
export function townDisplayName(id,language='ru',russianCase='nominative'){
 const town=TOWNS[id];if(!town)return '';
 const name=town.names[language]||town.name;
 if(language!=='ru'||russianCase==='nominative')return name;
 const soft=id==='caravanOasis',root=soft?name.slice(0,-1):name;
 if(russianCase==='genitive')return root+(soft?'я':'а');
 if(russianCase==='prepositional')return root+'е';
 return name;
}
export function withTownDisplayNames(town){
 const canonical=TOWNS[town.id];
 return canonical?{...town,names:canonical.names,name:canonical.name}:town;
}
export const getRegionTowns=region=>Object.values(TOWNS).filter(town=>town.region===region);
export function nearestTown(hero){
 const c=CAPITAL_LOCATIONS[hero.region],available=getRegionTowns(hero.region).map(t=>t.id===c?.townId?{...t,...c.center,spawn:capitalLanding(c)}:t);const towns=available.length?available:[TOWNS.forestVillage];
 return towns.reduce((nearest,town)=>Math.hypot(hero.x-town.x,hero.y-town.y)<Math.hypot(hero.x-nearest.x,hero.y-nearest.y)?town:nearest);
}
export function capitalTown(region='forest'){
 const c=Object.hasOwn(CAPITAL_LOCATIONS,region)?CAPITAL_LOCATIONS[region]:CAPITAL_LOCATIONS.forest,town=TOWNS[c.townId];
 return {...town,...c.center,spawn:capitalLanding(c)};
}
export const HERO_START=Object.freeze({region:'forest',...capitalTown('forest').spawn});
// Explicit scripted anchors are still allowed. Ordinary overworld deaths
// return to Velaron from anywhere, not a remote village.
export function respawnAtTown(hero,town=capitalTown()){
 hero.region=town.region;hero.x=town.spawn.x;hero.y=town.spawn.y;
 hero.hp=Math.max(1,Math.round(hero.maxHp*.4));hero.mp=Math.max(0,Math.round(hero.maxMp*.4));return hero;
}
