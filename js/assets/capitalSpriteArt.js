// Board selections from the owner. Every live image is a crop of the chosen
// sprite board; there is no procedural substitute in a normally loaded build.
export const CAPITAL_SPRITE_REGIONS=Object.freeze({
 forest:Object.freeze({fenceSlope:-.025,fenceBase:.82,castleBase:.973}),
 north:Object.freeze({fenceSlope:-.101,fenceBase:.862,castleBase:.981}),
 ancient:Object.freeze({fenceSlope:.085,fenceBase:.86,castleBase:.978}),
 desert:Object.freeze({fenceSlope:.088,fenceBase:.839,castleBase:.977})
});
const names=['castle','house-a','house-b','fence'];
export const capitalSpriteKey=(region,variant)=>'capital-sprite-'+region+'-'+variant;
export const CAPITAL_SPRITE_ART=Object.freeze(Object.fromEntries(Object.keys(CAPITAL_SPRITE_REGIONS).flatMap(region=>
 names.map(variant=>[capitalSpriteKey(region,variant),{type:'image',url:'./assets/world/capitals/'+region+'-'+variant+'.webp'}]))));
export function capitalSpriteVariant(region,prop){
 if(!Object.hasOwn(CAPITAL_SPRITE_REGIONS,region))return null;
 if(prop.style?.startsWith('citadel-'))return null;
 if(prop.kind==='capitalWall')return 'fence';
 if(prop.kind!=='capitalHouse')return null;
 if(prop.id?.endsWith('-capital-castle'))return 'castle';
 const building=prop.id?.match(/-capital-(?:building|house)-(\d+)$/);
 return building?(Number(building[1])%2?'house-b':'house-a'):null;
}

// Bespoke illustrated pieces based on the approved Velaron city sheet.
export const velaronSpriteKey=variant=>'velaron-painted-'+variant;
export const VELARON_SPRITE_ART=Object.freeze(Object.fromEntries(['gatehouse','hall','ward','market','tower','cottage-teal','cottage-clay'].map(variant=>[
 velaronSpriteKey(variant),{type:'image',url:'./assets/world/capitals/velaron-'+variant+'.webp'}
])));

// Original snowbound timber pieces cut from the Brastok production sheet.
export const brastokSpriteKey=variant=>'brastok-painted-'+variant;
export const BRASTOK_SPRITE_ART=Object.freeze(Object.fromEntries(['hall','house','forge','bluehouse'].map(variant=>[
 brastokSpriteKey(variant),{type:'image',url:'./assets/world/capitals/brastok-'+variant+'.webp'}
])));

export const citySpriteKey=(city,variant)=>city+'-painted-'+variant;
const paintedCity=(city,variants)=>Object.fromEntries(variants.map(variant=>[
 citySpriteKey(city,variant),{type:'image',url:'./assets/world/capitals/'+city+'-'+variant+'.webp'}
]));
export const SOUTHERN_CITY_SPRITE_ART=Object.freeze({
 ...paintedCity('eldoras',['house','forge','temple','castle','rockwide','rocktall']),
 ...paintedCity('sarvel',['palace','house','workshop','palm'])
});
