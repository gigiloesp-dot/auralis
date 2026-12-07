const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');
(async()=>{
 const server=await startServer();
 const browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390}}),errors=[];
  p.on('pageerror',err=>errors.push(err.message));
  const ready=()=>p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.exitPortal&&document.querySelector('#world-loading')?.hidden);
  await p.goto(server.url);await p.locator('[data-menu-action=new]').tap();
  await p.locator('input').fill('ExitPortalQA');await p.locator('.menu-content>button.primary').tap();await ready();
  function start(id,region='forest'){
   return p.evaluate(async ({id,region})=>{
    const s=Auralis.game.scene.getScene('world'),{dungeonDefinition}=await import('/js/dungeons/dungeonData.js'),{catacombDefinition}=await import('/js/dungeons/catacombSystem.js');
    const d=catacombDefinition(id)||dungeonDefinition(id);s.hero.level=56;s.hero.hp=s.hero.maxHp=100000;s.world.load({region,x:d.x,y:d.y});
    const entered=s.enterDungeon(id,'easy');if(!entered?.ok)throw Error('Could not enter '+id+' '+JSON.stringify(entered));
   },{id,region});
  }
  async function near(type,offset=14){
   await p.evaluate(({type,offset})=>{
    const s=Auralis.game.scene.getScene('world');
    const at=type==='after-boss'?s.exitPortal.state:s.regionContent.exit;
    if(!at)throw Error('No registered exit: '+type);
    const h=s.hero;Object.assign(h,{x:at.x+offset,y:at.y});
    const center=s.project(h.x,h.y);s.body.setPosition(center.x,center.y);s.cameras.main.centerOn(center.x,center.y);
    s.world.chunkWorld.update(h,undefined,true);
   },{type,offset});
   await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  }
  function probe(type){
   return p.evaluate(type=>{
    const s=Auralis.game.scene.getScene('world'),c=s.cameras.main;
    const owner=type==='after-boss'?s.exitPortal.root:[...s.world.chunkWorld.chunks.values()].flatMap(chunk=>chunk.objects).find(o=>o.getData?.('dungeonReturnPortal'));
    const art=owner?.list.find(o=>o.getData?.('dungeonExitArt')==='B');
    if(!art||art.getData('exitPhase')!==type)throw Error('Missing upright B for '+type);
    const ring=art.list[1],rotators=ring.list.filter(x=>x.getData?.('exitRotator'));
    if(rotators.length!==2||ring.y!==-43||ring.scaleY!==1)throw Error('Unexpected shape/layers');
    const pos=c.matrix.transformPoint(owner.x-c.scrollX,owner.y-c.scrollY+ring.y),rect=s.game.canvas.getBoundingClientRect();
    return {angles:rotators.map(o=>o.angle),x:rect.x+pos.x*rect.width/c.width,y:rect.y+pos.y*rect.height/c.height};
   },type);
  }
  async function tap(type){
   const q=await probe(type);await p.touchscreen.tap(q.x,q.y);
  }
  async function completes(){
   await p.evaluate(()=>{
    const s=Auralis.game.scene.getScene('world');
    for(const boss of s.regionContent.bosses){
     Object.assign(s.hero,{x:boss.x-48,y:boss.y});
     const at=s.project(s.hero.x,s.hero.y);s.cameras.main.centerOn(at.x,at.y);
     s.world.chunkWorld.update(s.hero,undefined,true);s.monsters.stream.update();
     const m=s.monsters.monsters.find(o=>o.id===boss.id);if(!m?.alive)throw Error('Missing boss '+boss.id);
     s.monsters.hit(m,20000000,s.playNow);
    }
    s.exitPortal.update();
   });
  }
  await start('dungeon1');await near('return');
  assert.equal(await p.evaluate(()=>!!Auralis.game.scene.getScene('world').exitPortal.root),false);
  const a=await probe('return');await p.waitForTimeout(300);
  const b=await probe('return');assert.ok(a.angles.every((angle,i)=>Math.abs(angle-b.angles[i])>1));
  if(process.env.PORTAL_SCREENSHOT)await p.screenshot({path:process.env.PORTAL_SCREENSHOT,type:'jpeg',quality:90});
  await near('return',170);await tap('return');assert.equal(await p.evaluate(()=>Auralis.game.scene.getScene('world').hero.region),'dungeon:dungeon1:easy');
  await near('return');await tap('return');await p.waitForFunction(()=>Auralis.game.scene.getScene('world').hero.region==='forest');await ready();
  await start('dungeon1');await completes();await near('after-boss');
  const g=await p.evaluate(()=>Auralis.game.scene.getScene('world').hero.gold);
  await tap('after-boss');await p.waitForFunction(()=>Auralis.game.scene.getScene('world').hero.region==='forest');await ready();
  assert.equal(await p.evaluate(()=>Auralis.game.scene.getScene('world').hero.gold),g);
  await p.emulateMedia({reducedMotion:'reduce'});
  await start('catacomb-shadow','ancient');await near('return');
  const still=await probe('return');await p.waitForTimeout(350);
  assert.deepEqual((await probe('return')).angles,still.angles);
  await tap('return');await p.waitForFunction(()=>Auralis.game.scene.getScene('world').hero.region==='ancient');await ready();
  await start('catacomb-shadow','ancient');
  await p.evaluate(()=>{
   const s=Auralis.game.scene.getScene('world');
   for(let floor=1;floor<5;floor++){
    const up=s.regionContent.floorLinks.find(o=>o.direction==='up');Object.assign(s.hero,{x:up.x,y:up.y});
    const status=s.world.useCatacombAction('up');if(!status.ok)throw Error('Blocked floor '+floor);
   }
  });
  assert.equal(await p.evaluate(()=>!!Auralis.game.scene.getScene('world').exitPortal.root),false);
  await completes();await near('after-boss');await tap('after-boss');
  await p.waitForFunction(()=>Auralis.game.scene.getScene('world').hero.region==='ancient');await ready();
  assert.deepEqual(errors,[]);
  console.log('PASS mobile world touch before and after boss, normal dungeon and catacombs; rotating B and reduced movement');
 }finally{await browser.close();await server.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
