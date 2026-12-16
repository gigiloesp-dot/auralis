export const GAME_CHAT_HISTORY_LIMIT=50;
export const GAME_CHAT_TEXT_MAX=240;
export const GAME_CHAT_NAME_MAX=32;
export const GAME_CHAT_LOCAL_RADIUS=500;
export const GAME_CHAT_CHANNELS=Object.freeze({
 local:Object.freeze({scope:'distance',radius:GAME_CHAT_LOCAL_RADIUS,color:'#f7f0dd'}),
 party:Object.freeze({scope:'party',color:'#9de7fc'}),
 guild:Object.freeze({scope:'guild',color:'#b8ee9a'}),
 world:Object.freeze({scope:'map',color:'#f9d879'}),
 trade:Object.freeze({scope:'global',color:'#ffc29c'}),
 info:Object.freeze({scope:'system',readOnly:true,color:'#e6ceff'}),
 whisper:Object.freeze({scope:'recipient',color:'#ffafe8'})
});
export function cleanGameChatText(value,max=GAME_CHAT_TEXT_MAX){
 if(typeof value!=='string')return '';
 return Array.from(value.slice(0,max*4).replace(/[\p{Cc}\p{Cf}]/gu,' ').replace(/\s+/gu,' ').trim()).slice(0,max).join('');
}
const channelValid=channel=>typeof channel==='string'&&Object.hasOwn(GAME_CHAT_CHANNELS,channel);
const safeName=name=>cleanGameChatText(name,GAME_CHAT_NAME_MAX);
function infoSource(source){
 if(typeof source==='string')return cleanGameChatText(source,80);
 if(!source||typeof source!=='object')return '';
 return Object.freeze(Object.fromEntries(['ru','en','es'].map(lang=>[lang,cleanGameChatText(source[lang],80)])));
}
// Session-only by design. Future multiplayer routing has a declared channel
// scope, not a fictional network, friend list, guild, or receiving client.
export class GameChatLog{
 constructor(){
  this.nextId=1;
  this.messages=Object.fromEntries(Object.keys(GAME_CHAT_CHANNELS).map(key=>[key,[]]));
 }
 #add(channel,entry){
  const messages=this.messages[channel],message=Object.freeze({id:this.nextId++,channel,...entry});
  messages.push(message);
  if(messages.length>GAME_CHAT_HISTORY_LIMIT)messages.shift();
  return message;
 }
 echo(channel,{text,author,recipient,map,x,y}={}){
  if(!channelValid(channel)||GAME_CHAT_CHANNELS[channel].readOnly)return {ok:false,reason:'readOnly'};
  const body=cleanGameChatText(text),name=safeName(author),to=safeName(recipient);
  if(!body)return {ok:false,reason:'empty'};
  if(channel==='whisper'&&!to)return {ok:false,reason:'recipient'};
  const position=Number.isFinite(x)&&Number.isFinite(y)?Object.freeze({x,y}):null;
  return {ok:true,message:this.#add(channel,{type:'echo',body,author:name,recipient:channel==='whisper'?to:'',map:safeName(map),position})};
 }
 receiveWhisper({text,author,recipient}={},heroName){
  const body=cleanGameChatText(text),name=safeName(author),to=safeName(recipient);
  if(!body||!name||!to||to!==safeName(heroName))return null;
  return this.#add('whisper',{type:'echo',body,author:name,recipient:to,incoming:true});
 }
 preview(channel,limit=4){
  const rows=this.entries(channel);
  return (channel==='whisper'?rows:rows.concat(this.messages.whisper)).sort((a,b)=>a.id-b.id).slice(-limit);
 }
 event(type,amount,source=''){
  if(!['damage','xp','xpCap'].includes(type)||!Number.isFinite(amount)||(type==='xpCap'?amount!==0:amount<=0))return null;
  return this.#add('info',{type,amount,source:infoSource(source)});
 }
 entries(channel){return channelValid(channel)?this.messages[channel].slice():[];}
 recent(limit=3){
  return Object.values(this.messages).flatMap(rows=>rows.slice(-limit)).sort((a,b)=>a.id-b.id).slice(-limit);
 }
}
