// Fixed regional components stay stackable independent of combat luck.
const material=(id,region,component,level,saleValue,ru,en,es)=>[id,Object.freeze({
 name:ru,names:Object.freeze({ru,en,es}),slot:null,level,saleValue,
 craftingMaterial:true,region,component,stackLimit:100,iconURL:'assets/icons/crafting/'+region+'-'+component+'.svg'
})];
const entries=[
 material('groveOre','forest','ore',1,2,'Железо из дубравы','Grove iron','Hierro de la arboleda'),
 material('groveFiber','forest','fiber',1,2,'Дубравное волокно','Grove fiber','Fibra de la arboleda'),
 material('groveSeal','forest','seal',5,55,'Печать дубравы','Seal of the Grove','Sello de la arboleda'),
 material('frostOre','north','ore',22,4,'Морозная руда','Frost ore','Mineral de escarcha'),
 material('frostFiber','north','fiber',22,4,'Северная шерсть','Northern wool','Lana del norte'),
 material('frostSeal','north','seal',22,110,'Печать инея','Seal of Frost','Sello de la escarcha'),
 material('relicOre','ancient','ore',35,6,'Реликтовая руда','Relic ore','Mineral relicto'),
 material('relicFiber','ancient','fiber',35,6,'Нить руин','Thread of the Ruins','Hilo de las ruinas'),
 material('relicSeal','ancient','seal',35,165,'Печать рун','Runic Seal','Sello rúnico'),
 material('duneOre','desert','ore',42,8,'Руда барханов','Dune ore','Mineral de las dunas'),
 material('duneFiber','desert','fiber',42,8,'Нить барханов','Dune thread','Hilo de las dunas'),
 material('duneSeal','desert','seal',42,230,'Печать солнца','Seal of the Sun','Sello del sol')
];
export const CRAFTING_MATERIALS=Object.freeze(Object.fromEntries(entries));
export const CRAFT_COMPONENTS=Object.freeze(Object.fromEntries(['forest','north','ancient','desert'].map(region=>[
 region,Object.freeze(Object.fromEntries(entries.filter(([,d])=>d.region===region).map(([id,d])=>[d.component,id])))
])));
