const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');
const {chromium,devices}=require('playwright');
const {startServer,launchOptions,root}=require('./browserHarness.cjs');

(async()=>{
 const external=process.env.AURALIS_URL,host=external?null:await startServer();
 let browser;
 try{
  browser=await chromium.launch(launchOptions);
  const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390}}),errors=[];
  p.on('pageerror',err=>errors.push(err.message));
  await p.goto(external||host.url);
  await p.locator('[data-menu-action=new]').tap();
  await p.locator('input').fill('CaveArtQA');
  await p.locator('.menu-content>button.primary').tap();
  await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.hero?.name==='CaveArtQA');
  const dungeons=await p.evaluate(async()=>(await import('/js/dungeons/dungeonData.js')).DUNGEONS);
  assert.equal(dungeons.length,17);
  const seen=new Set(),textures=new Map(),out=path.join(root,'work/browser/dungeon-caves');
  fs.mkdirSync(out,{recursive:true});
  for(const [i,d] of dungeons.entries()){
   const first=!seen.has(d.region),lang=['ru','en','es'][i%3];
   const state=await p.evaluate(({d,lang})=>{
    const s=Auralis.game.scene.getScene('world');s.hero.level=56;s.hero.maxHp=s.hero.hp=100000;
    s.closePanels();s.setLanguage(lang);s.world.load({region:d.region,x:d.x,y:d.y});s.dungeonPanel.update();
    const chunk=s.world.chunkWorld.chunks.get(Math.floor(d.x/512)+','+Math.floor(d.y/512));
    const cave=chunk?.objects.find(obj=>obj.getData?.('dungeonEntrance')===d.id);
    if(!cave)return null;
    const {list:[art,label]}=cave,source=art.texture.getSourceImage(),sampleCanvas=document.createElement('canvas'),sw=source.width,sh=source.height;
    sampleCanvas.width=sw;sampleCanvas.height=sh;const ctx=sampleCanvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(source,0,0);
    const approved=!!art.getData('dungeonPortalSprite');
    let glow=0;
    for(let y=.30;y<.87;y+=.03)for(let x=.34;x<.68;x+=.03){
     const [r,g,b,a]=ctx.getImageData(Math.round(x*sw),Math.round(y*sh),1,1).data;
     if(a>125&&((b>155&&g>r+15&&b>r+28)||(r>204&&g>140&&r>b+25)))glow++;
    }
    const sample=(x,y)=>Array.from(ctx.getImageData(x,y,1,1).data);
    const theme=[[.425,.311],[.451,.244],[.338,.405],[.731,.552],[.412,.195]].flatMap(([x,y])=>sample(Math.round(x*sw),Math.round(y*sh)));
    const px=s.project(d.x,d.y),obstacles=s.world.chunkWorld.obstacles;
    return {key:art.texture.key,label:label.text,anchored:cave.x===px.x&&cave.y===px.y,
     entry:s.world.isWalkable(d.x,d.y),outlined:sample(0,0)[3]===0,center:sample(216,260),
     paint:Array.from(theme),interactive:!!cave.input||!!art.input,anyColliders:obstacles.some(o=>o.id===d.id),
     approved,glow,count:[...s.world.chunkWorld.chunks.values()].flatMap(c=>c.objects).filter(o=>o.getData?.('dungeonEntrance')===d.id).length};
   },{d,lang});
   assert.ok(state,d.id+' rendered in its streaming chunk');
   const approvedKeys={forest:'portal-stone-gray',north:'portal-stone-snow',desert:'portal-stone-redrock'};
   assert.equal(state.key,approvedKeys[d.region]||'auralis-dungeon-cave-'+d.region);
   assert.equal(state.label,d.names[lang]);
   assert.equal(state.anchored,true);assert.equal(state.count,1);
   assert.equal(state.entry,true);assert.equal(state.interactive,false);assert.equal(state.anyColliders,false);
   assert.equal(state.outlined,true);
   if(state.approved)assert.ok(state.glow>5,d.id+' luminous colored entrance');
   else{const [r,g,b,a]=state.center;assert.ok(b>145&&g>r+22&&b>r+38&&a===255,d.id+' luminous blue interior '+state.center);}
   textures.set(d.region,state.paint.join(','));
   if(!first)continue;
   seen.add(d.region);
   await p.waitForTimeout(450);
   await p.screenshot({path:path.join(out,d.region+'.png')});
   await p.locator('.dungeon-interact').tap();
   assert.equal(await p.locator('.dungeon-panel h2').textContent(),d.names[lang]);
   assert.equal(await p.locator('.dungeon-difficulties button:enabled').count(),3);
   await p.locator('.dungeon-difficulties button').first().tap();
   await p.waitForFunction(id=>Auralis.game.scene.getScene('world').regionContent.dungeonId===id,d.id);
   assert.equal(await p.evaluate(()=>{
    const s=Auralis.game.scene.getScene('world');
    return [...s.world.chunkWorld.chunks.values()].flatMap(c=>c.objects).filter(o=>o.getData?.('dungeonEntrance')).length;
   }),0,'dungeon exits unchanged');
   const returned=await p.evaluate(()=>{
    const s=Auralis.game.scene.getScene('world');s.leaveDungeon();
    return {region:s.hero.region,x:s.hero.x,y:s.hero.y};
   });
   assert.equal(returned.region,d.region);assert.ok(Math.hypot(returned.x-d.x,returned.y-(d.y+80))<1);
   console.log('PASS actual touch entry and normal return:',d.region,d.id,lang);
  }
  assert.equal(seen.size,4);
  assert.ok(new Set(textures.values()).size===4,'regional art differs');
  assert.deepEqual(errors,[]);
  console.log('PASS all 17 outdoor cave visuals, localized labels, original anchors and walkability; touch travel on 4 maps');
 }finally{await browser?.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
