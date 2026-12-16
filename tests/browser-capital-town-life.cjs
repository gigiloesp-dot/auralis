const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs/promises');
const {chromium}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 const browser=await chromium.launch(launchOptions);
 try{
  const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const mirror=process.env.NPC_GAIT_TEXTURE_MIRROR;
  if(mirror)await page.route('https://raw.githubusercontent.com/gigiloesp-dot/auralis/**/assets/actors/npcs/*.webp',async route=>{
   const tail=new URL(route.request().url()).pathname.split('/').slice(4).join('/');
   if(!tail.startsWith('assets/actors/npcs/')||tail.includes('..'))return route.abort();
   await route.fulfill({body:await fs.readFile(path.join(mirror,tail)),contentType:'image/webp',headers:{'Access-Control-Allow-Origin':'*'}});
  });
  await page.goto(process.env.AURALIS_URL||host.url);
  await page.locator('[data-menu-action=new]').tap();
  await page.locator('input').fill('TownLifeQA');
  await page.locator('.menu-content>button.primary').tap();
  await page.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.world,undefined,{timeout:90000});
  for(const [region,language] of [['forest','ru'],['north','en'],['ancient','es'],['desert','ru']]){
   const fixture=await page.evaluate(async({region,language})=>{
    const {getRegionContent}=await import('/js/world/regionContent.js'),{capitalTownLife}=await import('/js/world/capitalTownLife.js');
    const s=Auralis.game.scene.getScene('world'),c=getRegionContent(region),a=capitalTownLife(c);
    s.setLanguage(language);s.world.load({region,x:c.capital.x,y:c.capital.y});
    return {moving:a.moving,total:a.total,ambient:a.residents.length,chat:a.residents.filter(n=>n.facingAt).map(p=>p.id),circle:a.residents.filter(n=>a.routes.get(n.id).kind==='castle-loop').map(p=>p.id)};
   },{region,language});
   await page.waitForFunction(ids=>{
    const s=Auralis.game.scene.getScene('world'),actors=[...s.world.chunkWorld.chunks.values()].flatMap(ch=>ch.npcActors),matching=actors.filter(a=>ids.includes(a.npc.id));
    return matching.length===ids.length&&matching.every(a=>a.sprite);
   },[...fixture.chat,...fixture.circle],{timeout:25000});
   const proof=await page.evaluate(async f=>{
    const s=Auralis.game.scene.getScene('world'),chunks=[...s.world.chunkWorld.chunks.values()],read=id=>chunks.flatMap(ch=>ch.npcActors).find(a=>a.npc.id===id);
    const select=xs=>xs.map(id=>read(id)).map(a=>[a.root.x,a.root.y,a.walkTag??null,a.sprite.y]);
    const start=select([...f.circle,...f.chat]);
    await new Promise(resolve=>setTimeout(resolve,930));
    const end=select([...f.circle,...f.chat]);
    return {start,end,noInteraction:s.world.npcResidents().every(n=>!n.ambient),gate:s.world.isWalkable(s.hero.x,s.hero.y),castle:chunks.flatMap(q=>q.occluders).some(q=>q.image.getData('capitalSprite')==='castle')};
   },fixture);
   assert.ok(proof.noInteraction&&proof.gate&&proof.castle);
   assert.equal(fixture.ambient,region==='forest'?3:4);
   assert.equal(fixture.circle.length,1);
   assert.ok(proof.end.slice(0,fixture.circle.length).every((p,i)=>p[2]&&p[3]===0&&Math.hypot(p[0]-proof.start[i][0],p[1]-proof.start[i][1])>2),JSON.stringify(proof));
   assert.deepEqual(proof.start.slice(fixture.circle.length),proof.end.slice(fixture.circle.length));
   if(process.env.AURALIS_CAPITAL_SHOTS)await page.screenshot({path:path.join(process.env.AURALIS_CAPITAL_SHOTS,region+'.png')});
   console.log('PASS',region,language,fixture.moving+'/'+fixture.total,'moving; animated legs, castle and chat pair');
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close();await host?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
