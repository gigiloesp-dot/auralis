// Each name is a render-only material kit, keyed by the stable dungeon ID.
// Material, silhouette and landmark are independent of combat difficulty.
const kit=(id,material,motif,wall,ground,light,trim,aura)=>Object.freeze({id,material,motif,wall,ground,light,trim,aura});
export const DUNGEON_INTERIORS=Object.freeze({
 dungeon1:kit('root-cellar','loam','roots','#47352b','#373b30','#969061','#574334','#a8be65'), // bear den, spiders
 dungeon2:kit('webbed-well','cobble','web','#3c4550','#363e49','#95a7aa','#6a6570','#b9cecc'), // spiders and skeletons at the well
 dungeon3:kit('oak-king','wood','oak','#40513b','#36352c','#9da479','#8a633e','#c3be62'), // overgrown burial hall
 dungeon4:kit('frostford','ice','frost','#29475a','#344c5e','#86bfcf','#5b879a','#72ddf0'), // golem and wolves
 dungeon5:kit('blue-mine','rail','mine','#253e5e','#293949','#829db6','#716352','#569ef0'), // blue crystal mine, wolf den
 dungeon6:kit('white-fortress','ashlar','fortress','#526271','#404a56','#aebcc7','#566e87','#bdddf2'), // skeletal garrison
 dungeon7:kit('north-watch','slate','watch','#383b60','#313653','#848cbb','#626d84','#9a8bfa'), // isolated pack and ice golems
 dungeon8:kit('forgotten-archive','mosaic','archive','#443e52','#3b3d4c','#a194ab','#725a53','#af8bed'), // sentinel archive
 dungeon9:kit('shattered-moon','marble','moon','#553a5c','#45374f','#b29eb7','#866b89','#dfa0eb'), // wisp temple
 dungeon10:kit('eternal-light','bands','crypt','#665740','#48423b','#b8a486','#9b7c49','#f8c46d'), // sentinel catacombs
 dungeon11:kit('silent-judgment','basalt','judgment','#394451','#323f43','#8daca9','#535f62','#91d8c0'), // bones and silent guardians
 dungeon12:kit('auralis-heart','geode','heart','#4b355d','#3b314e','#a384c5','#6c5793','#e193ff'), // arcane core
 dungeon13:kit('buried-cistern','bricks','cistern','#675238','#3e4c47','#9fa998','#7c7052','#58d0bd'), // scarab reservoir
 dungeon14:kit('scarlet-warren','sand','venom','#643b2c','#503832','#bb8167','#8d5338','#fb8d55'), // desert snake, scarlet refuge
 dungeon15:kit('cracked-mirrors','polished','mirror','#55495d','#413748','#c1a8ac','#936e60','#ffb3cf'), // wisps and root guardian
 dungeon16:kit('broken-aqueduct','sandstone','aqueduct','#675740','#50443a','#bd9d71','#8d6640','#83d5d8'), // sentinel and fallen knight
 dungeon17:kit('extinguished-sun','obsidian','orrery','#47364c','#322c40','#a078a2','#8a6354','#ed9c66') // void, extinguished sun
});

// Optional farming wings use separate palettes without altering any of the
// existing story dungeon art keys or difficulty variants.
export const GALA_INTERIORS=Object.freeze({
 galaStone:kit('gala-stone','marble','heart','#4c4a59','#34313a','#c8b991','#736a73','#eaaa69'),
 galaDeep:kit('gala-deep','ashlar','heart','#423950','#352d41','#ac9bbc','#715873','#dc9568'),
 galaEmber:kit('gala-ember','obsidian','heart','#493639','#322b33','#bf9188','#83524c','#fca162')
});
export const VIPER_INTERIORS=Object.freeze({
 viperGreen:kit('viper-green','ashlar','venom','#344337','#2c352e','#a6c88b','#686f51','#83f69a'),
 viperYellow:kit('viper-yellow','sandstone','venom','#504632','#3f3629','#e3c18a','#856941','#ffde77'),
 viperRed:kit('viper-red','basalt','venom','#49343a','#372c31','#c8938c','#82534d','#ff746b')
});
export const CATACOMB_INTERIORS=Object.freeze({
 frost:kit('troy-frost','ice','frost','#2c5368','#2a4156','#a1def2','#6698b4','#83e7fb'),
 shadow:kit('shadow-vault','slate','moon','#453854','#30283f','#9d84be','#6c5283','#c1a0ee'),
 beast:kit('beast-tombs','sandstone','venom','#69513c','#4f3a29','#c69b6b','#986a42','#f5b25d')
});
