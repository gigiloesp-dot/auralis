const {startServer,launchOptions}=require('./browserHarness.cjs'),{chromium,devices}=require('playwright'),assert=require('node:assert/strict');
(async()=>{let b;const s=await startServer();try{
 b=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const p=await b.newPage({...devices['Pixel 7'],viewport:{width:844,height:390}}),err=[];
 p.on('pageerror',e=>err.push(String(e)));
 await p.goto(s.url);await p.locator('[data-menu-action=new]').tap();await p.locator('input').fill('MinimapLiveQA');await p.locator('.menu-content>button.primary').tap();
 await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.world?.chunkWorld&&document.querySelector('#world-loading')?.hidden,undefined,{timeout:55000});
 const report={};
 for(const [region,x,y] of [['forest',8780,12800],['north',14580,17000],['ancient',7870,13300],['desert',1780,9700]]){
  await p.evaluate(([region,x,y])=>{const s=Auralis.game.scene.getScene('world');s.world.load({region,x,y});s.minimap.update();},[region,x,y]);
  await p.waitForFunction(()=>document.querySelector('#minimap').dataset.terrain==='raster',undefined,{timeout:15000});
  if(region==='forest'&&process.env.MINIMAP_SHOT)await p.locator('#minimap').screenshot({path:process.env.MINIMAP_SHOT});
  report[region]=await p.evaluate(async()=>{
   const s=Auralis.game.scene.getScene('world'),m=s.minimap,k=m.terrain.rebuilds;
   const sourceX=s.hero.x;for(let i=1;i<=5;i++){s.hero.x=sourceX+i*7;m.update();}
   const short=m.terrain.rebuilds-k; s.hero.x=sourceX+650;m.update();const far=m.terrain.rebuilds-k;
   s.hero.x=sourceX;m.update();
   const {paintMinimapRoadNetwork}=await import('/js/ui/MinimapTerrain.js');
   const c=document.createElement('canvas').getContext('2d',{willReadFrequently:true});c.canvas.width=c.canvas.height=100;
   const main={a:{x:8,y:25},b:{x:90,y:25},width:7},branch={a:{x:45,y:25},b:{x:80,y:64},width:2.4};
   paintMinimapRoadNetwork(c,[main,branch]);const a=c.getImageData(0,0,100,100).data;
   c.clearRect(0,0,100,100);paintMinimapRoadNetwork(c,[main,branch,main,branch]);const d=c.getImageData(0,0,100,100).data;
   return {terrain:m.canvas.dataset.terrain,short,far,diff:a.reduce((n,x,i)=>n+(x!==d[i]),0)};
  });
  assert.equal(report[region].short,0);assert.equal(report[region].far,1);assert.equal(report[region].diff,0);
 }
 await p.locator('#minimap').tap();await p.getByRole('dialog',{name:/Карта региона/}).waitFor();assert.deepEqual(err,[]);
 console.log(report);
}finally{await b?.close();await s.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
