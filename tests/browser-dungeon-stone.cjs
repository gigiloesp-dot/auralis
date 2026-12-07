const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');
(async()=>{
 const server=await startServer();
 const browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390}}),errors=[];
  p.on('pageerror',err=>errors.push(err.message));
  await p.goto(server.url);await p.locator('[data-menu-action=new]').tap();
  await p.locator('input').fill('StoneQA');await p.locator('.menu-content>button.primary').tap();
  await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.npcPanel&&document.querySelector('#world-loading')?.hidden,undefined,{timeout:55000});
  for(const name of ['dungeon1','dungeon14','catacomb-troy','catacomb-shadow','catacomb-beast','viper-keep','gala-sanctum']){
   const observed=await p.evaluate(async name=>{
    const {createDungeonContent}=await import('/js/dungeons/dungeonData.js'),{createCatacombContent}=await import('/js/dungeons/catacombData.js');
    const {dungeonReliefPlan,dungeonHeight}=await import('/js/dungeons/dungeonRelief.js');
    const s=Auralis.game.scene.getScene('world'),c=name.startsWith('catacomb')?createCatacombContent(name,3):createDungeonContent(name,'easy'),h=s.hero;
    const plan=dungeonReliefPlan(c),preferred={
     dungeon1:'slope',dungeon14:'slope','catacomb-troy':'bridge','catacomb-shadow':'slope','catacomb-beast':'stairs'
    }[name],stair=plan.find(p=>p.mode===preferred)||plan[0],foot={x:stair.cx-stair.ux*stair.half,y:stair.cy-stair.uy*stair.half};
    h.hp=h.maxHp=10000;
    h.dungeonSession={dungeonId:c.dungeonId,difficulty:c.difficulty,farmCatacomb:c.farmCatacomb,floor:c.floor};
    s.world.load({region:c.id,...foot},c);
    const dir={x:(stair.ux-stair.uy)*Math.SQRT1_2,y:(stair.ux+stair.uy)*Math.SQRT1_2/2};
    for(let i=0;i<Math.round(stair.half/4);i++)s.world.move(dir,100,.04);
    const raised=dungeonHeight(c,h.x,h.y),px=s.project(h.x,h.y);s.cameras.main.centerOn(px.x,px.y);
    s.world.chunkWorld.update(h,undefined,true);
    const objs=[...s.world.chunkWorld.chunks.values()].flatMap(x=>x.objects);
    const property={bridge:'dungeonBridges',slope:'dungeonSlopes',stairs:'dungeonStairs'}[stair.mode];
    return {raised,mode:stair.mode,wall:objs.some(x=>x.getData?.('dungeonStone')>0),course:objs.some(x=>x.getData?.(property)>0),
     water:objs.some(x=>x.getData?.('dungeonWaterCrossing')),rock:objs.find(x=>x.getData?.('dungeonRockProfile'))?.getData('dungeonRockProfile')};
   },name);
   assert.ok(observed.raised>12&&observed.wall&&observed.course,name+JSON.stringify(observed));
   if(observed.mode==='bridge')assert.ok(observed.water,name);
   if(process.env.DUNGEON_SCREENSHOTS){
    await p.waitForTimeout(500);
    await p.screenshot({path:process.env.DUNGEON_SCREENSHOTS+'/'+name+'.jpg',type:'jpeg',quality:90});
   }
   console.log('PASS mobile stone geometry and actual hero ascent',name,observed.rock,observed.mode,Math.round(observed.raised));
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close();await server.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
