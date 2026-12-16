import {elfStaticCalibration} from '../characters/animations/assassinElfGait.js';
// Neutral adult body atlases are independent of the preserved dressed images.
// Heights and foot registration were measured from the accepted native PNGs.
const bodies={
 warrior:{height:80,width:34,feet:[246,227.5,221,218],heights:[197.5,177.5,177.5,168]},
 archer:{height:80,width:31,feet:[242,219,210.5,215.5],heights:[184,156,159.5,154]},
 mage:{height:82,width:31,feet:[246,246,246,246],heights:[201,201,201,201]},
 paladin:{height:82,width:36,feet:[246,246,246,246],heights:[201,201,201,201]},
 assassin:{height:80,width:32,feet:[233.5,238,238,238],heights:[178.5,178.5,178.5,178.5],bodyType:'adult-elf'},
 cannoneer:{height:62,width:42,feet:[246,246,246,246],heights:[155,155,155,155],bodyType:'adult-dwarf'}
};
const banks=['idle','run-a','run-b','attack'];
export const HERO_BASE_ART=Object.freeze(Object.fromEntries(Object.entries(bodies).map(([id,b])=>{
 const scale=b.height/b.heights[0],source=['warrior','paladin','mage','cannoneer'].includes(id)?id+'-registered':id;
 return [id,{key:'actor-'+id+'-base',url:'assets/actors/heroes/base/'+source+(id==='cannoneer'?'.webp':'.png'),atlasURL:'assets/actors/heroes/base/'+source+'.json',baseBody:true,...(id==='warrior'?{refreshWarrior:true}:{}),...(id==='paladin'?{refreshPaladin:true}:{}),...(id==='mage'?{refreshMage:true}:{}),...(id==='cannoneer'?{refreshCannoneer:true}:{}),...(id==='archer'?{refreshArcher:true}:{}),...(id==='assassin'?{elfBody:true,...elfStaticCalibration(scale)}:{}),bakedEquipment:false,underwear:'neutral-gray',bodyType:b.bodyType||'adult-human',bodyDwarf:b.bodyType==='adult-dwarf',bodyHeight:b.height,bodyWidth:b.width,equipment:true,equipmentScaleY:1,scale,baselines:Object.fromEntries(banks.map((bank,i)=>[bank,b.feet[i]])),poseHeights:Object.fromEntries(banks.map((bank,i)=>[bank,b.heights[i]*scale]))}];
})));
