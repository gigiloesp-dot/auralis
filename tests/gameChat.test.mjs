import test from 'node:test';
import assert from 'node:assert/strict';
import {GAME_CHAT_CHANNELS,GAME_CHAT_HISTORY_LIMIT,GameChatLog,cleanGameChatText} from '../js/systems/gameChat.js';
import {gameChatLine,gameChatText} from '../js/ui/gameChatText.js';
import {grantXp,xpForNextLevel} from '../js/systems/progression.js';
import {createCharacter} from '../js/characters/Character.js';

test('chat has seven localized and uniquely colored channels with explicit future routing scope',()=>{
 assert.deepEqual(Object.keys(GAME_CHAT_CHANNELS),['local','party','guild','world','trade','info','whisper']);
 assert.equal(GAME_CHAT_CHANNELS.local.radius,500);
 assert.equal(GAME_CHAT_CHANNELS.world.scope,'map');
 assert.equal(GAME_CHAT_CHANNELS.trade.scope,'global');
 assert.equal(GAME_CHAT_CHANNELS.whisper.scope,'recipient');
 assert.equal(GAME_CHAT_CHANNELS.info.readOnly,true);
 assert.equal(new Set(Object.values(GAME_CHAT_CHANNELS).map(c=>c.color)).size,7);
 for(const lang of ['ru','en','es'])assert.deepEqual(Object.keys(gameChatText(lang).channels),Object.keys(GAME_CHAT_CHANNELS));
});
test('local echo sanitizes control characters, records scope inputs, never writes Info/PM without valid target',()=>{
 const chat=new GameChatLog();
 assert.equal(chat.echo('info',{text:'fake XP'}).ok,false);
 assert.equal(chat.echo('__proto__',{text:'bad'}).ok,false);
 assert.equal(chat.echo('whisper',{text:'hello'}).reason,'recipient');
 assert.equal(chat.echo('local',{text:'\u0000\u202e   \n'}).reason,'empty');
 const local=chat.echo('local',{text:'<b>обычный текст</b>\n\u202e\u0000 👻',author:'\u202aАльфа',x:10,y:12,map:'north'}).message;
 assert.deepEqual(local.position,{x:10,y:12});assert.equal(local.map,'north');assert.equal(local.author,'Альфа');
 assert.equal(local.body,'<b>обычный текст</b> 👻');
 assert.equal(Array.from(cleanGameChatText('👻'.repeat(1000))).length,240);
 const pm=chat.echo('whisper',{text:'Привет!',recipient:' Мира ',author:'Альфа'}).message;
 assert.deepEqual(gameChatLine(pm,'ru'),{channel:'ПМ',author:'Альфа → Мира',body:'Привет!'});
 assert.deepEqual(chat.entries('world'),[]);
});
test('each channel caps at 50 independently; compact preview merges latest chronological events',()=>{
 const chat=new GameChatLog();
 for(let i=0;i<60;i++)chat.echo('party',{text:String(i)});
 chat.echo('trade',{text:'Продам'});
 assert.equal(chat.event('damage',0,'Wolf'),null);
 chat.event('damage',2.25,{ru:'Волк',en:'Wolf',es:'Lobo'});
 chat.event('xp',50,'Forest');
 assert.equal(chat.entries('party').length,GAME_CHAT_HISTORY_LIMIT);
 assert.equal(chat.entries('party')[0].body,'10');
 assert.deepEqual(chat.recent().map(x=>x.type),['echo','damage','xp']);
 assert.equal(gameChatLine(chat.entries('info')[0],'en').body,'Wolf deals 2.25 damage');
 assert.match(gameChatLine(chat.entries('info')[0],'es').body,/Lobo inflige 2,25 de daño/);
});
test('XP reporting is exact across leveling and logs nothing unusable at level cap',()=>{
 const h=createCharacter({level:55,xp:xpForNextLevel(55)-5}),a=[];
 assert.equal(grantXp(h,10,{onAward:n=>a.push(n)}),true);
 assert.equal(h.level,56);assert.deepEqual(a,[5]);
 assert.equal(grantXp(h,300,{onAward:n=>a.push(n)}),false);
 assert.deepEqual(a,[5]);
 const earlier=createCharacter({level:1,xp:xpForNextLevel(1)-1});grantXp(earlier,7,{onAward:n=>a.push(n)});
 assert.equal(earlier.level,2);assert.deepEqual(a,[5,7]);
});
test('four preview lines merge only the selected channel and addressed private messages',()=>{
 const chat=new GameChatLog();
 chat.event('damage',10,'Волк');chat.event('xp',20,'Волк');
 chat.echo('guild',{text:'Guild'});chat.echo('world',{text:'World'});
 assert.equal(chat.receiveWhisper({author:'Мира',recipient:'Другой',text:'not mine'},'Герой'),null);
 const incoming=chat.receiveWhisper({author:'Мира',recipient:'Герой',text:'Привет'},'Герой');
 const outgoing=chat.echo('whisper',{author:'Герой',recipient:'Мира',text:'Ответ'}).message;
 assert.deepEqual(chat.preview('guild').map(m=>m.body),['Guild','Привет','Ответ']);
 assert.deepEqual(chat.preview('info').map(m=>m.channel),['info','info','whisper','whisper']);
 assert.deepEqual(chat.preview('whisper'),[incoming,outgoing]);
 chat.event('xpCap',0,'Волк');
 assert.equal(chat.preview('info').length,4);
 assert.match(gameChatLine(chat.entries('info').at(-1),'ru').body,/0 опыта.*максимальный уровень/);
});
