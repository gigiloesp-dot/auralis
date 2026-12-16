// Fixed overworld clearings. Interior layout and dungeon IDs are unchanged.
const clearings={
 dungeon1:[955,2445],
 dungeon2:[4285,5435],
 dungeon3:[8590,9570],
 dungeon4:[1230,2770],
 dungeon5:[4765,3730],
 dungeon6:[6995,8395],
 dungeon7:[10345,11580],
 dungeon8:[2995,1870],
 dungeon9:[3625,5285],
 dungeon10:[7155,5855],
 dungeon11:[10080,8795],
 dungeon12:[12265,12205],
 dungeon13:[1100,2661],
 dungeon14:[6367,4216],
 dungeon15:[4229,11105],
 dungeon16:[6068,16104],
 dungeon17:[15879,16612]
};
export function overworldDungeonEntrance(definition){
 const [x,y]=clearings[definition.id];
 return Object.freeze({...definition,x,y});
}
