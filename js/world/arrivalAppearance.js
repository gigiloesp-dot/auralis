import {climateAt} from './climate.js';
import {climateFrame} from '../assets/climateArt.js';
import {environmentFrame} from '../assets/environmentArt.js';
// Existing biome paintings only; no new portal animation, collider or texture.
export function arrivalAppearance(content,point){
 const biome=climateAt(content,point.x,point.y)?.id||content.id;
 let prop=environmentFrame('rock'),glow=0x83cfa4,ink='#c7efd7',tint=0xc4d2bb,scale=.075;
 if(biome==='volcanic'){prop=climateFrame('lavaRock');glow=0xe99858;ink='#ffdcaa';tint=0xffffff;scale=.1;}
 else if(content.id==='north'){prop=climateFrame('snowRock');glow=0x9ddfff;ink='#d4f1ff';tint=0xffffff;scale=.1;}
 else if(content.id==='desert'){glow=0xe7b661;ink='#ffe0a0';tint=0xf1cc92;}
 else if(content.id==='ancient'){prop=environmentFrame('ruin');glow=0xb69ae4;ink='#e4d2ff';tint=0xc8b5d6;scale=.065;}
 else if(biome==='abandoned-city'){prop=environmentFrame('ruin');tint=0xb6c4a3;scale=.065;}
 return {biome,...prop,glow,ink,tint,scale};
}
