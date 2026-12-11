import {BRASTOK_SPRITE_ART,CAPITAL_SPRITE_ART,SOUTHERN_CITY_SPRITE_ART,VELARON_SPRITE_ART} from './capitalSpriteArt.js';
import {ROAD_ART_KEY,ROAD_ART_URL} from '../world/render/RoadAppearance.js';
import {CLIMATE_ART} from './climateArt.js';
import {DESERT_ART} from './desertArt.js';
import {ENVIRONMENT_ART} from './environmentArt.js';
// The four small baked surface atlases are independent from world sprites.
const ground=Object.fromEntries(['forest','north','ancient','desert'].map(id=>['aur210-'+id,{type:'image',url:'./assets/terrain/'+id+'.webp'}]));
// Shared, trimmed transparent portal sprites. Referenced by every capital
// and by the biome-specific dungeon entrance renderers.
const portalArt=Object.fromEntries(['gray','gold','snow','violet','redrock'].map(kind=>[
 'portal-stone-'+kind,{type:'image',url:'./assets/world/portals/stone-'+kind+'.webp'}
]));
// A single source of truth for optional visual assets.
// Add an entry when a real image is committed. Missing assets are not loaded.
export const ASSET_MANIFEST=Object.freeze({
 characters:{},equipment:{},world:{...ground,...portalArt,...CAPITAL_SPRITE_ART,...VELARON_SPRITE_ART,...BRASTOK_SPRITE_ART,...SOUTHERN_CITY_SPRITE_ART,[ROAD_ART_KEY]:{type:'image',url:ROAD_ART_URL},[CLIMATE_ART.key]:CLIMATE_ART.entry,[ENVIRONMENT_ART.key]:ENVIRONMENT_ART.entry,[DESERT_ART.key]:DESERT_ART.entry},effects:{}
});
export function getAsset(category,id){return ASSET_MANIFEST[category]?.[id]??null;}
