const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 const browser=await chromium.launch(launchOptions);
 try{
  const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(process.env.AURALIS_URL||host.url);
  await page.locator('[data-menu-action=new]').tap();
  await page.locator('input').fill('CapitalArtQA');
  await page.locator('.menu-content>button.primary').tap();
  await page.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.world,undefined,{timeout:90000});
  for(const [region,language] of [['forest','ru'],['north','en'],['ancient','es'],['desert','ru']]){
   const used=await page.evaluate(async({region,language})=>{
    const {CAPITAL_SPRITE_REGIONS}=await import('/js/assets/capitalSpriteArt.js');
    if(!CAPITAL_SPRITE_REGIONS[region])return null;
    const {getRegionContent}=await import('/js/world/regionContent.js');
    const s=Auralis.game.scene.getScene('world'),c=getRegionContent(region),at=c.capital;
    s.setLanguage(language);s.world.load({region,x:at.x,y:at.y});
    const props=[...s.world.chunkWorld.chunks.values()].flatMap(ch=>ch.occluders),count={},paint=[];
    for(const {id,kind} of c.capitalProps.map(r=>r.decoration)){
     const p=props.find(q=>q.decoration.id===id);if(!p)continue;
     const v=p.image.getData('capitalSprite');
     if(v)count[v]=(count[v]||0)+1;
     else paint.push(id);
    }
    const obj=props.find(q=>q.image.getData('capitalSprite')==='castle');
    const {propCoversHero}=await import('/js/world/propVisibility.js');
    return {count,paint,x:at.x,y:at.y,clear:s.world.isWalkable(at.x,at.y,18),
     depth:obj?.image.depth===obj?.depth,
     coverage:!!obj&&propCoversHero(obj,{x:obj.bounds.x+obj.bounds.width*.5,y:obj.bounds.y+obj.bounds.height*.74},obj.depth-1)};
   },{region,language});
   if(!used)continue;
   assert.deepEqual(used.paint,[]);assert.equal(used.count.castle,1);assert.ok(used.count['house-a']>=2&&used.count['house-b']>=2&&used.count.fence>=5,region+JSON.stringify(used));
   assert.ok(used.clear&&used.depth&&used.coverage,region+JSON.stringify(used));
   await page.waitForTimeout(420);
   if(process.env.AURALIS_CAPITAL_SHOTS)await page.screenshot({path:path.join(process.env.AURALIS_CAPITAL_SHOTS,region+'.png')});
   console.log('PASS',region,language,used.count);
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close();await host?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
