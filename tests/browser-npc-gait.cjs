const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');

const cases=[['forest','elia'],['forest','bram'],['north','ysra'],['ancient','nyx'],['desert','desert-apothecary']];
(async()=>{
 const host=await startServer();
 let browser;
 try{
  browser=await chromium.launch(launchOptions);
  const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
  // Hosted builds source some pinned WebP assets from GitHub. In an offline QA
  // environment use the exact checked-out files, retaining the CORS contract.
  const mirror=process.env.NPC_GAIT_TEXTURE_MIRROR;
  if(mirror)await page.route('https://raw.githubusercontent.com/gigiloesp-dot/auralis/**',async route=>{
   const asset=new URL(route.request().url()).pathname.split('/').slice(4).join('/');
   if(!asset.startsWith('assets/')||asset.includes('..'))return route.abort();
   await route.fulfill({body:await fs.readFile(path.join(mirror,asset)),contentType:'image/webp',headers:{'Access-Control-Allow-Origin':'*'}});
  });
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto(host.url);
  await page.getByRole('button',{name:'Продолжить',exact:true}).click();
  await page.getByRole('button',{name:'Создать персонажа',exact:true}).first().click();
  await page.locator('input').fill('NpcGaitAudit');
  await page.getByRole('button',{name:'Начать приключение',exact:true}).click();
  await page.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.world);
  for(const [region,id] of cases){
   await page.evaluate(async ({region,id})=>{
    const {getRegionContent}=await import('/js/world/regionContent.js');const record=getRegionContent(region).npcs.find(n=>n.id===id);
    const s=Auralis.game.scene.getScene('world');
    s.closePanels();s.world.load({region,x:record.x,y:record.y});s.hero.hp=s.hero.maxHp;
   },{region,id});
   await page.waitForFunction(id=>{
    const s=Auralis.game.scene.getScene('world');
    return [...s.world.chunkWorld.chunks.values()].flatMap(c=>c.npcActors).find(n=>n.npc.id===id)?.walking;
   },id,{timeout:15000});
   const sample=await page.evaluate(async id=>{
    const s=Auralis.game.scene.getScene('world'), actors=[...s.world.chunkWorld.chunks.values()].flatMap(c=>c.npcActors);
    const actor=actors.find(a=>a.npc.id===id),fixed=actors.find(a=>a.sprite&&a.npc.roles.includes('teleporter'));
    const samples=[],known=new Set();
    for(let i=0;i<80&&known.size<6;i++){
     if(actor.walking&&!known.has(actor.walkTag)){
      known.add(actor.walkTag);
      const canvas=actor.walkTexture.canvas,pixels=actor.walkTexture.context.getImageData(0,canvas.height-62,canvas.width,62).data;
      let hash=0;for(let j=0;j<pixels.length;j++)hash=(hash*31+pixels[j]*(j%7))|0;
      samples.push({tag:actor.walkTag,x:actor.root.x,y:actor.root.y,key:actor.sprite.texture.key,hash,sy:actor.sprite.y,scale:actor.sprite.scaleY});
     }
     await new Promise(requestAnimationFrame);
    }
    return {samples,fixed:!fixed||(!fixed.walkTexture&&fixed.sprite.y===0&&fixed.sprite.texture.key===fixed.entry.key)};
   },id);
   assert.ok(sample.fixed,id+' fixed teleport resident keeps original frame');
   assert.ok(new Set(sample.samples.map(s=>s.hash)).size>=4,id+' visibly animated lower-leg pixels');
   assert.ok(new Set(sample.samples.map(s=>s.x+':'+s.y)).size>=4,id+' actual patrol progression');
   assert.ok(sample.samples.every(s=>s.sy===0&&s.key==='npc-walk-'+id&&[.36,.43].includes(s.scale)),id+' unraised and unscaled gait');
   console.log('PASS NPC walk',region,id,sample.samples.length,'live poses');
  }
  assert.deepEqual(errors,[]);
 }finally{if(browser)await browser.close();await host.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
