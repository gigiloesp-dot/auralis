import {VIPER_KEEP,VIPER_MODES} from '../dungeons/viperKeep.js';
import {WARDEN_NPC_ID} from '../world/riverhavenCitadel.js';

const deals=[
 ['easy',25000,40000,10,'Зелёный змей','Green Serpent','Serpiente verde','Зелёного змея'],
 ['medium',50000,75000,15,'Жёлтый змей','Yellow Serpent','Serpiente amarilla','Жёлтого змея'],
 ['hard',95000,110000,20,'Красный змей','Red Serpent','Serpiente roja','Красного змея']
];
export const VIPER_BOUNTIES=Object.freeze(deals.map(([mode,xp,gold,potions,ru,en,es,object])=>Object.freeze({
 id:'viper-bounty-'+mode,npcId:WARDEN_NPC_ID,region:VIPER_KEEP.region,type:'dungeon',target:VIPER_KEEP.id,
 daily:true,dailyIndependent:true,targetDifficulty:mode,level:VIPER_MODES[mode].level,required:1,xp,gold,potionRewards:{hp:potions,mp:potions},
 location:{region:VIPER_KEEP.region,x:VIPER_KEEP.x,y:VIPER_KEEP.y,radius:VIPER_KEEP.radius},
 title:{ru,en,es},
 description:{
  ru:'Победи '+object+' в Змеиных залах Веларона и вернись к Вардену.',
  en:'Defeat the '+en+' in the Viper Halls of Velaron, then report back to Varden.',
  es:'Derrota a la '+es+' en los Salones de la Víbora de Velaron y vuelve con Varden.'
 }
})));
