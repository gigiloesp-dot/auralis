import {text} from '../i18n/messages.js';
import {POTION_RESTORE_FRACTION} from '../systems/potions.js';

const art=Object.freeze({hp:'assets/icons/potions/health.png',mp:'assets/icons/potions/mana.png'});
export const potionSprite=resource=>art[resource];
export function potionDescription(resource,language){
 const t={
  ru:{hp:'Восстанавливает {n}% от максимума ОЗ',mp:'Восстанавливает {n}% от максимума ОМ'},
  en:{hp:'Restores {n}% of max health',mp:'Restores {n}% of max mana'},
  es:{hp:'Restaura el {n}% de la salud máxima',mp:'Restaura el {n}% del maná máximo'}
 };
 return (t[language]||t.ru)[resource].replace('{n}',String(Math.round(POTION_RESTORE_FRACTION*100)));
}
export function potionImage(resource){
 const img=document.createElement('img');img.src=potionSprite(resource);img.alt='';return img;
}
export function potionName(resource,language){return text(resource+'Potion',language);}
