import {TOWNS} from '../world/towns.js';

export const RETURN_SCROLL_PRICE=70;
export const RETURN_SCROLL_STACK=50;
export const returnScrollId=townId=>'returnScroll-'+townId;
const russianDestination=Object.freeze({
 forestVillage:'Лесную деревню',riverhaven:'Речную гавань',oakwatch:'Дубовую стражу',
 frostford:'Морозный брод',highpass:'Высокий перевал',dawncamp:'Лагерь рассвета',
 elderSanctum:'Древнее святилище',caravanOasis:'Караванный оазис'
});
export const RETURN_SCROLL_ITEMS=Object.freeze(Object.fromEntries(Object.values(TOWNS).map(town=>{
 const names=Object.freeze({
  ru:'Свиток возврата в '+russianDestination[town.id],
  en:'Scroll of Return to '+town.names.en,
  es:'Pergamino de retorno '+(town.id==='elderSanctum'?'al ':'a ')+town.names.es
 });
 return [returnScrollId(town.id),Object.freeze({name:names.ru,names,slot:null,level:1,returnTownId:town.id,stackLimit:RETURN_SCROLL_STACK})];
})));
