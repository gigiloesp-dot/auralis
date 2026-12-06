// Scene positions/level are fixtures. Dungeon choice and ordinary exit are actual taps.
const {chromium,devices}=require('playwright');
const assert=require('node:assert/strict');
const {startServer,launchOptions}=require('./browserHarness.cjs');
const labels=['ru','en','es'],modes=['easy','medium','hard'];
const scenarios=[['dungeon14','task10-monster-scorpion',0],['dungeon15','task10-monster-cactus',1],['dungeon14','task10-monster-scorpion',2]];

(async()=>{
 const host=await startServer();let browser;
 try{
  browser=await chromium.launch(launchOptions);
  const page=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(host.url);
  await page.locator('[data-menu-action=new]').tap();
  await page.locator('input').fill('DungeonArtQA');
  await page.locator('.menu-content>button.primary').tap();
  await page.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.world);
  const actors=(id,key)=>page.waitForFunction(({id,key})=>{
   const s=Auralis.game.scene.getScene('world'),m=s.monsters.monsters.find(m=>m.id===id);
   return m?.paintedActive&&m.painted.sprite.texture.key===key;
  },{id,key});
  for(const [dungeon,key,mode] of scenarios){
   const language=labels[mode];
   const outdoor=await page.evaluate(async({key,language})=>{
    const {getRegionContent}=await import('/js/world/regionContent.js');
    const {monsterArt}=await import('/js/assets/monsterArt.js');
    const {monsterKind}=await import('/js/monsters/monsters.js');
    const s=Auralis.game.scene.getScene('world');
    const spawn=getRegionContent('desert').camps.flatMap(c=>c.spawns).find(d=>monsterArt(d.type,monsterKind(d),d)?.key===key);
    s.hero.level=56;s.hero.hp=s.hero.maxHp=1000000;s.setLanguage(language);
    s.world.load({region:'desert',x:spawn.x,y:spawn.y});
    return spawn.id;
   },{key,language});
   await actors(outdoor,key);
   const asset=await page.evaluate(async({dungeon,outdoor})=>{
    const {DUNGEONS}=await import('/js/dungeons/dungeonSystem.js');
    const s=Auralis.game.scene.getScene('world'),d=DUNGEONS.find(d=>d.id===dungeon);
    const m=s.monsters.monsters.find(m=>m.id===outdoor),entry=m.painted.entry;
    s.world.load({region:d.region,x:d.x,y:d.y});s.dungeonPanel.update();
    return {image:entry.url,atlas:entry.atlasURL,title:d.names[s.language]};
   },{dungeon,outdoor});
   await page.locator('.dungeon-interact').tap();
   assert.equal(await page.locator('.dungeon-panel h2').textContent(),asset.title);
   await page.locator('.dungeon-difficulties button').nth(mode).tap();
   const spawn=await page.evaluate(async({key,mode})=>{
    const {monsterArt}=await import('/js/assets/monsterArt.js');
    const {monsterKind}=await import('/js/monsters/monsters.js');
    const s=Auralis.game.scene.getScene('world'),c=s.regionContent;
    if(c.difficulty!==mode)throw Error('Incorrect dungeon difficulty');
    const m=c.camps.flatMap(c=>c.spawns).find(d=>monsterArt(d.type,monsterKind(d),d)?.key===key);
    const boss=c.bosses[0],bossKey=monsterArt(boss.type,monsterKind(boss),boss).key;
    s.world.load({region:c.id,x:m.x,y:m.y},c);
    return {id:m.id,boss,bossKey};
   },{key,mode:modes[mode]});
   await actors(spawn.id,key);
   const minion=await page.evaluate(({id,language})=>{
    const s=Auralis.game.scene.getScene('world'),m=s.monsters.monsters.find(m=>m.id===id),entry=m.painted.entry;
    s.monsters.select(m,s.playNow);return {image:entry.url,atlas:entry.atlasURL,label:m.nameLabel?.text??document.getElementById('target-name').textContent,expected:m.kind.names[language]+(m.kind.boss?' · '+m.kind.level:''),boss:!!m.kind.boss,refs:s.actorTextures.entries.get(entry.key).refs};
   },{id:spawn.id,language});
   assert.deepEqual([minion.image,minion.atlas],[asset.image,asset.atlas]);
   assert.equal(minion.label,minion.expected);
   assert.equal(minion.boss,false);
   assert.ok(minion.refs>=2,'nearby instances share one atlas');
   await page.evaluate(boss=>{
    const s=Auralis.game.scene.getScene('world'),c=s.regionContent;
    s.world.load({region:c.id,x:boss.x,y:boss.y},c);
   },spawn.boss);
   assert.notEqual(spawn.bossKey,key);
   await actors(spawn.boss.id,spawn.bossKey);
   await page.evaluate(()=>{
    const s=Auralis.game.scene.getScene('world'),c=s.regionContent;
    s.world.load({region:c.id,x:c.exit.x,y:c.exit.y},c);s.dungeonPanel.update();
   });
   await page.locator('.dungeon-interact').tap();
   await page.waitForFunction(({key,bossKey})=>{
    const s=Auralis.game.scene.getScene('world');
    return s.hero.region==='desert'&&!s.hero.dungeonSession&&!s.textures.exists(key)&&!s.textures.exists(bossKey)&&!s.actorTextures.entries.has(key)&&!s.actorTextures.entries.has(bossKey);
   },{key,bossKey:spawn.bossKey});
   console.log('PASS',dungeon,modes[mode],language,'shared atlas, translated minion, own boss, atlas/lease release');
  }
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();await host.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
