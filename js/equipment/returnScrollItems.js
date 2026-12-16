import {TOWNS} from '../world/towns.js';

export const RETURN_SCROLL_PRICE=70;
export const RETURN_SCROLL_STACK=50;
export const returnScrollId=townId=>'returnScroll-'+townId;
export const RETURN_SCROLL_ITEMS=Object.freeze(Object.fromEntries(Object.values(TOWNS).map(town=>{
 const names=Object.freeze({
  ru:'Свиток возврата в '+town.names.ru,
  en:'Scroll of Return to '+town.names.en,
  es:'Pergamino de retorno a '+town.names.es
 });
 return [returnScrollId(town.id),Object.freeze({name:names.ru,names,slot:null,level:1,returnTownId:town.id,stackLimit:RETURN_SCROLL_STACK})];
})));
