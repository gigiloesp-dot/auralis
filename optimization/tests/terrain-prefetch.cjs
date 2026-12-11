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
  window.runTerrainLap=async(rot)=>{
   let loads=0,peakKeys=0,elapsed=0;const slow=[],hashes=[];let slices=0;
   for(const c of regions){
    const world=new ChunkWorld(scene,c),path=[[2,2],[5,7],[9,9],[13,13],[15,11],[4,15],[8,2],[11,8]];
    const last=Math.ceil(c.width/512)-1, edge=Math.ceil(c.height/512)-1;
    const queue=[];
    for(const [x,y] of [...path.slice(rot%8),...path.slice(0,rot%8),[last,edge]]){
     const key=x+','+y,before=performance.now(),job=world.buildChunk(x,y,true);
     for(let round=0;;round++){
      const begin=performance.now(),state=job.next(),ms=performance.now()-begin;slices++;if(ms>12)slow.push({region:c.id,step:round,ms});
      if(state.done)break;
      if(rot===0&&round===2){
       const refresh='1,1';
       world.load(1,1);
       if(!world.chunks.has(refresh))throw Error('Synchronous near chunk unavailable');
       world.unload(refresh);
      }
      if(round>4000)throw Error('Prefetch did not finish');
      if(world.chunks.has(key)||scene.children.list.some(o=>!queue.length&&o.visible))throw Error('Visible before commit '+c.id+' '+key+' step '+round);
     }
     elapsed+=performance.now()-before;
     const chunk=world.chunks.get(key);
     if(!chunk||!tx.exists(chunk.key))throw Error('Missing route tile '+c.id+' '+key);
     if(rot===0){
      const canvas=tx.get(chunk.key).getSourceImage();
      const sample=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
      const hash=await crypto.subtle.digest('SHA-256',sample);
      hashes.push(c.id+':'+key+':'+Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join(''));
     }
     queue.push(key);loads++;peakKeys=Math.max(peakKeys,keys().length);
     if(queue.length>3)world.unload(queue.shift());
    }
    for(const stop of [1,2,3,4,5]){
     const early=world.buildChunk(1,1,true);
     for(let i=0;i<stop;i++)if(early.next().done)throw Error('Cancellation fixture finished too early');
     early.return();if(world.chunks.has('1,1'))throw Error('Cancelled chunk was published');
    }
    world.destroy();gl.finish();
    if(world.chunks.size||keys().length!==origin.keys.length||scene.children.length!==origin.children)throw Error('Retention after '+c.id+': '+world.chunks.size+' / '+keys().length+' / '+scene.children.length+' instead of '+origin.children);
   }
   scene.events.emit('shutdown');
   return {loads,peakKeys,elapsed,afterKeys:keys().length,children:scene.children.length,slices,slow,hashes};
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
   for(let lap=0;lap<8;lap++){
    const frame=await page.evaluate(lap=>window.runTerrainLap(lap),lap);
    await cdp.send('HeapProfiler.collectGarbage');
    const mem=await cdp.send('Runtime.getHeapUsage');const dom=await cdp.send('Memory.getDOMCounters');
    rows.push({lap,...frame,jsLive:mem.usedSize,backing:mem.backingStorageSize,domNodes:dom.nodes,listeners:dom.jsEventListeners});
   }
   assert.deepEqual(errors,[]);await page.close();result.push({variant,rows});
   console.log(JSON.stringify({variant,rows}));
  }
  for(const group of result){for(const row of group.rows)assert.deepEqual([row.loads,row.afterKeys],[36,0]);assert.deepEqual(group.rows[0].hashes,result[0].rows[0].hashes);}
  console.log('PASS');
 }finally{await browser.close();qs.closeAllConnections();qs.close();}
})().catch(err=>{console.error(err);process.exit(1)});
