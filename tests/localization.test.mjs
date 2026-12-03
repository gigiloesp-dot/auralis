import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {UI_TRANSLATIONS,uiText} from '../js/i18n/uiText.js';
import {getSkills} from '../js/skills/skillData.js';
import {CLASSES,className} from '../js/characters/classes.js';
import {ITEM_DEFS,itemName} from '../js/equipment/items.js';
import {createCharacter} from '../js/characters/Character.js';
import {CharacterPanel} from '../js/ui/CharacterPanel.js';
import {InventoryPanel} from '../js/ui/InventoryPanel.js';
import {SkillsPanel} from '../js/ui/SkillsPanel.js';
const cyrillic=/[А-Яа-яЁё]/;
test('all six classes, thirty skills and every defined item have English and Spanish names',()=>{
 for(const lang of ['en','es']){
  for(const id of Object.keys(CLASSES)){assert.ok(className(id,lang));assert.equal(cyrillic.test(className(id,lang)),false);for(const s of getSkills(id,lang)){assert.equal(cyrillic.test(s.name+s.description),false);assert.equal(s.id,getSkills(id).find(x=>x.index===s.index).id);}}
  for(const id of Object.keys(ITEM_DEFS)){assert.ok(itemName({id},lang));assert.equal(cyrillic.test(itemName({id},lang)),false,id);}
 }
 assert.equal(itemName({id:'rustySword'}),'Ржавый меч');assert.equal(getSkills('warrior')[0].name,'Мощный удар');
});
test('every static UI label used by the three panels is translated',()=>{
 for(const file of ['CharacterPanel','InventoryPanel','SkillsPanel']){
  const source=readFileSync(new URL('../js/ui/'+file+'.js',import.meta.url),'utf8');
  for(const match of source.matchAll(/this\.t\('([^']+)'\)/g))for(const lang of ['en','es']){assert.ok(UI_TRANSLATIONS[match[1]],file+': '+match[1]);assert.equal(cyrillic.test(uiText(match[1],lang)),false);}
 }
});
class Node{
 constructor(tag='div'){this.tag=tag;this.children=[];this.style={};this.attrs={};this.dataset={};this.parentNode=null;this.hidden=false;this.isConnected=true;this._text='';}
 set textContent(t){this._text=String(t);this.children=[];}get textContent(){return this._text+this.children.map(c=>c.textContent??String(c)).join(' ');}
 append(...nodes){for(const n of nodes){if(n&&typeof n==='object'){n.remove?.();n.parentNode=this;}this.children.push(n);}}prepend(...nodes){for(const n of [...nodes].reverse()){n.remove?.();n.parentNode=this;this.children.unshift(n);}}replaceChildren(...nodes){this._text='';for(const child of this.children)if(child&&typeof child==='object')child.parentNode=null;this.children=[];this.append(...nodes);}
 get childNodes(){return this.children;}get firstChild(){return this.children[0]||null;}remove(){if(this.parentNode){this.parentNode.children=this.parentNode.children.filter(n=>n!==this);this.parentNode=null;}}
 addEventListener(){}removeEventListener(){}setAttribute(k,v){this.attrs[k]=v;}querySelectorAll(selector){const classes=selector.split(',').map(s=>s.trim().slice(1)),result=[];const visit=n=>{for(const c of n.children||[]){if(classes.some(k=>(c.className||'').split(' ').includes(k)))result.push(c);visit(c);}};visit(this);return result;}querySelector(selector){return this.querySelectorAll(selector)[0]||null;}getBoundingClientRect(){return {left:0,right:40,top:0,height:40};}
}
test('English and Spanish panels render translated text and keep stat/skill actions functional',()=>{
 const previous={document:globalThis.document,window:globalThis.window,localStorage:globalThis.localStorage};
 try{
  for(const lang of ['en','es']){
   const roots=new Map();globalThis.document={getElementById:id=>{if(!roots.has(id))roots.set(id,new Node());return roots.get(id);},createElement:tag=>new Node(tag),addEventListener(){},removeEventListener(){}};
   globalThis.window={innerWidth:844,innerHeight:390,addEventListener(){},removeEventListener(){}};globalThis.localStorage={getItem:()=>lang};
   const scene={language:lang,hero:createCharacter({classId:'warrior',name:'Tester',level:5,skillPoints:2,attributePoints:3,inventory:[{id:'rustySword',rarity:'common'}]}),save(){},refreshHud(){},refreshSkillSlots(){}};
   const cp=new CharacterPanel(scene);cp.show();assert.equal(cyrillic.test(cp.root.textContent),false);const row=cp.root.children.find(x=>x.className==='attribute-grid').children[0];row.children[1].onclick();assert.equal(scene.hero.stats.strength,6);
   const ip=new InventoryPanel(scene);ip.show();assert.equal(cyrillic.test(ip.root.textContent),false);ip.changePage('bag');assert.ok(ip.root.textContent.includes(lang==='en'?'Backpack':'Mochila'));ip.select('bag',0,new Node('button'));assert.equal(cyrillic.test(ip.root.textContent),false);
   const sp=new SkillsPanel(scene);sp.show();sp.selectSkill('warrior_0');assert.equal(cyrillic.test(sp.root.textContent),false);const learn=sp.root.querySelector('.skill-learn');assert.ok(sp.root.querySelector('.skill-detail-body'));assert.ok(sp.root.querySelector('.skill-popup-close'));assert.equal(sp.root.querySelector('.skill-detail').querySelector('.skill-learn'),null,'point controls remain on the tree');learn.onclick();assert.equal(scene.hero.learnedSkills.warrior_0||0,0,'draft does not mutate saved skills');sp.root.querySelector('.skill-save').onclick();assert.equal(scene.hero.learnedSkills.warrior_0,1);assert.equal(cyrillic.test(sp.root.textContent),false);
   cp.destroy();ip.destroy();sp.destroy();
  }
 }finally{Object.assign(globalThis,previous);}
});

test('all authored item, quest, NPC and hunting UI strings have usable triplets',async()=>{
 const {QUESTS,QUEST_TEXT,questTitle,questDescription}=await import('../js/quests/quests.js');
 const {NPCS}=await import('../js/npc/npcData.js'),{npcDisplayName}=await import('../js/npc/npcNames.js');
 const {NPC_UI_TEXT}=await import('../js/ui/npcText.js');
 const {targetText}=await import('../js/i18n/targetText.js');
 const languages=['ru','en','es'],bad=/[\uFFFD\u0000-\u0008]|Ð[\x80-\xBF]|Ã[\x80-\xBF]/;
 const verify=(language,value,label)=>{
  assert.ok(typeof value==='string'&&value.trim()&&!bad.test(value),label+' '+language);
  if(language!=='ru')assert.equal(cyrillic.test(value),false,label+' '+language);
 };
 const triplet=(label,get)=>{for(const lang of languages)verify(lang,get(lang),label);};
 for(const [id,definition] of Object.entries(ITEM_DEFS)){
  triplet('item '+id,lang=>itemName({id},lang));
  if(definition.names)triplet('authored item '+id,lang=>definition.names[lang]);
 }
 for(const q of QUESTS){
  for(const key of ['title','description'])triplet(q.id+' authored '+key,lang=>q[key]?.[lang]);
  triplet(q.id+' displayed title',lang=>questTitle(q,lang));
  triplet(q.id+' displayed description',lang=>questDescription(q,lang));
 }
 for(const npc of NPCS){
  triplet(npc.id+' name',lang=>npc.names?.[lang]);
  triplet(npc.id+' displayed name',lang=>npcDisplayName(npc,lang));
  for(const key of ['roleNames','dialogue'])if(npc[key])triplet(npc.id+' '+key,lang=>npc[key][lang]);
 }
 for(const table of [NPC_UI_TEXT,QUEST_TEXT])for(const key of Object.keys(table.ru))triplet(key,lang=>table[lang][key]);
 for(const [ru,[en,es]] of Object.entries(UI_TRANSLATIONS))triplet(ru,lang=>({ru,en,es})[lang]);
 const expected={ru:['Ур.','Не удалось сохранить персонажа'],en:['Lv','Could not save character'],es:['Nv.','No se pudo guardar el personaje']};
 for(const lang of languages)assert.deepEqual([targetText('level',lang),uiText('Не удалось сохранить персонажа',lang)],expected[lang]);
});

test('Spanish generated equipment adjective agrees with the slot noun',()=>{
 for(const [id,title] of Object.entries({
  boots_7:'Botas antiguas',boots_8:'Botas eternas',
  gloves_7:'Guantes antiguos',gloves_8:'Guantes eternos',
  pants_7:'Pantalones antiguos',pants_8:'Pantalones eternos',
  chest_7:'Peto antiguo',ring_8:'Anillo eterno',boots_0:'Botas del viajero'
 }))assert.equal(itemName({id},'es'),title);
});

test('legacy descriptions show real localized targets without exposing IDs or mutating quests',async()=>{
 const {QUESTS,questDefinition,questDescription}=await import('../js/quests/quests.js');
 const {monsterKind}=await import('../js/monsters/monsters.js');
 const {TOWNS}=await import('../js/world/towns.js');
 const contract=questDefinition('forest_contract_3'),before=structuredClone(contract);
 const words={ru:['вернись к персонажу «Орен»','Победи 6','Лесная деревня'],en:['return to Oren','Defeat 6','Forest village'],es:['vuelve con Oren','Derrota a 6','Aldea del bosque']};
 const kind=monsterKind({type:contract.target,speciesId:contract.targetSpeciesId,level:contract.level});
 for(const lang of Object.keys(words)){
  const contractText=questDescription(contract,lang);
  assert.ok(contractText.includes(kind.names[lang]));
  assert.ok(contractText.includes(words[lang][0]));
  assert.ok(contractText.includes(words[lang][1]));
  assert.equal(TOWNS.forestVillage.names[lang],words[lang][2]);
  assert.ok(questDescription(questDefinition('forest_survey_1'),lang).includes(words[lang][2]));
  for(const q of QUESTS)assert.doesNotMatch(questDescription(q,lang),/\b(?:(?:forest|north|ancient)-(?:starter-wolves|spot-\d+|north|ancient)|forestVillage|elderSanctum)\b/,q.id+' '+lang);
 }
 assert.deepEqual(contract,before);
 assert.match(questDescription(questDefinition('forest_dispatch_1'),'ru'),/персонажу «Борин»/);
 assert.match(questDescription(questDefinition('forest_bounty_1'),'ru'),/противника «Матка ежевики»/);
});

test('corrected material labels keep their meaning and leave IDs unchanged',()=>{
 assert.equal(itemName({id:'aur203Ancient061Material'},'ru'),'Маховое перо из коры');
 assert.equal(itemName({id:'aur203Ancient061Material'},'en'),'Bark flight feather');
 assert.equal(itemName({id:'sandstoneTrilobiteShell'},'es'),'Caparazón de trilobite de arenisca');
});
