const keyTiers=[
 ['catacomb-troy',40,'north','#7ee9bc'],
 ['catacomb-shadow',46,'ancient','#c4a0ff'],
 ['catacomb-beast',54,'desert','#ffbc66']
];
export const GALA_KEY_PARTS_REQUIRED=4;
export const GALA_KEY_DROP=Object.freeze({single:.15,double:.05});
export const GALA_KEY_TIERS=Object.freeze(keyTiers.map(([catacomb,level,region,color])=>Object.freeze({
 catacomb,level,region,color,key:'galaKey'+level,part:'galaKeyPart'+level
})));

function gear(tier,part){
 const {level}=tier;
 const names=part
  ?{ru:'Часть ключа Гала '+level+' ур.',en:'Gala Key Fragment · Lv. '+level,es:'Fragmento de la Llave de Gala · Nv. '+level}
  :{ru:'Ключ Гали '+level+' ур.',en:'Gala Key · Lv. '+level,es:'Llave de Gala · Nv. '+level};
 return Object.freeze({name:names.ru,names:Object.freeze(names),slot:null,level,saleValue:0,stackLimit:100,
  galaKeyLevel:level,galaKeyPart:part,catacomb:tier.catacomb});
}
export const GALA_KEY_ITEMS=Object.freeze(Object.fromEntries(GALA_KEY_TIERS.flatMap(t=>[[t.key,gear(t,false)],[t.part,gear(t,true)]])));
