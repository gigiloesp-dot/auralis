const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions,startServer,openNpc}=require('./browserHarness.cjs');
(async()=>{
 const external=process.env.AURALIS_URL,host=external?null:await startServer();
 let browser;
 try{
  browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  for(const [language,width,height] of [['ru',844,390],['en',640,276],['es',520,290]]){
   const context=await browser.newContext({...devices['Pixel 7'],viewport:{width,height},screen:{width,height}});
   const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.goto(external||host.url);
   await p.locator('[data-menu-action=new]').tap();
   await p.locator('input').fill('ChatQA');
   await p.locator('.menu-content>button.primary').tap();
   await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.gameChat&&document.querySelector('#world-loading')?.hidden,undefined,{timeout:55000});
   await p.evaluate(lang=>{const s=Auralis.game.scene.getScene('world');s.setLanguage(lang);},language);
   const preview=p.locator('.game-chat-preview'),chat=p.locator('.game-chat-dialog'),tabs=chat.locator('[data-chat-channel]'),history=chat.locator('.game-chat-history'),draft=chat.locator('.game-chat-input'),recipient=chat.locator('.game-chat-recipient'),send=chat.locator('.game-chat-send');
   await preview.waitFor();
   const zones=await p.evaluate(()=>{
    const r=document.querySelector('.game-chat-preview').getBoundingClientRect();
    const blockers=[...document.querySelectorAll('#hud-portrait,#minimap,#pause-btn,#joy,#actions button,.npc-interact')].filter(n=>!n.hidden&&n.getClientRects().length).map(n=>n.getBoundingClientRect());
    const bars=document.querySelector('.combat-resource-row').getBoundingClientRect();
    const lines=document.querySelector('.chat-preview-rows').getBoundingClientRect();
    return {aligned:r.left===bars.left&&r.width===bars.width*1.5&&r.top>bars.bottom&&r.left<=16&&bars.height<=40&&lines.height/parseFloat(getComputedStyle(document.querySelector('.chat-preview-rows')).lineHeight)===4,visible:r.width>=44&&r.height>=44&&r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight,bare:getComputedStyle(document.querySelector('.game-chat-preview')).backgroundColor==='rgba(0, 0, 0, 0)'&&getComputedStyle(document.querySelector('.game-chat-preview')).backgroundImage==='none',blocked:blockers.some(b=>r.left<b.right&&r.right>b.left&&r.top<b.bottom&&r.bottom>b.top)};
   });
   assert.deepEqual(zones,{aligned:true,visible:true,bare:true,blocked:false});
   assert.deepEqual(await p.locator('#experience').evaluate(el=>{
    const rect=el.getBoundingClientRect(),style=getComputedStyle(el);
    return {full:rect.left===0&&rect.right===innerWidth,bottom:rect.bottom===innerHeight,height:rect.height,border:style.borderTopWidth,passive:style.pointerEvents==='none',noText:el.querySelector('#xptext').hidden,outside:!el.closest('#hud'),topBars:document.querySelectorAll('.combat-resource-row .resource-bar').length};
   }),{full:true,bottom:true,height:4,border:'0px',passive:true,noText:true,outside:true,topBars:2});
   const upperHud=await p.evaluate(()=>{
    const s=Auralis.game.scene.getScene('world'),hero=s.hero,old={x:hero.x,y:hero.y,level:hero.level};
    hero.x=20999;hero.y=20999;hero.level=56;s.refreshHud();
    const box=id=>document.getElementById(id).getBoundingClientRect();
    const p=box('hud-portrait'),lv=box('hero-level'),c=box('coords'),b=box('brand'),area=box('status'),hp=box('health'),hud=box('hud');
    const coords=document.getElementById('coords');
    const result={levelOnPortrait:lv.left===p.left&&lv.right===p.right&&lv.top>p.top+p.height/2&&lv.top<p.bottom&&lv.bottom<hp.top,
     coordsBesideTitle:c.left>=b.right+4&&c.right<=hud.right&&c.top>=b.top&&c.bottom<=area.top&&coords.scrollWidth<=coords.clientWidth+1&&coords.textContent.includes('20999')};
    Object.assign(hero,old);s.refreshHud();return result;
   });
   assert.deepEqual(upperHud,{levelOnPortrait:true,coordsBesideTitle:true});
   const asXP=await p.evaluate(async()=>{
    const s=Auralis.game.scene.getScene('world'),{xpForNextLevel}=await import('/js/systems/progression.js'),hero=s.hero,old=hero.xp;
    const max=xpForNextLevel(hero.level);hero.xp=Math.floor(max/2);s.refreshHud();
    const result={width:document.querySelector('#xpbar').style.width,aria:document.querySelector('#experience').getAttribute('aria-valuenow')};
    hero.xp=old;s.refreshHud();return result;
   });
   assert.ok(parseFloat(asXP.width)>48&&parseFloat(asXP.width)<=50);assert.equal(asXP.aria,'50');
   assert.equal((await preview.innerText()).trim(),'');
   assert.equal(await preview.getAttribute('data-selected-channel'),'info');
   const originalBounds=await preview.boundingBox();
   await preview.tap();await chat.waitFor();assert.equal(await tabs.count(),7);
   assert.ok(await draft.isHidden());await chat.locator('[data-chat-channel="local"]').tap();
   assert.ok(await chat.locator('.game-chat-mode').isVisible());
   const malicious='<img src=x onerror=alert(1)> '+language;
   await draft.fill(malicious);await send.tap();
   assert.ok((await history.innerText()).includes(malicious));
   assert.equal(await history.locator('img').count(),0);
   await chat.locator('[data-chat-channel="whisper"]').tap();
   await draft.fill('Private check');await send.tap();
   assert.ok((await chat.locator('.game-chat-status').innerText()).trim());
   await recipient.fill('Mira');await send.tap();
   assert.match(await history.innerText(),/ChatQA → Mira: Private check/);
   await chat.locator('[data-chat-channel="guild"]').tap();
   await draft.fill('Guild check');await send.tap();
   await p.evaluate(()=>Auralis.game.scene.getScene('world').gameChat.receiveWhisper({author:'Mira',recipient:'ChatQA',text:'Incoming check'}));
   await p.keyboard.press('Escape');
   await p.waitForFunction(()=>document.querySelector('.game-chat-preview').innerText.includes('Incoming check'));
   assert.deepEqual(await preview.locator('[data-chat-message-channel]').evaluateAll(nodes=>nodes.map(el=>el.dataset.chatMessageChannel)),['whisper','guild','whisper']);
   assert.deepEqual(await preview.boundingBox(),originalBounds);
   await preview.tap();await chat.locator('[data-chat-channel="info"]').tap();
   assert.ok(await draft.isHidden());assert.ok(await send.isHidden());
   await p.keyboard.press('Escape');await chat.waitFor({state:'hidden'});
   assert.ok(await preview.isVisible());
   if(language==='ru'){
    const combat=await p.evaluate(()=>{
     const s=Auralis.game.scene.getScene('world'),m=s.monsters.monsters.find(m=>m.id==='forest-starter-wolf-0');
     if(!m)throw Error('Missing fixture monster');
     // Keep the hero outside town protection while exercising actual
     // damage and award handlers rather than injecting formatted chat.
     const safe=s.monsters.safe;s.monsters.safe=()=>false;
     const before=s.hero.hp;
     try{s.monsters.hurtHero(14,s.playNow,false,m);}finally{s.monsters.safe=safe;}
     const lost=before-s.hero.hp;
     s.monsters.hit(m,m.hp*8,s.playNow,false,false);
     s.monsters.hit(m,m.maxHp*8,s.playNow,false,false);
     return {lost,expected:m.kind.xp};
    });
    assert.ok(combat.lost>0&&combat.expected>0);
    await p.waitForFunction(()=>document.querySelector('.game-chat-preview').innerText.includes('опыта'));
    assert.match(await preview.innerText(),new RegExp('−'+combat.lost+' ОЗ'));
    assert.match(await preview.innerText(),new RegExp('Получено '+combat.expected+' опыта'));
    assert.deepEqual(await preview.boundingBox(),originalBounds);
    await preview.tap();
    assert.match(await history.innerText(),new RegExp('наносит '+combat.lost+' урона'));
    assert.match(await history.innerText(),new RegExp('Получено '+combat.expected+' опыта'));
    assert.equal(await history.locator('[data-chat-message]').count(),2);
    await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world');for(let i=0;i<60;i++)s.gameChat.event('xp',i+1,'QA');});
    await p.waitForFunction(()=>document.querySelectorAll('.game-chat-history [data-chat-message]').length===50);
    const rect=await history.boundingBox(),cdp=await context.newCDPSession(p);
    const finger={id:1,x:rect.x+rect.width/2,y:rect.y+Math.min(18,rect.height/4)};
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[finger]});
    for(let i=1;i<=5;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...finger,y:finger.y+(rect.height-35)*i/5}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    assert.ok(await history.evaluate(n=>n.scrollTop<n.scrollHeight-n.clientHeight-5));
    await p.keyboard.press('Escape');
    await p.waitForFunction(()=>document.querySelectorAll('.game-chat-preview [data-chat-message]').length===4);
    await p.evaluate(()=>{
     const s=Auralis.game.scene.getScene('world'),m=s.monsters.monsters.find(m=>m.id==='forest-starter-wolf-1'&&m.alive);
     if(!m)throw Error('Missing second fixture monster');s.hero.level=56;
     s.monsters.hit(m,m.hp*8,s.playNow,false,false);
     s.monsters.hit(m,m.maxHp*8,s.playNow,false,false);
    });
    await p.waitForFunction(()=>document.querySelector('.game-chat-preview').innerText.includes('0 опыта (максимальный уровень)'));
   }
   await p.locator('#pause-btn').tap();await p.locator('#menu[data-page=pause]').waitFor();await preview.waitFor({state:'hidden'});
   await p.keyboard.press('Escape');await preview.waitFor();
   await p.evaluate(()=>{
    const s=Auralis.game.scene.getScene('world'),n=s.world.npcResidents().find(n=>n.id==='mira');
    Object.assign(s.hero,{x:n.x,y:n.y});
    const v=s.project(n.x,n.y);s.cameras.main.centerOn(v.x,v.y);s.world.update();
   });
   await openNpc(p,'mira');await p.locator('[data-npc-service=shop]').tap();
   await preview.waitFor({state:'hidden'});
   await p.locator('[data-npc-close]').tap();await preview.waitFor();
   assert.deepEqual(errors,[]);
   console.log('PASS chat '+language+' '+width+'×'+height+': safe HUD placement, local echo, PM, Info, Escape, pause and shops');
   await context.close();
  }
 }finally{await browser?.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
