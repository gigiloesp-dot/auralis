const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
async function startServer(){fs.mkdirSync(path.join(root,'work/browser'),{recursive:true});const server=http.createServer((request,response)=>{let file;try{file=path.resolve(root,'.'+decodeURIComponent(new URL(request.url,'http://localhost').pathname));}catch{response.writeHead(400).end();return;}if(!file.startsWith(root+path.sep)&&file!==root){response.writeHead(403).end();return;}const target=file===root?path.join(root,'index.html'):file;fs.readFile(target,(error,data)=>{if(error){response.writeHead(404).end();return;}response.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.json':'application/json'})[path.extname(target)]||'application/octet-stream');response.end(data);});});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));return {url:'http://127.0.0.1:'+server.address().port,close:()=>new Promise(resolve=>server.close(resolve))};}
const launchOptions={executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),headless:true,args:['--no-sandbox']};
// Walk until this resident owns the nearest-NPC prompt, then use that
// prompt. Does not teleport or call the game's panel handler directly.
async function openNpc(page,id){
 await page.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.npcPanel&&document.querySelector('#world-loading')?.hidden);
 if(await page.evaluate(id=>Auralis.game.scene.getScene('world').npcPanel.nearest()?.id!==id,id)){
  const cdp=await page.context().newCDPSession(page);
  try{
   for(let pulse=0;pulse<38;pulse++){
    const step=await page.evaluate(id=>{
     const s=Auralis.game.scene.getScene('world'),origin=s.hero;
     if(s.npcPanel.nearest()?.id===id)return {ready:true};
     const residents=s.world.npcResidents(),npc=residents.find(n=>n.id===id);
     if(!npc||Math.hypot(npc.x-origin.x,npc.y-origin.y)>245)return null;
     const nearest=p=>residents.reduce((best,n)=>{
      const d=Math.hypot(p.x-n.x,p.y-n.y);return d<best.d?{id:n.id,d}:best;
     },{id:null,d:150}).id;
     const goal=p=>nearest(p)===id&&Math.hypot(p.x-npc.x,p.y-npc.y)<90;
     const walk=(x,y)=>s.world.isWalkable(x,y,12);
     const queue=[{x:origin.x,y:origin.y,first:null}],res=16,seen=new Set(['0,0']);
     const moves=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]].sort((a,b)=>
      (b[0]-a[0])*(npc.x-origin.x)+(b[1]-a[1])*(npc.y-origin.y));
     if(goal(queue[0]))return {ready:true};
     for(let i=0;i<queue.length&&i<1200;i++){
      const p=queue[i];for(const [dx,dy] of moves){
       const x=p.x+dx*res,y=p.y+dy*res,key=Math.round((x-origin.x)/res)+','+Math.round((y-origin.y)/res);
       if(seen.has(key)||Math.hypot(x-origin.x,y-origin.y)>270||!walk(x,y)||!walk((p.x+x)/2,(p.y+y)/2))continue;
       seen.add(key);const first=p.first||{dx,dy},next={x,y,first};if(goal(next))return first;queue.push(next);
      }
     }
     return null;
    },id);
    if(step?.ready)break;
    if(!step)throw Error('No walkable approach to nearby NPC '+id);
    const joy=await page.locator('#joy').boundingBox();
    if(!joy)throw Error('No joystick for approaching '+id);
    await pulseJoystick(page,cdp,{x:joy.x+joy.width/2,y:joy.y+joy.height/2},null,joy.width,step.dx,step.dy);
   }
  }finally{await cdp.detach();}
 }
 await page.waitForFunction(id=>Auralis.game.scene.getScene('world').npcPanel.nearest()?.id===id,id,{timeout:3500});
 await page.locator('.npc-interact').click();
 await page.waitForFunction(id=>{const s=Auralis.game.scene.getScene('world');return s.npcPanel.opened&&s.npcPanel.npc?.id===id&&s.npcPanel.residents().some(n=>n.id===id);},id);
}
async function openQuestNpc(page,id){
 await openNpc(page,id);
 const action=page.locator('.npc-panel [data-npc-quests]');
 if(await action.count())await action.click();
}
async function openStorage(page,id='borin'){
 await openNpc(page,id);
 const label=await page.evaluate(()=>Auralis.game.scene.getScene('world').npcPanel.t.storage);
 await page.locator('.npc-panel').getByRole('button',{name:label,exact:true}).click();
 await page.waitForFunction(()=>Auralis.game.scene.getScene('world').storagePanel.opened);
}
// Actual canvas touch. Reads only the anonymous marker ID and coordinates;
// neither this helper nor earned-progression drivers invoke pickup APIs.
async function tapGroundDrop(page,id){
 let point=null,previous=null;const deadline=Date.now()+3000;
 do{
  await page.evaluate(()=>new Promise(requestAnimationFrame));
  point=await page.evaluate(id=>{const s=Auralis.game.scene.getScene('world'),m=s.groundLoot.markers.get(id),c=s.cameras.main;if(!m)return null;return {x:(m.root.x-c.worldView.x)*c.zoom+c.x,y:(m.root.y-7-c.worldView.y)*c.zoom+c.y};},id);
  if(point&&previous&&Math.hypot(point.x-previous.x,point.y-previous.y)<.7)break;previous=point;
 }while(Date.now()<deadline);
 if(!point)throw Error('No rendered loot marker '+id);
 const viewport=page.viewportSize();if(point.x<0||point.y<0||point.x>viewport.width||point.y>viewport.height)throw Error('Loot marker outside viewport '+JSON.stringify(point));
 await page.touchscreen.tap(point.x,point.y);
}
// A marker tap opens details; acquiring an item requires its real pickup button.
async function pickGroundDrop(page,id,{close=true}={}){
 await tapGroundDrop(page,id);
 const row=page.locator('.loot-panel [data-loot-id="'+id+'"]');await row.locator('[data-loot-action=pickup]').tap();
 const button=page.locator('.loot-panel [data-loot-action=close]');if(close&&await button.isVisible())await button.tap();
}
async function collectNearbyLoot(page,walkTo){
 let collected=0;
 const candidates=await page.evaluate(()=>{const s=Auralis.game.scene.getScene('world');return s.groundLoot.visibleDrops().map(d=>({...d,distance:Math.hypot(d.x-s.hero.x,d.y-s.hero.y)})).filter(d=>d.distance<=140).sort((a,b)=>a.distance-b.distance);});
 for(const d of candidates){
  const current=await page.evaluate(id=>{const s=Auralis.game.scene.getScene('world'),d=s.groundLoot.visibleDrops().find(d=>d.id===id);return d?{distance:Math.hypot(d.x-s.hero.x,d.y-s.hero.y),slots:s.hero.inventory.length}:null;},d.id);
  if(!current||current.slots>=60)continue;
  if(current.distance>75){
   if(!walkTo)continue;
   // Loot can lie beside scenery. Reach a walkable point inside the real
   // pickup radius rather than requiring the character to stand on its centre.
   const approach=await page.evaluate(drop=>{
    const s=Auralis.game.scene.getScene('world'),origin={x:s.hero.x,y:s.hero.y},step=12;
    const clear=(a,b)=>{for(let i=1;i<=4;i++)if(!s.world.isWalkable(a.x+(b.x-a.x)*i/4,a.y+(b.y-a.y)*i/4))return false;return true;};
    const queue=[origin],seen=new Set(['0,0']);
    for(let i=0;i<queue.length&&i<3000;i++){
     const p=queue[i];if(Math.hypot(p.x-drop.x,p.y-drop.y)<=50)return p;
     for(const [dx,dy]of [[step,0],[-step,0],[0,step],[0,-step]]){const next={x:p.x+dx,y:p.y+dy},key=Math.round((next.x-origin.x)/step)+','+Math.round((next.y-origin.y)/step);if(seen.has(key)||Math.hypot(next.x-origin.x,next.y-origin.y)>260||!clear(p,next))continue;seen.add(key);queue.push(next);}
    }
    throw Error('No reachable loot pickup point: '+drop.id);
   },d);
   await walkTo(approach,15);
  }
  await pickGroundDrop(page,d.id);
  await page.waitForFunction(id=>!Auralis.game.scene.getScene('world').hero.worldState.groundLoot.drops[id],d.id,{timeout:3000});collected++;
 }
 return collected;
}
// Release after the first observed movement frame, independently of the input
// acknowledgement. Fixed 70ms gestures can finish before a software-rendered
// game frame and move nowhere; awaiting the ACK first can overshoot instead.
async function pulseJoystick(page,cdp,centre,attackPoint,joyWidth,dx,dy,holdAttack=false){
 const before=await page.evaluate(()=>{const h=Auralis.game.scene.getScene('world').hero;return {x:h.x,y:h.y};});
 const length=Math.hypot(dx-dy,(dx+dy)/2),scale=length?joyWidth*.24/length:0,point={id:1,x:centre.x+(dx-dy)*scale,y:centre.y+(dx+dy)/2*scale};
 const actions=[cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]})];
 if(holdAttack)actions.push(cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point,{id:2,...attackPoint}]}));
 let movementError;
 try{await page.waitForFunction(before=>{const s=Auralis.game.scene.getScene('world');return s.controls.pointerId!==null&&Math.hypot(s.hero.x-before.x,s.hero.y-before.y)>=2;},before,{polling:'raf',timeout:1500}).then(handle=>handle.dispose());}
 catch(error){movementError=error;}
 finally{actions.push(cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}));await Promise.all(actions);}
 if(movementError)throw movementError;
}

module.exports={startServer,launchOptions,root,openNpc,openQuestNpc,openStorage,tapGroundDrop,pickGroundDrop,collectNearbyLoot,pulseJoystick};
