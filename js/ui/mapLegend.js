import {bridgeLayout} from '../world/regionalBridges.js';
import {mapPlaces} from '../world/mapPresentation.js';
import {regionRoads} from '../world/chunkGeometry.js';

const TEXT={
 ru:{legend:'Легенда',player:'Ваш персонаж',town:'Поселение',capital:'Главный город',portal:'Вход или выход испытания',teleporter:'NPC-телепортер',receiver:'Пункт прибытия',road:'Дорога или тропа',bridge:'Мост',dungeon:'Подземелье',catacomb:'Катакомбы','catacomb-floor':'Переход между этажами',exit:'Выход',landmark:'Ориентир',river:'Река',area:'Название области',floor:'Доступный проход'},
 en:{legend:'Legend',player:'Your character',town:'Settlement',capital:'Main city',portal:'Trial entrance or exit',teleporter:'Teleporter NPC',receiver:'Arrival point',road:'Road or trail',bridge:'Bridge',dungeon:'Dungeon',catacomb:'Catacombs','catacomb-floor':'Floor gateway',exit:'Exit',landmark:'Landmark',river:'River',area:'Area name',floor:'Accessible floor'},
 es:{legend:'Leyenda',player:'Tu personaje',town:'Poblado',capital:'Ciudad principal',portal:'Entrada o salida de prueba',teleporter:'NPC teletransportador',receiver:'Punto de llegada',road:'Camino o sendero',bridge:'Puente',dungeon:'Mazmorra',catacomb:'Catacumbas','catacomb-floor':'Paso entre pisos',exit:'Salida',landmark:'Lugar de interés',river:'Río',area:'Nombre de la zona',floor:'Paso accesible'}
};
export const mapLegendText=language=>TEXT[language]||TEXT.ru;
// Only categories which the real map renderer draws are described. Quest,
// monster and camp descriptors never enter the region-map legend.
export function mapLegendEntries(content,language='ru'){
 const text=mapLegendText(language),places=mapPlaces(content),types=new Set(places.map(p=>p.mapKind));
 if(places.some(p=>p.capital))types.add('capital');
 types.add('player');
 if(regionRoads(content).length)types.add('road');
 if(content.id!=='desert'&&bridgeLayout(content).length)types.add('bridge');
 if(content.dungeon){if(content.walkableRects?.length)types.add('floor');}
 else{types.add('area');if(content.river!==false)types.add('river');}
 const icons={player:'➤',town:'⌂',capital:'♜',portal:'◇',teleporter:'◇',receiver:'↧',road:'━',bridge:'╪',dungeon:'∩',catacomb:'⌓','catacomb-floor':'◆',exit:'∩',landmark:'●',river:'≈',area:'Aa',floor:'▱'};
 return Object.entries(icons).filter(([kind])=>types.has(kind)).map(([kind,icon])=>({kind,icon,label:text[kind]}));
}
