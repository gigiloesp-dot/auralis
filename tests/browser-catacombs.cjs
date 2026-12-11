const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions,startServer}=require('./browserHarness.cjs');
(async()=>{
 const external=process.env.AURALIS_URL,host=external?null:await startServer();
 let browser;
 try{
  browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(external||host.url);
  await p.locator('[data-menu-action=new]').tap();
  await p.locator('input').fill('CatacombQA');
  await p.locator('.menu-content>button.primary').tap();
  const ready=(predicate,arg)=>p.waitForFunction(predicate,arg,{timeout:55000});
  await ready(()=>window.Auralis?.game.scene.getScene('world')?.regionContent?.id==='forest'&&document.querySelector('#world-loading')?.hidden);
  const loaded=(id,floor)=>ready(({id,floor})=>{
   const s=Auralis.game.scene.getScene('world');
   return s?.regionContent?.id===id&&s.regionContent.floor===floor&&document.querySelector('#world-loading')?.hidden;
  },{id,floor});
  const go=async direction=>{
   await p.evaluate(direction=>{
    const s=Auralis.game.scene.getScene('world'),c=s.regionContent,target=c.floorLinks.find(a=>a.direction===direction)||(direction==='quick'?c.quickExit:c.exit);
    Object.assign(s.hero,{x:target.x,y:target.y});
    const p=s.project(target.x,target.y);
    s.cameras.main.centerOn(p.x,p.y);
    s.world.chunkWorld.update(s.hero,undefined,true);
    if(direction==='up'||direction==='down'){
     const marker=[...s.world.chunkWorld.chunks.values()].flatMap(chunk=>chunk.objects).find(o=>o.getData?.('catacombPortal')===target.id);
     const art=marker?.list[0],violet=art?.list.some(a=>a.texture?.key==='portal-stone-violet');
     if(!violet||Math.abs(art.scaleX-2/3)>1e-8)throw Error('Incorrect scaled portal for '+target.id);
    }
   },direction);
   await p.locator('[data-catacomb-action='+direction+']').tap();
  };
  for(const [id,region] of [['catacomb-troy','north'],['catacomb-shadow','ancient'],['catacomb-beast','desert']]){
   const prefix='catacomb:'+id+':';
   await p.evaluate(async id=>{
    const s=Auralis.game.scene.getScene('world'),{catacombDefinition}=await import('/js/dungeons/catacombSystem.js'),d=catacombDefinition(id);
    s.hero.level=56;s.world.load({region:d.region,x:d.x,y:d.y});
   },id);
   await loaded(region,undefined);
   const portal=await p.evaluate(id=>{
    const s=Auralis.game.scene.getScene('world'),marker=s.regionContent.catacombEntrances.find(a=>a.id===id);
    const entries=[...s.world.chunkWorld.chunks.values()].flatMap(c=>c.objects).filter(o=>o.getData?.('catacombPortal')===id);
    const at=s.project(marker.x,marker.y),entry=entries[0],art=entry?.list[0];
    return {count:entries.length,anchor:entry?.x===at.x&&entry?.y===at.y,texture:art?.list.find(child=>child.texture)?.texture.key};
   },id);assert.deepEqual(portal,{count:1,anchor:true,texture:'portal-stone-violet'});
   await p.locator('#minimap').tap();
   const road=p.locator('.world-map [data-map-id="'+id+'-approach"]');
   assert.equal(await road.count(),1);
   const endpoint=(await road.getAttribute('points')).trim().split(' ').at(-1).split(',').map(Number);
   assert.deepEqual(endpoint,await p.evaluate(id=>{
    const d=Auralis.game.scene.getScene('world').regionContent.catacombEntrances.find(p=>p.id===id);return [d.x,d.y];
   },id));
   await p.locator('[data-catacomb-pin='+id+']').tap();
   assert.match(await p.locator('.world-map .map-dungeon-info').innerText(),/Катакомбы/);
   await p.locator('.world-map header button').tap();
   await p.locator('.dungeon-interact').tap();
   await p.locator('[data-catacomb-enter='+id+']').tap();
   await loaded(prefix+'1',1);
   await p.locator('#minimap').tap();
   await p.locator('[data-catacomb-floor-pin=up]').tap();
   assert.match(await p.locator('.world-map .map-dungeon-info').innerText(),/этаж 2/);
   await p.locator('.world-map header button').tap();
   for(let f=2;f<=5;f++){
    await go('up');await loaded(prefix+f,f);
   }
   assert.equal(await p.locator('[data-catacomb-action=quick]').count(),0);
   await p.evaluate(()=>{
    const s=Auralis.game.scene.getScene('world'),d=s.regionContent.bosses[0];Object.assign(s.hero,{x:d.x,y:d.y+92});const point=s.project(s.hero.x,s.hero.y);s.cameras.main.centerOn(point.x,point.y);s.monsters.stream.update();
    const boss=s.monsters.monsters.find(m=>m.id===d.id);if(!boss||!boss.alive)throw Error('Missing final boss');
    s.monsters.hit(boss,boss.hp*5,s.playNow,true,false);
    if(!s.hero.dungeonSession.quickExit)throw Error('Boss did not unlock the exit');
   });
   await p.reload();
   await p.locator('[data-menu-action=continue]').tap();
   await p.locator('.slot-row').filter({hasText:'CatacombQA'}).locator('button.primary').tap();
   await loaded(prefix+'5',5);
   const saved=await p.evaluate(()=>{
    const s=Auralis.game.scene.getScene('world'),b=s.regionContent.bosses[0],entry=s.hero.worldState.monsters[s.regionContent.id+':'+b.id];
    return {quick:s.hero.dungeonSession.quickExit,delta:entry?.deadUntil-entry?.killedAt};
   });
   assert.deepEqual(saved,{quick:true,delta:600000});
   await go('down');await loaded(prefix+'4',4);
   await go('up');await loaded(prefix+'5',5);
   await go('quick');await loaded(region,undefined);
   await ready(id=>{
    const s=Auralis.game.scene.getScene('world'),d=s.regionContent.catacombEntrances.find(p=>p.id===id);
    return Math.hypot(s.hero.x-d.returnX,s.hero.y-d.returnY)<1;
   },id);
   console.log(id+' actual touch: 5 floors, boss cooldown after reload, reverse and quick exit');
  }
  assert.deepEqual(errors,[]);
  await p.close();
 }finally{await browser?.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
