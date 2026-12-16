import {GALA_KEY_DROP,GALA_KEY_TIERS} from '../equipment/galaKeys.js';
import {consumableEventRoll} from './groundConsumables.js';

export function rollGalaKeyPartDrop(monster,deathAt,content,roll=consumableEventRoll){
 if(content?.farmCatacomb!==true||content.floor!==5||monster?.kind?.farmCatacomb!==true||!monster.kind.boss
   ||!Number.isFinite(deathAt)||deathAt<0||deathAt>8640000000000000||typeof monster.key!=='string'||!monster.key||monster.key.length>160)return [];
 const tier=GALA_KEY_TIERS.find(t=>t.catacomb===content.dungeonId);
 if(!tier||monster.id!==tier.catacomb+':keeper'||!content.bosses?.some(b=>b.id===monster.id))return [];
 // One independent event roll: 5% doubles, 15% singles, 80% no fragments.
 const chance=roll(monster.key,deathAt,'gala-key-fragment-v1');
 const quantity=chance<GALA_KEY_DROP.double?2:chance<GALA_KEY_DROP.double+GALA_KEY_DROP.single?1:0;
 return quantity?[{id:tier.part,rarity:'common',quantity}]:[];
}
