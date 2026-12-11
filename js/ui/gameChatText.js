const text={
 ru:{
  title:'Чат',open:'Открыть чат',close:'Закрыть чат',preview:'Чат и журнал боя',history:'История канала',
  channels:{local:'Общее',party:'Группа',guild:'Гильдия',world:'Мир',trade:'Продажа',info:'Инфо',whisper:'ПМ'},
  empty:'Сообщений пока нет.',emptyDraft:'Введи сообщение.',recipient:'Кому',needRecipient:'Введи имя получателя.',player:'Персонаж',system:'Игра',
  notice:'Одиночная игра. Сообщения видны только тебе.',infoNotice:'Журнал игры. Здесь нельзя писать.',
  prompt:'Сообщение',send:'Добавить',channelLabel:'Канал чата',
  xp:(n,source)=>'Получено '+n+' опыта'+(source?' · '+source:''),
  xpCap:(_,source)=>'Получено 0 опыта (максимальный уровень)'+(source?' · '+source:''),
  damage:(n,source)=>source?source+' наносит '+n+' урона':'Получено '+n+' урона'
 },
 en:{
  title:'Chat',open:'Open chat',close:'Close chat',preview:'Chat and combat log',history:'Channel history',
  channels:{local:'Local',party:'Party',guild:'Guild',world:'World',trade:'Trade',info:'Info',whisper:'PM'},
  empty:'No messages yet.',emptyDraft:'Enter a message.',recipient:'To',needRecipient:'Enter a recipient name.',player:'Character',system:'Game',
  notice:'Single-player. Messages are visible only to you.',infoNotice:'Game log. This channel is read-only.',
  prompt:'Message',send:'Add',channelLabel:'Chat channel',
  xp:(n,source)=>'Gained '+n+' XP'+(source?' · '+source:''),
  xpCap:(_,source)=>'Gained 0 XP (max level)'+(source?' · '+source:''),
  damage:(n,source)=>source?source+' deals '+n+' damage':'Took '+n+' damage'
 },
 es:{
  title:'Chat',open:'Abrir chat',close:'Cerrar chat',preview:'Chat y registro de combate',history:'Historial del canal',
  channels:{local:'Local',party:'Grupo',guild:'Gremio',world:'Mundo',trade:'Venta',info:'Info',whisper:'MP'},
  empty:'Todavía no hay mensajes.',emptyDraft:'Escribe un mensaje.',recipient:'Para',needRecipient:'Escribe el nombre del destinatario.',player:'Personaje',system:'Juego',
  notice:'Partida individual. Solo tú puedes ver los mensajes.',infoNotice:'Registro del juego. Este canal es de solo lectura.',
  prompt:'Mensaje',send:'Añadir',channelLabel:'Canal de chat',
  xp:(n,source)=>'Ganaste '+n+' EXP'+(source?' · '+source:''),
  xpCap:(_,source)=>'Ganaste 0 EXP (nivel máximo)'+(source?' · '+source:''),
  damage:(n,source)=>source?source+' inflige '+n+' de daño':'Recibiste '+n+' de daño'
 }
};
const amounts=new Map();
export const gameChatText=language=>text[language]||text.ru;
export function gameChatLine(message,language,compact=false){
 const t=gameChatText(language),channel=t.channels[message.channel];
 if(message.type==='echo')return {channel,author:(message.author||t.player)+(message.recipient?' → '+message.recipient:''),body:message.body};
 if(!amounts.has(language))amounts.set(language,new Intl.NumberFormat(language,{maximumFractionDigits:2}));
 const amount=amounts.get(language).format(message.amount);
 const source=typeof message.source==='string'?message.source:message.source?.[language]||message.source?.ru||message.source?.en;
 if(compact&&message.type==='damage'){
  const brief={ru:'−'+amount+' ОЗ',en:'−'+amount+' HP',es:'−'+amount+' PS'}[language]||'−'+amount+' HP';
  return {channel,author:t.system,body:brief+(source?' · '+source:'')};
 }
 return {channel,author:t.system,body:t[message.type](amount,source)};
}
