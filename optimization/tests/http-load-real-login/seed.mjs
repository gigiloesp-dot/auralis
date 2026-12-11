import assert from 'node:assert/strict';
import {writeFileSync,mkdirSync,realpathSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import {resolve,dirname,basename} from 'node:path';
import {pathToFileURL} from 'node:url';
if(process.env.AURALIS_SYNTHETIC_HTTP_LOAD!=='1')throw Error('Explicit local test flag required');
const [project,dir,mode,count]=process.argv.slice(2);
const n=Number(count),source=pathToFileURL(realpathSync(project)+'/');
const dataDir=resolve(dir,'data');
assert.match(basename(realpathSync(dir)),/^auralis-http-load-[A-Za-z0-9]+$/);
assert(['clustered','dispersed'].includes(mode)&&n>=2&&n<=100&&Number.isSafeInteger(n));
mkdirSync(dataDir,{mode:0o700});
const load=p=>import(new URL(p,source));
const {createAccounts}=await load('server/accounts.mjs');
const accounts=createAccounts({dataDir});
const {createCharacter}=await load('game/js/characters/Character.js');
const {Save}=await load('game/js/systems/save.js');
const {RULES_VERSION}=await load('game/js/config/gameRules.js');
const {getRegionContent}=await load('game/js/world/regionContent.js');
const {monsterDescriptors}=await load('game/js/monsters/MonsterStream.js');
const {monsterKind}=await load('game/js/monsters/monsters.js');
const {fieldWalkable}=await load('server/fieldNavigation.mjs');
const {fieldPlayerSafe}=await load('server/fieldMonsterMotion.mjs');
const m=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const regionIds=['forest','north','ancient','desert'], perArea={}, rows={};
 for(const area of regionIds){
  const c=getRegionContent(area), d=monsterDescriptors(c);
  const candidates=d.filter(p=>{
   const kind=monsterKind(p,area);
   return p.x>250&&p.y>250&&p.x<c.width-250&&p.y<c.height-250&&!kind.boss&&!fieldPlayerSafe(c,p);
  }).sort((a,b)=>monsterKind(a,area).level-monsterKind(b,area).level);
  const anchors=[];
  for(const p of candidates){
   if(anchors.some(a=>m(a,p)<2100))continue;
   const good=[]; 
   for(let j=0;j<20;j++){
    const angle=j*Math.PI/10,delta=52;
    const x=Math.round(p.x+Math.cos(angle)*delta),y=Math.round(p.y+Math.sin(angle)*delta);
    if(fieldWalkable(c,x,y,12)&&!fieldPlayerSafe(c,{x,y}))good.push({x,y});
   }
   if(good.length>5)anchors.push({...p,good});
   if(anchors.length>=20)break;
  }
  perArea[area]={actors:d.length,ordinary:candidates.length,locations:anchors.length,anchors};
 }

 rows[mode]=[];
 const password=randomBytes(24).toString('hex');
 for(let i=0;i<n;i++){
   const region=mode==='clustered'?'forest':regionIds[i%4], area=perArea[region];
   const camp=mode==='clustered'?area.anchors[0]:area.anchors[Math.floor(i/4)%area.anchors.length];
   const point=camp.good[i%camp.good.length];
   const name=(mode==='clustered'?'DiC':'DiD')+i;
   const character=Save.normalize(createCharacter({name,classId:'archer',region,...point,level:56,stats:{endurance:75,agility:40,strength:24,intelligence:15,luck:20},learnedSkills:{archer_0:1},skillSlots:['archer_0',null,null,null]}));
   Object.assign(character,{region,...point});
   const {token}=await accounts.register({username:name,password});
   const user=accounts.authenticate(token);
   accounts.acceptRules(user,{version:RULES_VERSION,accept:true});
   const created=accounts.putSlot(user,1,character);assert.equal(created.name,name);
   rows[mode].push({username:name,point,anchor:{x:camp.x,y:camp.y},anchorId:camp.id,region});
 }
 writeFileSync(resolve(dir,'login-fixtures.json'),JSON.stringify({rows,password}),{mode:0o600,flag:'wx'});
