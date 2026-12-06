import {text} from '../i18n/messages.js';
import {POTION_RESTORE_FRACTION} from '../systems/potions.js';
import {WIND_RUN_SCALE,WIND_POTION_MS} from '../systems/quickItems.js';
import {WIND_POTION_ITEM,WIND_POTION_ICON} from '../equipment/windPotionItem.js';

const art=Object.freeze({hp:'assets/icons/potions/health.png',mp:'assets/icons/potions/mana.png',wind:WIND_POTION_ICON});
export const potionSprite=resource=>art[resource];
export function potionDescription(resource,language){
 const t={
  ru:{wind:'Скорость бега +{boost}% на {seconds} секунд.',hp:'Восстанавливает {n}% от максимума ОЗ',mp:'Восстанавливает {n}% от максимума ОМ'},
  en:{wind:'Run speed +{boost}% for {seconds} seconds.',hp:'Restores {n}% of max health',mp:'Restores {n}% of max mana'},
  es:{wind:'Velocidad de carrera +{boost}% durante {seconds} segundos.',hp:'Restaura el {n}% de la salud máxima',mp:'Restaura el {n}% del maná máximo'}
 };
 return (t[language]||t.ru)[resource].replace('{n}',String(Math.round(POTION_RESTORE_FRACTION*100))).replace('{boost}',String(Math.round((WIND_RUN_SCALE-1)*100))).replace('{seconds}',String(WIND_POTION_MS/1000));
}
export function potionImage(resource){
 const img=document.createElement('img');img.src=potionSprite(resource);img.alt='';return img;
}
export function potionName(resource,language){return resource==='wind'?(WIND_POTION_ITEM.names[language]||WIND_POTION_ITEM.name):text(resource+'Potion',language);}
