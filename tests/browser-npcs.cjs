const {startServer,launchOptions}=require('./browserHarness.cjs');
const {chromium}=require('playwright');const assert=require('node:assert/strict');
(async()=>{const hosting=await startServer();let b;try{b=await chromium.launch(launchOptions);const p=await b.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.message)});await p.goto(hosting.url);await p.getByRole('button',{name:'Продолжить',exact:true}).click();await p.getByRole('button',{name:'Создать персонажа',exact:true}).first().click();await p.locator('input').fill('NpcAudit');await p.getByRole('button',{name:'Начать приключение',exact:true}).click();await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.world);
await p.evaluate(async()=>{const {createCharacter}=await import('/js/characters/Character.js');const s=Auralis.game.scene.getScene('world');Object.assign(s.hero,createCharacter({...s.hero,level:42,gold:1000000000,stats:{strength:100,endurance:1000,agility:100,luck:5,intelligence:100}}));});
const npcs=await p.evaluate(async()=>{const {LEGACY_NPCS}=await import('/js/npc/npcData.js');return LEGACY_NPCS});
for(const npc of npcs){await p.evaluate(npc=>{const s=Auralis.game.scene.getScene('world');s.closePanels();s.world.load({region:npc.region,x:npc.x,y:npc.y});s.hero.hp=s.hero.maxHp;},npc);await p.locator('.npc-interact').click();if(await p.evaluate(()=>Auralis.game.scene.getScene('world').npcPanel.npc.id)!==npc.id)await p.locator('.npc-selector select').selectOption(npc.id);assert.equal(await p.evaluate(()=>Auralis.game.scene.getScene('world').npcPanel.npc.id),npc.id);
if(npc.roles.includes('storage')){await p.getByRole('button',{name:'Открыть хранилище',exact:true}).click();assert.equal(await p.locator('.storage-panel').isVisible(),true);await p.locator('.storage-panel header button').click();}
else if(npc.roles.some(r=>['merchant','specialMerchant'].includes(r))){
 const stock=p.locator('[data-npc-tab=shop]');
 if(npc.roles.every(r=>['merchant','specialMerchant'].includes(r))){
  assert.equal(await stock.getAttribute('aria-pressed'),'true');
  assert.equal(await p.locator('.npc-tabs button').count(),2);
 }else await stock.click();if(npc.shopCategories?.includes('weapon')){assert.ok(await p.locator('.npc-shop-row button').count()>0);await p.locator('.npc-heading button').click();continue;}const before=await p.evaluate(()=>Auralis.game.scene.getScene('world').hero.potions.hp);await p.locator('.npc-panel').getByRole('button',{name:'Купить',exact:true}).first().click();await p.locator('[data-npc-trade-confirm]').click();assert.equal(await p.evaluate(()=>Auralis.game.scene.getScene('world').hero.potions.hp),before+1);await p.locator('.npc-heading button').click();}
else if(npc.roles.includes('resident')){await p.getByRole('button',{name:'Сведения',exact:true}).click();assert.ok((await p.locator('.npc-panel').innerText()).includes('Дороги ведут'));await p.locator('.npc-heading button').click();}
else {
 // AUR-119/123: an unopened story chain must produce an empty dialog, never
 // locked cards merely to satisfy a nonempty-list expectation.
 const expected=await p.evaluate(async id=>{const {QUESTS,questProgress}=await import('/js/quests/quests.js'),h=Auralis.game.scene.getScene('world').hero;const owned=QUESTS.filter(q=>q.npcId===id||q.turnInNpcId===id);return {visible:owned.filter(q=>{const state=questProgress(h,q.id).state;return state!=='locked'&&(state!=='claimed'||q.daily)&&(q.npcId===id||['active','completed','queued'].includes(state));}).map(q=>q.id).sort(),forbidden:owned.filter(q=>{const state=questProgress(h,q.id).state;return state==='locked'||state==='claimed'&&!q.daily;}).map(q=>q.id),empty:Auralis.game.scene.getScene('world').npcPanel.t.empty};},npc.id);
 assert.deepEqual(await p.locator('.npc-quest[data-quest-id]').evaluateAll(nodes=>nodes.map(n=>n.dataset.questId).sort()),expected.visible);
 for(const id of expected.forbidden)assert.equal(await p.locator('.npc-quest[data-quest-id="'+id+'"]').count(),0,'locked or claimed one-time quest cannot be offered');
 if(!expected.visible.length)assert.ok((await p.locator('.npc-panel').innerText()).includes(expected.empty));
 await p.locator('.npc-heading button').click();
}
console.log('PASS NPC',npc.id,npc.roles.join(','));}
assert.deepEqual(errors,[]);console.log('PASS all21 regional NPC interactions without page errors');await p.screenshot({path:require('node:path').join(__dirname,'../work/browser/npc-audit.png')});
}finally{if(b)await b.close();await hosting.close();}})().catch(e=>{console.error(e);process.exitCode=1});
