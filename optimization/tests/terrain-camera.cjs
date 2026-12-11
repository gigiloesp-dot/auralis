const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const args=['AURALIS_TERRAIN_BASE','AURALIS_TERRAIN_CANDIDATE','AURALIS_ASSET_ROOT','AURALIS_CHROMIUM'];
for(const name of args)if(!process.env[name])throw Error('Missing '+name+' for the isolated fixture');
const [base,pilot,assets,chrome]=args.map(name=>path.resolve(process.env[name]));
const {chromium}=require(process.env.AURALIS_PLAYWRIGHT_MODULE||'playwright');
const vendor='/assets/vendor/phaser-3.90.0.min.js';
const doc='<!doctype html><meta charset="utf-8"><div id="game"></div><script src="'+vendor+'"></script>';
const type=p=>p.endsWith('.html')?'text/html':p.endsWith('.js')?'text/javascript':p.endsWith('.webp')?'image/webp':p.endsWith('.png')?'image/png':'application/octet-stream';
const source=h=>http.createServer((q,r)=>{
 const u=new URL(q.url,'http://127.0.0.1'),[variant,...rest]=u.pathname.slice(1).split('/'),rel=rest.join('/');
 if(!['base','pilot'].includes(variant))return r.writeHead(404).end();
 if(rel==='test.html')return r.writeHead(200,{'Content-Type':'text/html'}).end(doc.replace(vendor,'/'+variant+vendor));
 const file=rel.startsWith('assets/')?path.join(assets,rel.slice(7)):path.join(variant==='base'?base:pilot,rel);
 if(!/^((assets|js)\/)/.test(rel)||!fs.existsSync(file)||!fs.statSync(file).isFile())return r.writeHead(404).end();
 r.writeHead(200,{'Content-Type':type(rel)});fs.createReadStream(file).pipe(r);
});
async function setup(page){
 await page.evaluate(async ()=>{
  const {getRegionContent}=await import('./js/world/regionContent.js');
  const {GROUND_ATLASES}=await import('./js/world/render/TerrainSurfaceArt.js');
  const {ChunkWorld}=await import('./js/world/ChunkWorld.js');
  const game=new Phaser.Game({type:Phaser.WEBGL,width:844,height:390,banner:false,autoFocus:false,audio:{noAudio:true},scene:{
   preload(){for(const x of Object.values(GROUND_ATLASES))this.load.image(x.key,x.url);},
   create(){window.terrainScene=this;}
  }});
  while(!window.terrainScene)await new Promise(r=>requestAnimationFrame(r));
  const scene=window.terrainScene, gl=game.renderer.gl,tx=scene.textures;
  if(!gl)throw Error('Missing WebGL');
  game.loop.sleep();
  const regions=['forest','north','ancient','desert'].map(getRegionContent);
  const keys=()=>tx.getTextureKeys().filter(k=>k.startsWith('chunk-')).sort();
  const origin={keys:keys(),children:scene.children.length};
  const {projectSurface}=await import('./js/world/surface.js');
  const {visibleChunkCoordinates,chunkDistance}=await import('./js/world/chunkGeometry.js');
  window.runTerrainLap=()=>{
   let loads=0,peakKeys=0,elapsed=0,frames=0;
   const details=[];
   for(const c of regions){
    const world=new ChunkWorld(scene,c);
    const startX=Math.floor(c.width*.24),startY=Math.floor(c.height*.24);
    let frame=0,guardMisses=0;const slow=[];
    const move=(x,y,jump)=>{
     const p=projectSurface(x,y,c),camera={worldView:{x:p.x-422,y:p.y-195,width:844,height:390}};
     const t=performance.now();world.update({x,y,level:25},camera,jump);const ms=performance.now()-t;
     elapsed+=ms;frames++;frame++;if(ms>16.7)slow.push({frame,ms,jump});
     const area=world.area({x,y},camera);
     for(const coord of visibleChunkCoordinates(c,area,120)) if(chunkDistance(coord.cx,coord.cy,area)<=120){
      const loaded=world.chunks.get(coord.key);
      if(!loaded||!tx.exists(loaded.key)){if(chunkDistance(coord.cx,coord.cy,area)===0)throw Error('Missing camera-area tile '+c.id+' '+coord.key+' at tick '+frame);guardMisses++;}
     }
     peakKeys=Math.max(peakKeys,keys().length);
    };
    for(let i=0;i<48;i++)move(startX+i*17,startY+i*9,i===0);
    for(let i=0;i<24;i++)move(c.width*.72+i*13,c.height*.72-i*10,i===0);
    move(c.width-220,c.height-230,true);
    for(let i=0;i<12;i++)move(c.width-220-i*11,c.height-230-i*7,false);
    details.push({region:c.id,frames:frame,slow,guardMisses,sync:world.syncChunkLoads,prefetchMax:world.prefetchMaxSlice??0});
    loads+=world.syncChunkLoads;
    world.destroy();gl.finish();
    if(world.chunks.size||keys().length!==origin.keys.length||scene.children.length!==origin.children)throw Error('Retention after '+c.id);
   }
   scene.events.emit('shutdown');
   return {loads,peakKeys,elapsed,frames,details,afterKeys:keys().length,children:scene.children.length};
  };
 });
}
(async()=>{
 const qs=source();await new Promise(r=>qs.listen(0,'127.0.0.1',r));const loc='http://127.0.0.1:'+qs.address().port;
 const browser=await chromium.launch({executablePath:chrome,headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const result=[];
 try{
  for(const variant of ['base','pilot','pilot','base']){
   const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,deviceScaleFactor:1});
   await page.route('**/*',r=>r.request().url().startsWith(loc+'/')?r.continue():r.abort());
   const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(loc+'/'+variant+'/test.html');await setup(page);
   const cdp=await page.context().newCDPSession(page);const rows=[];
   for(let lap=0;lap<1;lap++){
    const frame=await page.evaluate(lap=>window.runTerrainLap(lap),lap);
    await cdp.send('HeapProfiler.collectGarbage');
    const mem=await cdp.send('Runtime.getHeapUsage');const dom=await cdp.send('Memory.getDOMCounters');
    rows.push({lap,...frame,jsLive:mem.usedSize,backing:mem.backingStorageSize,domNodes:dom.nodes,listeners:dom.jsEventListeners});
   }
   assert.deepEqual(errors,[]);await page.close();result.push({variant,rows});
   console.log(JSON.stringify({variant,rows}));
  }
  for(const group of result)for(const row of group.rows)assert.deepEqual([row.frames,row.afterKeys],[340,0]);
  console.log('PASS');
 }finally{await browser.close();qs.closeAllConnections();qs.close();}
})().catch(err=>{console.error(err);process.exit(1)});
